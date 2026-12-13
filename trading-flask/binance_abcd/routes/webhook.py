"""POST /binance_abcd_webhook — the trade path.

Fast-ACK design: the request handler only validates (secret, action, ticker)
and enqueues a job on the dispatch pool, answering TradingView in milliseconds.
The job runs PER EXCHANGE — each enabled venue resolves its own asset row and
its own accounts — then fans out one task per account on the shared account
pool (the global in-flight ceiling). Per-(exchange, api_key, symbol) locks
serialize overlapping signals for the same account; retryable failures go to
the retry queue keyed by exchange + uni_id. One alert is sent to TradingView's
one webhook; every exchange sees every signal.

Each venue also has a TEST path (hooks.TEST_WEBHOOK_PATHS, its own secret):
same trade path, but only tester-owned accounts receive it, nothing is posted
publicly and the main-account rule is skipped — see hooks.FEEDS.
"""

from __future__ import annotations

import hmac as hmac_mod
import json
import logging
import math
import re
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from typing import Any, Optional, Sequence

from flask import Blueprint, jsonify, request

from binance_abcd import (
    arrival_quote,
    coin_queue,
    daily_alerts,
    engine_client,
    exchange_limit,
    hooks,
    key_status,
    notify,
    restart_safety,
    state_file,
    stuck_exits,
    symbol_locks,
)
from binance_abcd.accounts_api import fetch_accounts
from binance_abcd.assets_api import ASSET_FEED_OFF, STRATEGY_PAUSED, feed_allowed, get_asset, strategy_paused
from binance_abcd.assets_api import rejection as asset_rejection
from binance_abcd.exchange_api import ExchangeClient
from binance_abcd.exchanges import client_for, exchange_of, label, labels, tradeable
from binance_abcd.exchanges import enabled as enabled_exchanges
from binance_abcd.binance_api import _parse_binance_error_body, error_summary
from binance_abcd.hooks import (
    BOOKKEEPING_WORKERS,
    COARSE_STEP_TICKERS,
    DEFAULT_LEVERAGE,
    DISPATCH_WORKERS,
    FANOUT_WORKERS,
    LEVERAGE_CACHE_TTL,
    LEVERAGE_FALLBACKS,
    MAIN_FEED,
    MIN_DEPOSIT,
    OUT_DIR,
    REFERENCE_BALANCE,
    RETRY_ENABLED,
    FEED_PATHS,
    PRIVATE_FEEDS,
    SUBMASTER_FEED,
    TEST_FEED,
    TEST_WEBHOOK_PATHS,
    WEBHOOK_PATHS,
    WEBHOOK_SECRET,
    account_feed,
)
from binance_abcd.trading_handler import (
    NOT_LISTED,
    get_order_fill_summary,
    handle_entry,
    handle_exit,
    position_risk_map,
)

log = logging.getLogger(__name__)

webhook_bp = Blueprint("abcd_webhook", __name__)

VALID_ACTIONS = ("BUY", "SELL", "EXIT_LONG", "EXIT_SHORT")
ENTRY_ACTIONS = ("BUY", "SELL")
# Ticker prefixes TradingView adds when the chart is on that venue. One entry
# per venue the engine trades, or `{{ticker}}` from that venue's own chart
# arrives as `BYBIT:BTCUSDT` and matches no asset row — every signal rejected.
_TICKER_PREFIXES = ("BINANCE:", "MEXC:", "BYBIT:")
# What a ticker may look like once normalised: the venues' own symbols
# (`BTCUSDT`, MEXC's `LTC_USDT`) and nothing else. The symbol is interpolated
# into hand-built signed query strings (binance_api._request_get and its
# siblings) with no URL-encoding, so `LTC&foo=1` would inject a parameter
# into a signed request. Anything else is refused with 400 before dispatch.
_TICKER_RE = re.compile(r"^[A-Z0-9_]{2,20}$")

_DISPATCH_EXECUTOR = ThreadPoolExecutor(max_workers=DISPATCH_WORKERS, thread_name_prefix="dispatch")
_ACCOUNT_EXECUTOR = ThreadPoolExecutor(max_workers=FANOUT_WORKERS, thread_name_prefix="account")
# Post-close bookkeeping only. Separate from the fan-out pool because the fill
# summary now sleeps between retries, and a whole fan-out closing at once would
# otherwise park every account worker on a sleep while the next signal waits.
_BOOKKEEPING_EXECUTOR = ThreadPoolExecutor(max_workers=BOOKKEEPING_WORKERS, thread_name_prefix="bookkeep")
# The reads a signal makes BEFORE its orders, run side by side instead of one
# after another (2026-12-13): the streak run and the position-limit warm-up go
# here while the dispatch thread reads the open sizes itself.
_PLAN_EXECUTOR = ThreadPoolExecutor(max_workers=16, thread_name_prefix="plan")

TRADES_LOG = OUT_DIR / "webhook_trades.log"
_TRADES_LOG_LOCK = threading.Lock()

# Last leverage applied per (exchange, api_key, symbol) ->
# (asked, applied, epoch, refusal of the asked one or None). Saves one
# POST /fapi/v1/leverage per account per signal when the value hasn't changed,
# and remembers a fallback (25x refused -> 15x) so it is not re-negotiated
# on every signal.
_LEVERAGE_APPLIED: dict[tuple[str, str, str], tuple[int, int, float, Optional[str]]] = {}
_LEVERAGE_LOCK = threading.Lock()

_metrics_lock = threading.Lock()
_metrics = {
    "received": 0,
    "rejected": 0,
    "jobs_dispatched": 0,
    "jobs_done": 0,
    "accounts_traded": 0,
    "accounts_failed": 0,
    "accounts_skipped": 0,
    # Signals ignored as a repeat of one already taken (_seen_recently).
    "duplicates": 0,
}


def _bump(key: str, amount: int = 1) -> None:
    with _metrics_lock:
        _metrics[key] += amount


def metrics_snapshot() -> dict:
    with _metrics_lock:
        return dict(_metrics)


# --- Sizing -------------------------------------------------------------------

def _scale_qty(ticker: str, base_size: float, balance: float) -> float:
    """Balance-proportional size in units of base_size.

    balance < REFERENCE_BALANCE -> base_size as-is; coarse tickers (BTCUSDT)
    step in whole base_size multiples per reference block; everything else
    scales in base_size/10 steps, floored. REFERENCE_BALANCE is env-driven and
    defaults to 1000 (this docstring said 500 until 2026-08-13, which was never
    the value the code used).
    """
    try:
        base = float(base_size)
        bal = float(balance)
    except (TypeError, ValueError):
        return 0.0
    if base <= 0:
        return 0.0
    if bal < REFERENCE_BALANCE:
        return base
    if ticker.upper() in COARSE_STEP_TICKERS:
        return math.floor(bal / REFERENCE_BALANCE) * base
    step = base / 10.0
    scaled = base * (bal / REFERENCE_BALANCE)
    return round(math.floor(scaled / step) * step, 10)


def _total_deposit(account: dict) -> Optional[float]:
    """Capital the account has been funded with, net of withdrawals.

    Falls back to initial_deposit when the backend predates `total_deposit`;
    None means unknown, which the deposit gate treats as ineligible.
    """
    for key in ("total_deposit", "initial_deposit"):
        raw = account.get(key)
        if raw in (None, ""):
            continue
        try:
            return float(raw)
        except (TypeError, ValueError):
            continue
    return None


def _deposit_gate(account: dict) -> tuple[bool, Optional[float]]:
    """(may_enter, total_deposit) for MIN_DEPOSIT.

    FAILS CLOSED: an unknown deposit blocks entries, same as an unconfigured
    asset does. A never-polled or underfunded account must not open positions.
    """
    deposit = _total_deposit(account)
    if MIN_DEPOSIT <= 0:
        return True, deposit
    if deposit is None:
        return False, None
    return deposit + 1e-9 >= MIN_DEPOSIT, deposit


def _parse_price(raw: Any) -> Optional[float]:
    """The signal's price, or None when it is not a finite positive number.

    ``float()`` happily accepts "nan", "inf" and "-5", and the figure is
    informational only (sizing reads the live mark), so an unusable value is
    treated as ABSENT — never a reason to refuse the signal.
    """
    if isinstance(raw, bool):
        return None
    try:
        value = float(raw)
    except (TypeError, ValueError):
        return None
    return value if math.isfinite(value) and value > 0 else None


def _parse_leverage(raw: Any) -> Optional[int]:
    if raw in (None, ""):
        return None
    try:
        lev = int(float(raw))
    except (TypeError, ValueError):
        return None
    return max(1, min(125, lev))


def _effective_leverage(asset: Optional[dict], signal_leverage: Optional[int]) -> Optional[int]:
    """The leverage an entry asks for: the coin's own setting (Admin -> Trading
    Assets) wins over the alert's, and DEFAULT_LEVERAGE (25) fills in when
    neither names one. None only when that default is switched off (0).

    The coin's setting exists because a venue can lower a coin's maximum at
    any time: on 9 Nov 2026 Binance stopped accepting 25x on SANTOSUSDT, every
    SANTOS entry failed -2027 at every size, and the only fix was editing each
    TradingView alert by hand."""
    own = (asset or {}).get("leverage")
    if isinstance(own, int) and 1 <= own <= 125:
        return own
    if signal_leverage is not None:
        return signal_leverage
    return DEFAULT_LEVERAGE if DEFAULT_LEVERAGE > 0 else None


def _leverage_failed(result: Any) -> bool:
    return isinstance(result, dict) and bool(result.get("_error"))


def _lower_leverage_may_help(api: ExchangeClient, result: dict) -> bool:
    """True when the venue ANSWERED and said no — the refusal a lower leverage
    can fix (Binance -4028 "Leverage 25 is not valid": the coin's maximum is
    lower). Never after a timeout or 5xx (the first request may have landed),
    a rate limit (every call is refused alike), or a credential refusal (the
    key is the problem, not the number)."""
    if result.get("transient") or result.get("rate_limited"):
        return False
    parsed = _parse_binance_error_body(str(result.get("response") or ""))
    if not parsed and isinstance(result.get("code"), int):
        parsed = {"code": result["code"], "msg": result.get("message")}
    return key_status.classify(parsed, api.exchange) is None


def _maybe_set_leverage(
    api: ExchangeClient, symbol: str, leverage: Optional[int],
) -> tuple[Optional[int], Optional[str], tuple[int, ...]]:
    """Set the entry's leverage; returns (applied, refusal, also_refused).

    - applied: the leverage the account now holds for the coin — the one
      asked, or a FALLBACK (hooks.LEVERAGE_FALLBACKS: 15x, then 10x) when the
      exchange refused it. None when nothing was asked or nothing was accepted.
    - refusal: the exchange's answer to the leverage ASKED, as text
      ("-4028 Leverage 25 is not valid"); None when it was accepted.
    - also_refused: the fallbacks the exchange refused too.

    Owner's request 2026-11-27: a refused leverage used to leave the order to
    run at whatever the account already held, and on SANTOS (9 Nov) that
    failed every entry -2027 until someone set the coin's leverage by hand.
    Now the account steps down 15x → 10x first; only values BELOW the refused
    one are tried, so a coin set to 10x never steps up.

    A refusal everything below failed too is still not fatal: the order is
    placed at whatever the account holds, and a failed order then names the
    refusal, because "-2027 Exceeded the maximum allowable position" on its own
    sends whoever reads the alert to shrink a size that was never the problem.

    Cached per (exchange, api_key, symbol) by the leverage ASKED, so the next
    signal goes straight to the fallback that worked instead of asking 25x
    again; after LEVERAGE_CACHE_TTL (a day) the asked one is tried again, in
    case the exchange raised the coin's maximum. Total refusals are never
    cached — a corrected coin is tried on the very next signal.

    A venue that takes leverage ON the order (MEXC) has nothing to cache or
    fall back on here: the adapter just remembers the value for the entry it
    is about to place.
    """
    if leverage is None:
        return None, None, ()
    if api.LEVERAGE_PER_ORDER:
        api.set_leverage(symbol, leverage)
        return leverage, None, ()
    key = (api.exchange, api.api_key, symbol.upper())
    now = time.time()
    with _LEVERAGE_LOCK:
        cached = _LEVERAGE_APPLIED.get(key)
        if cached and cached[0] == leverage and (now - cached[2]) < LEVERAGE_CACHE_TTL:
            return cached[1], cached[3], ()
    result = api.set_leverage(symbol, leverage)
    if not _leverage_failed(result):
        with _LEVERAGE_LOCK:
            _LEVERAGE_APPLIED[key] = (leverage, leverage, now, None)
        return leverage, None, ()

    refusal = error_summary(result)
    log.warning("[%s] set_leverage %sx %s failed: %.200s", api.exchange, leverage, symbol, result.get("response"))
    also_refused: list[int] = []
    if _lower_leverage_may_help(api, result):
        for lower in (lev for lev in LEVERAGE_FALLBACKS if lev < leverage):
            attempt = api.set_leverage(symbol, lower)
            if not _leverage_failed(attempt):
                log.info("[%s] %s: %sx refused (%s) — using %sx", api.exchange, symbol, leverage, refusal, lower)
                with _LEVERAGE_LOCK:
                    _LEVERAGE_APPLIED[key] = (leverage, lower, now, refusal)
                return lower, refusal, tuple(also_refused)
            also_refused.append(lower)
            log.warning("[%s] set_leverage %sx %s (fallback) failed: %.200s",
                        api.exchange, lower, symbol, attempt.get("response"))
            if not _lower_leverage_may_help(api, attempt):
                break
    return None, refusal, tuple(also_refused)


def _normalize_target_uni_ids(raw: Any) -> Optional[set[str]]:
    """target_uni_ids as CSV string or list -> set, None when absent/empty."""
    if raw is None:
        return None
    if isinstance(raw, str):
        ids = {part.strip() for part in raw.split(",") if part.strip()}
    elif isinstance(raw, (list, tuple)):
        ids = {str(part).strip() for part in raw if str(part).strip()}
    else:
        return None
    return ids or None


def _normalize_exchanges(raw: Any) -> tuple[Optional[list[str]], Optional[str]]:
    """Payload `exchanges` (CSV or list) -> (subset of the enabled exchanges,
    error). None means "every enabled exchange". A name that is unknown or not
    enabled on this box is an error, not a silent no-op: an admin restricting a
    manual trade to one venue must be told when that venue is not there."""
    if raw in (None, "", []):
        return None, None
    if isinstance(raw, str):
        names = [part.strip().lower() for part in raw.split(",") if part.strip()]
    elif isinstance(raw, (list, tuple)):
        names = [str(part).strip().lower() for part in raw if str(part).strip()]
    else:
        return None, "exchanges must be a list or comma-separated string"
    if not names:
        return None, None
    live = enabled_exchanges()
    unknown = [n for n in names if n not in live]
    if unknown:
        return None, f"unknown or disabled exchange: {', '.join(unknown)} (enabled: {', '.join(live)})"
    return list(dict.fromkeys(names)), None


# --- Stack cap (batched, DB-first) --------------------------------------------

def _fetch_open_amounts(symbol: str, position_side: str, exchange: str) -> Optional[dict[str, float]]:
    """One engine-API call: api_key -> abs(open amount) for symbol+side on one
    exchange. None when the backend is unreachable (callers fall back to the
    venue's own read)."""
    data = engine_client.get_json(
        "positions/check", params={"symbol": symbol.upper(), "position_side": position_side}, exchange=exchange,
        # Short: a slow API must not hold every order; the fallback is each
        # account's own venue read.
        timeout=hooks.ENGINE_API_SIGNAL_TIMEOUT,
    )
    if data is None:
        return None
    amounts: dict[str, float] = {}
    for row in data.get("positions", []):
        try:
            amounts[row["api_key"]] = amounts.get(row["api_key"], 0.0) + abs(float(row["position_amt"]))
        except (KeyError, TypeError, ValueError):
            continue
    return amounts


# --- Streak sizing (batched, DB) ----------------------------------------------
#
# After N losing — or N winning — trades in a row on a coin, an account's next
# ENTRY uses the size the admin typed for that step
# (`asset["streak_sizes"]` = {"loss": {n: size}, "win": {n: size}}) instead of
# base_size, and that size then scales with the balance exactly as base_size
# does. The account's CURRENT run decides: a win ends a losing run and vice
# versa, so with no win steps any win means base size. The run is counted by
# the API (`StreakSizing::followedRuns`), the one definition of a win and a
# loss: customers and the master get the MASTER's run on the coin (2026-11-13),
# testers their own closes. This file only reads one run per api_key.
# Owner's rules, 2026-10-09; an asset with no ladder makes no read and sizes as
# before.

def _fetch_streaks(symbol: str, exchange: str, depth: int) -> Optional[dict[str, int]]:
    """One engine-API call: api_key -> SIGNED run on symbol (-3 = three losses
    in a row, +2 = two wins), length capped at depth. An account absent from
    the map has no known close there (run 0). None when the read failed — NOT
    {}: "nobody is on a run" and "we could not ask" are different answers,
    even though both size at base."""
    data = engine_client.get_json(
        "streaks", params={"symbol": symbol.upper(), "depth": depth}, exchange=exchange,
        timeout=hooks.ENGINE_API_SIGNAL_TIMEOUT,  # unreadable = base size, the owner's rule
    )
    if data is None:
        return None
    raw = data.get("streaks")
    if raw == []:  # PHP's encoding of an empty map, should one ever slip through
        return {}
    if not isinstance(raw, dict):
        log.warning("[%s] streaks payload malformed: %.200s", exchange, data)
        return None
    runs: dict[str, int] = {}
    for api_key, run in raw.items():
        try:
            runs[str(api_key)] = int(run)
        except (TypeError, ValueError):
            continue
    return runs


def _has_streak_ladder(asset: Optional[dict]) -> bool:
    return bool(asset and any((asset.get("streak_sizes") or {}).values()))


def _streak_depth(asset: dict) -> int:
    """How many closes the run read needs: the deepest step of either kind."""
    return max((n for steps in (asset.get("streak_sizes") or {}).values() for n in steps), default=1)


def _streak_size(asset: dict, run: int) -> tuple[float, Optional[str], int]:
    """(size before balance scaling, step kind, step) for a signed run.

    The deepest step of the run's kind at or below its length applies, so a
    blank step carries the previous one (loss steps 2 and 5: three losses use
    step 2) and the deepest step keeps applying past the end of the ladder.
    No step reached — or run 0 — is the asset's base_size, kind None, step 0.
    """
    kind = "loss" if run < 0 else "win" if run > 0 else None
    steps = (asset.get("streak_sizes") or {}).get(kind or "", {})
    length = abs(run)
    step = 0
    for n in sorted(steps):
        if n <= length:
            step = n
    if step:
        return float(steps[step]), kind, step
    return float(asset["base_size"]), None, 0


def _account_run(account: dict, asset: Optional[dict], runs: Optional[dict[str, int]]) -> tuple[int, bool]:
    """(signed run, known) for one account. Unknown — the batched read failed —
    is sized as run 0, i.e. base size (owner's call, 2026-10-09): an outage of
    the history read must not stop or resize every customer's trades."""
    if not _has_streak_ladder(asset):
        return 0, True
    if runs is None:
        return 0, False
    return runs.get(account["api_key"], 0), True


# --- Bookkeeping helpers ------------------------------------------------------

def _upsert_position_api(account: dict, symbol: str, position_side: str, amount: float, entry_price: Optional[float]) -> None:
    payload = {
        "api_key": account["api_key"],
        "uni_id": account.get("uni_id"),
        "symbol": symbol,
        "position_side": position_side,
        "position_amt": amount,
    }
    if entry_price is not None:
        payload["entry_price"] = entry_price
    engine_client.post_json("positions/upsert", payload, exchange=exchange_of(account))


# The five fields an entry's tag carries to its closed trade when a streak
# step set the size (the API's EntryStreak). Absent = normal size.
STREAK_TAG_FIELDS = ("streak_kind", "streak_run", "streak_step", "streak_size", "streak_base_size")


def _entry_streak(q: dict) -> Optional[dict]:
    """The streak step that sized this entry, as its tag stores it — None at
    normal size, including an unreadable run (which trades base size). The
    run is sent unsigned; the kind says which way it ran."""
    if not q.get("streak_step"):
        return None
    return {
        "streak_kind": q["streak_kind"],
        "streak_run": abs(int(q["run"])),
        "streak_step": int(q["streak_step"]),
        "streak_size": q["entry_size"],
        "streak_base_size": q["base_size"],
    }


def _store_open_strategy(
    account: dict,
    symbol: str,
    position_side: str,
    strategy: Optional[str],
    streak: Optional[dict] = None,
    entry_balance: Optional[float] = None,
    entry_qty: Optional[float] = None,
    entry_first: bool = False,
) -> None:
    """Remember an entry's tag: its strategy label, on a coin with a streak
    ladder the step that sized it, and (2026-11-30) the balance this entry
    was sized on with its quantity. A label-less entry keeps the label an
    earlier entry of the stack left; the API keeps the balance as a
    size-weighted average over the stack, and `entry_first` (nothing was open
    on this coin and side before) starts that average over."""
    payload: dict = {"api_key": account["api_key"], "symbol": symbol, "position_side": position_side}
    if strategy:
        payload["strategy"] = strategy
    if streak:
        payload |= streak
    if entry_balance and entry_balance > 0 and entry_qty and entry_qty > 0:
        payload |= {"entry_balance": round(float(entry_balance), 8), "entry_qty": float(entry_qty),
                    "entry_first": bool(entry_first)}
    engine_client.post_json("open-strategies", payload, exchange=exchange_of(account))


def _entry_balance_of_tag(tag: Optional[dict]) -> Optional[float]:
    """The balance a recovered tag says the position was sized on, or None."""
    try:
        value = float((tag or {}).get("entry_balance") or 0)
    except (TypeError, ValueError):
        return None
    return value if value > 0 else None


def _recover_entry_tag(account: dict, symbol: str, position_side: str) -> Optional[dict]:
    """The open position's tag (strategy + streak fields), or None."""
    data = engine_client.get_json(
        "open-strategies", params={"api_key": account["api_key"], "symbol": symbol}, exchange=exchange_of(account)
    )
    if not data:
        return None
    for row in data.get("open_strategies", []):
        if row.get("position_side") == position_side:
            return row
    return None


def _streak_of_tag(tag: Optional[dict]) -> Optional[dict]:
    """The streak fields of a recovered tag, or None when it holds no streak."""
    if not tag or not tag.get("streak_kind"):
        return None
    return {k: tag.get(k) for k in STREAK_TAG_FIELDS}


def _consume_strategy(account: dict, symbol: str, position_side: str) -> None:
    engine_client.delete_json(
        "open-strategies",
        {"api_key": account["api_key"], "symbol": symbol, "position_side": position_side},
        exchange=exchange_of(account),
    )


def _closed_increments(
    account: dict,
    asset: Optional[dict],
    symbol: str,
    closed_qty: float,
    streak_runs: Optional[dict[str, int]] = None,
) -> tuple[Optional[int], Optional[int]]:
    """How many of THIS account's entry-sized units the closed position was
    worth, as (increments, cap) — the exit-side mirror of the entry's depth.

    The divisor is the SCALED entry size (`_scale_qty`), not the raw base_size,
    for exactly the reason the stack cap is measured that way: a 5,000 USDT
    account's entry is several base sizes, so dividing by base_size would report
    a 2-increment position as 10.

    Fail-soft everywhere — exits deliberately skip every asset gate, so a close
    must still work for a ticker whose asset row was disabled or deleted since
    the entry. No asset, no base size, or a zero scaled size just means the
    line is omitted from the message.

    Caveat worth knowing when reading a number back: the balance is today's, so
    a position opened before a large PnL swing is measured against a slightly
    different entry size than the one that opened it. Same approximation the
    entry-side `stacks_now` carries, and the reason this is rounded.

    With streak sizing the unit is the STREAK size: every entry in the stack
    being closed was opened at the account's current step (the run only moves
    when a trade closes, and this close is not recorded yet), so dividing by
    base_size would call three 25-unit entries "two" on a 50-unit base. An
    unreadable run falls back to base, like the entry.
    """
    if not asset or closed_qty <= 0:
        return None, None
    try:
        base_size = float(asset.get("base_size") or 0)
        balance = float(account.get("balance") or 0)
    except (TypeError, ValueError):
        return None, None
    if base_size <= 0:
        return None, None
    run, _known = _account_run(account, asset, streak_runs)
    if run:
        base_size, _kind, _step = _streak_size(asset, run)
    unit = _scale_qty(symbol, base_size, balance)
    if unit <= 0:
        return None, None
    count = int(round(closed_qty / unit))
    if count < 1:  # closed less than one entry — still a real close, just not a stack
        count = 1
    cap = int(float(asset.get("max_increments") or 0)) or None
    return count, cap


def _deferred_close_bookkeeping(
    account: dict,
    api: ExchangeClient,
    symbol: str,
    position_side: str,
    closed_qty: float,
    entry_price: Optional[float],
    strategy: Optional[str],
    order_result: Any,
    exit_batch_id: Optional[str] = None,
    increments_closed: Optional[int] = None,
    max_increments: Optional[int] = None,
    streak: Optional[dict] = None,
    entry_balance: Optional[float] = None,
) -> None:
    """After a close: fill summary from the venue -> past-position row + strategy consume.
    Runs on the bookkeeping pool, off the close path; the poller safety-net catches misses.

    Also reports this account's realized PnL into the signal's Telegram exit
    batch — in a `finally` so a bookkeeping failure still releases the message
    instead of stalling it until the watchdog fires.
    """
    realized_pnl, exit_price = (None, None)
    try:
        order_id = None
        if isinstance(order_result, dict):
            order_id = order_result.get("orderId")
        if order_id is not None:
            realized_pnl, exit_price = get_order_fill_summary(api, symbol, order_id)

        engine_client.post_json(
            "past-positions/sync",
            {
                "rows": [
                    {
                        "api_key": account["api_key"],
                        "uni_id": account.get("uni_id"),
                        "symbol": symbol,
                        "position_side": position_side,
                        "position_amt": closed_qty,
                        # The `Increments Closed (n/cap)` figure, kept on the row
                        # so the public trade count is increments, not close
                        # orders. Omitted (not null) when unknown: the API's
                        # null-fill leaves an earlier value untouched either way.
                        **({"increments_closed": increments_closed} if increments_closed else {}),
                        "entry_price": entry_price,
                        "exit_price": exit_price,
                        "realized_pnl": realized_pnl,
                        "side": "SELL" if position_side == "LONG" else "BUY",
                        "order_id": order_id if order_id is not None else 0,
                        "closed_at": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S"),
                        "strategy": strategy,
                        # Whether a streak step sized the entries this close
                        # took off, read back from the entry's tag. Omitted
                        # at normal size; the API's null-fill keeps it either way.
                        **(streak or {}),
                        # The balance those entries were sized on (size-weighted,
                        # from the tag): the trade's % is its P&L over it.
                        **({"entry_balance": entry_balance} if entry_balance else {}),
                    }
                ]
            },
            exchange=exchange_of(account),
        )
        _consume_strategy(account, symbol, position_side)
    except Exception:  # noqa: BLE001 - bookkeeping must never bubble into the pool
        log.exception("deferred close bookkeeping failed for %s %s", account.get("name"), symbol)
    finally:
        notify.report_exit_fill(
            exit_batch_id,
            realized_pnl=realized_pnl,
            exit_price=exit_price,
            quantity=closed_qty,
            # The balance the closed entries were SIZED on — the same base
            # the API measures this trade's % on (ReturnCalculator), so the
            # channel's PnL line is the site's figure. The wallet only for a
            # position opened before entry balances were tagged (2026-11-30).
            balance=entry_balance if entry_balance else account.get("balance"),
            increments=increments_closed,
            max_increments=max_increments,
            # Picks the taker rate the published percentage is netted at; the
            # row posted above still carries the venue's GROSS figure.
            exchange=exchange_of(account),
            # Whose figure the channel publishes. Passed through as None when
            # the accounts endpoint does not carry the flag, which is what
            # keeps the old pooled behaviour on an older API.
            is_master=account.get("is_master"),
        )


# --- Local JSONL log ----------------------------------------------------------

def _append_trade_log(entry: dict) -> None:
    try:
        with _TRADES_LOG_LOCK:
            with open(TRADES_LOG, "a", encoding="utf-8") as fh:
                fh.write(json.dumps(entry, default=str) + "\n")
    except OSError:
        log.exception("could not append %s", TRADES_LOG)


def _post_trade_log(summary: dict, exchange: str, quote: Optional[Any] = None) -> None:
    """Fire one exchange's aggregate row at that exchange's trade-logs endpoint,
    from the account pool. `exchange` is the route segment; the row itself
    does not carry it (the API stamps it from the route).

    `quote` is the arrival_quote read for a live Binance signal: the row is
    sent once it is in, with the book price added (it nearly always is in
    long before the job ends; no thread ever waits for it)."""
    payload = {k: v for k, v in summary.items() if k != "exchange"}
    arrival_quote.when_ready(
        quote,
        lambda fields: _ACCOUNT_EXECUTOR.submit(
            engine_client.post_json, "trade-logs", payload | fields, exchange=exchange,
        ),
    )


# --- Per-account execution ----------------------------------------------------

def _ms_since(t0: float) -> float:
    return round((time.perf_counter() - t0) * 1000, 1)


def _order_times(results: list) -> dict:
    """{first_order_ms, last_order_ms} over the accounts that sent an order —
    how long after the signal arrived the first and the last one left. Empty
    when none did (all skipped, or no arrival time)."""
    times = [r["order_ms"] for r in results if isinstance(r.get("order_ms"), (int, float))]
    if not times:
        return {}
    return {"first_order_ms": min(times), "last_order_ms": max(times)}


def _avg_fill_price(order_result: Any) -> Optional[float]:
    """The order's real executed price. Binance can answer avgPrice '0.00' on a
    filled market order (and MEXC's create response carries no price at all),
    so a non-positive or missing value is reported as unknown."""
    if not isinstance(order_result, dict):
        return None
    try:
        avg = float(order_result.get("avgPrice"))
    except (TypeError, ValueError):
        return None
    return avg if avg > 0 else None


def _position_entry_price(
    accounts: list, results: list, symbol: str, position_side: str
) -> Optional[float]:
    """The open position's entry price, read ONCE for a whole entry fan-out.

    Binance answers ``avgPrice`` "0.00" often enough on a filled MARKET order
    that the public alert would otherwise publish TradingView's signal price
    instead of the executed one — or, when the signal carried no price at all
    (the admin manual-trade console sends none), no ``Entry Price:`` line
    whatsoever. The position read carries the true post-fill entry price,
    which is the same fallback ``binance-flask`` reads for its master account.

    Read once per SIGNAL, not once per account: the channel publishes a single
    price and this is a weight-5 call, so spending it per account would put the
    poller budget behind a decoration. It is the entry price of the whole open
    position, so on a stacked entry it is the blended average rather than this
    fill alone — which is why it is consulted only when no account reported a
    real avgPrice. Fail-soft: None on any read error, and the caller keeps the
    signal price. With several exchanges, the first account that filled on any
    of them answers for all — the venues trade the same market.
    """
    by_key = {(exchange_of(a), a.get("uni_id")): a for a in accounts}
    account = next(
        (by_key[(r.get("exchange", "binance"), r["uni_id"])] for r in results
         if r.get("status") == "filled" and by_key.get((r.get("exchange", "binance"), r.get("uni_id")))),
        None,
    )
    if account is None:
        return None
    api = client_for(account)
    risk = position_risk_map(api, symbol)
    if not risk:  # None = unreadable, {} = flat — neither is a price
        return None
    _, entry = risk.get(position_side) or risk.get("BOTH") or (0.0, None)
    try:
        entry = float(entry)
    except (TypeError, ValueError):
        return None
    return entry if entry > 0 else None


# Skip reason when the MAIN account's stack on this coin and side is already
# full: nobody else may add either. SignalHealth files it as normal.
MAIN_ACCOUNT_FULL = "main account at max"


def _entry_quantities(symbol: str, asset: dict, account: dict, streak_runs: Optional[dict[str, int]]) -> dict:
    """What one entry on `account` would be: the size before scaling (base or
    the streak step), the scaled quantity, and the quantity at NORMAL size.
    Streak sizing swaps the size BEFORE scaling, so a streak step scales with
    the balance exactly as base_size does."""
    balance = float(account.get("balance") or 0)
    base_size = float(asset["base_size"])
    run, streak_known = _account_run(account, asset, streak_runs)
    entry_size, streak_kind, streak_step = _streak_size(asset, run)
    quantity = _scale_qty(symbol, entry_size, balance)
    normal_quantity = _scale_qty(symbol, base_size, balance) if streak_step else quantity
    return {
        "balance": balance, "base_size": base_size, "run": run, "streak_known": streak_known,
        "entry_size": entry_size, "streak_kind": streak_kind, "streak_step": streak_step,
        "quantity": quantity, "normal_quantity": normal_quantity,
    }


def _stack_verdict(
    current: float, quantity: float, normal_quantity: float, streak_step: int, max_increments: float,
) -> tuple[float, bool]:
    """(stacks_now, full) — THE stack-cap rule. Every account's own check and
    the main-account gate both call this, so "the main account is full" can
    never mean something different from the main account being refused.

    Counted in the size THIS entry would open, compared in WHOLE entries (the
    ratio rounded), plus a size ceiling whenever a streak step is active:
    `current + quantity` may never pass max_increments x the NORMAL entry."""
    stacks_now = round(current / quantity, 4) if quantity else 0.0
    over_ceiling = (
        streak_step > 0
        and max_increments > 0
        and current + quantity > max_increments * normal_quantity * (1 + 1e-6)
    )
    full = max_increments > 0 and (int(round(stacks_now)) + 1 > max_increments or over_ceiling)
    return stacks_now, full


def _main_account_full(
    symbol: str,
    position_side: str,
    asset: dict,
    accounts: list[dict],
    open_amounts: Optional[dict[str, float]],
    streak_runs: Optional[dict[str, int]],
) -> Optional[dict]:
    """The main account's stack on this coin and side, when it is FULL —
    {"account", "increment", "max_increments"} — else None.

    Owner's rule (2026-10-14): when the main account is at max, nobody adds.
    On 13 Oct a 4th RENDER signal found the main account at 3/3 and refused
    it, but one customer who had closed by hand on Binance read 0/3 and got a
    fresh first entry — and the public channel announced it as a reopen.

    None — so every account keeps only its own cap — whenever the answer is
    not KNOWN to be "full": no main account on this venue (MEXC today), an
    asset with no cap, an open size that could not be read, or a main account
    whose entry would be zero."""
    max_increments = float(asset.get("max_increments") or 0)
    if max_increments <= 0:
        return None
    master = next((a for a in accounts if a.get("is_master") and not tradeable(a)), None)
    if master is None:
        return None
    if open_amounts is not None:
        current = open_amounts.get(master["api_key"], 0.0)
    else:
        try:
            current = client_for(master).open_amount(symbol, position_side)
        except Exception:  # noqa: BLE001 - unknown is "not full", never a crash
            log.exception("main-account open size read failed for %s", symbol)
            current = None
    if current is None:
        return None
    q = _entry_quantities(symbol, asset, master, streak_runs)
    if q["quantity"] <= 0:
        return None
    stacks_now, full = _stack_verdict(current, q["quantity"], q["normal_quantity"], q["streak_step"], max_increments)
    if not full:
        return None
    return {
        "account": master.get("name"),
        "increment": int(round(stacks_now)),
        "max_increments": int(max_increments),
    }


def _run_account(
    account: dict,
    action: str,
    ticker: str,
    price: Optional[float],
    leverage: Optional[int],
    strategy: Optional[str],
    asset: Optional[dict],
    open_amounts: Optional[dict[str, float]],
    exit_batch_id: Optional[str] = None,
    streak_runs: Optional[dict[str, int]] = None,
    main_full: Optional[dict] = None,
    t0: Optional[float] = None,
) -> dict:
    """Execute one signal on one account. Returns a result dict with
    status: filled | skipped | failed (+ retryable flag on failures).
    `main_full` is _main_account_full's verdict for this venue (entries only).
    `t0` is when the signal arrived (time.perf_counter()): the result then
    carries `order_ms`, how long after that this account's order went out."""
    name = account.get("name") or account.get("api_key", "")[:8]
    exchange = exchange_of(account)
    base = {
        "account": name, "uni_id": account.get("uni_id"), "exchange": exchange,
        "status": "failed", "retryable": False,
        # Whose depth the public channel publishes — see _published_increment.
        # Absent (not False) on an API that does not send the flag.
        **({"is_master": bool(account["is_master"])} if "is_master" in account else {}),
    }
    is_entry = action in ENTRY_ACTIONS
    symbol = ticker.upper()

    # The one gate that applies to EXITS too: a row that can never be traded
    # on its venue (a MEXC account flagged demo — there is no MEXC testnet).
    # Nothing was ever opened through us on it, so there is nothing to close.
    untradeable = tradeable(account)
    if untradeable:
        _bump("accounts_skipped")
        return base | {"status": "skipped", "reason": untradeable}

    api = client_for(account)

    lock = symbol_locks.lock_for(account["api_key"], symbol, exchange)
    with lock:
        if is_entry:
            # Paused for an unpaid invoice (the API's `exits_only`): no new
            # trades until it is paid. Entry-only on purpose — the exit of a
            # position already open still runs, so a pause never leaves a
            # customer holding a position nobody closes (2026-11-25).
            if account.get("exits_only"):
                _bump("accounts_skipped")
                return base | {"status": "skipped", "reason": "paused (unpaid invoice)"}

            # The exchange itself refuses these credentials from our server
            # (Binance -2015 / MEXC 406: key invalid, our IP not allow-listed,
            # or a permission missing). Opening would burn an API call to be
            # told no, and the account has a disconnect deadline running.
            #
            # Entry-only, like every other gate here: an EXIT still tries. If
            # the user has since fixed their whitelist the exit goes through
            # and the success clears the flag — refusing to try would leave a
            # position open on an account we had written off.
            if account.get("key_blocked"):
                _bump("accounts_skipped")
                return base | {"status": "skipped", "reason": "api key blocked"}

            # Minimum-deposit gate, before any sizing work. Gated on deposited
            # capital, not balance, so a funded account keeps trading through a
            # drawdown. Exits never reach here — closing is always allowed.
            may_enter, total_deposit = _deposit_gate(account)
            if not may_enter:
                _bump("accounts_skipped")
                return base | {
                    "status": "skipped",
                    "reason": "deposit below minimum"
                    if total_deposit is not None
                    else "deposit unknown",
                    "sizing": {
                        "total_deposit": total_deposit,
                        "min_deposit": MIN_DEPOSIT,
                        "balance": float(account.get("balance") or 0),
                    },
                }

            # asset presence/base_size already validated job-level (fail closed).
            q = _entry_quantities(symbol, asset, account, streak_runs)
            balance, base_size = q["balance"], q["base_size"]
            run, streak_known = q["run"], q["streak_known"]
            entry_size, streak_kind, streak_step = q["entry_size"], q["streak_kind"], q["streak_step"]
            quantity, normal_quantity = q["quantity"], q["normal_quantity"]
            # Audit trail for the balance-proportional sizing: the INPUTS, not just
            # the answer, so any size (or skip) can be explained from the trade_logs
            # row alone without replaying the account's balance at signal time.
            sizing = {
                "balance": balance,
                "total_deposit": total_deposit,
                "min_deposit": MIN_DEPOSIT,
                "base_size": base_size,
                "reference_balance": REFERENCE_BALANCE,
                "coarse_step": symbol in COARSE_STEP_TICKERS,
                "quantity": quantity,
                "size_multiple": round(quantity / entry_size, 6) if entry_size else None,
                "stacks_now": None,
                # Two distinct numbers, deliberately both recorded: max_size is
                # the raw `assets.max_increments` COLUMN (position-size units),
                # max_increments is the entry COUNT derived from it. Storing only
                # the count would make a row unexplainable after someone edits
                # the asset; storing only the size repeats the confusion that
                # let the cap read "42 entries" for LTCUSDT.
                "max_size": float(asset.get("max_size") or 0),
                "max_increments": float(asset.get("max_increments") or 0),
            }
            if _has_streak_ladder(asset):
                # Only on assets with a ladder, so every other row stays as it was.
                # `streak_run` is signed (-3 = three losses, +2 = two wins);
                # `streak_size` is the size before scaling; base_size above stays
                # the asset's own figure so a row reads "base X, used Y".
                sizing |= {
                    "streak_run": run,
                    "streak_known": streak_known,
                    "streak_kind": streak_kind,
                    "streak_step": streak_step,
                    "streak_size": entry_size,
                    "normal_quantity": normal_quantity,
                }
            if quantity <= 0:
                _bump("accounts_skipped")
                return base | {"status": "skipped", "reason": "size too small", "sizing": sizing}

            # Stack cap in whole increments: DB-first (batched), venue fallback.
            #
            # Measured in THIS ACCOUNT'S entry size (`quantity`), not the raw
            # base_size — so max_increments means "how many entries may stack",
            # the same number for everyone, and the exposure it allows scales
            # with the balance exactly as the entry does. Dividing by base_size
            # instead made the cap one fixed absolute size for every account:
            # anything from ~3x the reference balance up filled it with its
            # first entry and could never add.
            #
            # The divisor is the size THIS signal would open, so a balance that
            # moved since the earlier entries shifts the ratio slightly — which
            # is why the cap compares WHOLE entries (the ratio rounded), never
            # the raw ratio. On 2026-09-30 two accounts holding exactly 2 of 3
            # read 2.0076 (entry 184.8 then 183.4 LTC) and 2.1 (a balance a few
            # dollars under 2,100 dropped the entry from 29.4 to 28), were
            # refused the 3rd — and cheapest — entry as "maxed", and closed
            # the trade at a loss the fully-stacked accounts did not take.
            position_side = "LONG" if action == "BUY" else "SHORT"
            max_increments = sizing["max_increments"]
            # `current` is resolved whenever it is already paid for: the batched
            # DB read covers the whole fan-out in one call, so the depth is free
            # even for an asset with no cap — and recording it makes an entry's
            # position in the stack explainable from the trade_logs row alone.
            # The per-account venue fallback is NOT spent just to decorate a
            # Telegram line: without the batch, only a real cap justifies it.
            current = None
            if open_amounts is not None:
                current = open_amounts.get(account["api_key"], 0.0)
            elif max_increments > 0:
                current = api.open_amount(symbol, position_side)

            # With streak sizing the count stays measured in the size THIS entry
            # opens: every entry of an open stack shares one streak step,
            # because the run only moves when a trade on the coin closes. The
            # size ceiling below covers the rest — a close on the OPPOSITE side
            # or an admin edit moving the step mid-stack, and a WIN step bigger
            # than base: the position may never pass max_increments × the NORMAL
            # entry, the asset's max position size at this balance.
            stacks_now = None
            if current is not None:
                stacks_now, full = _stack_verdict(current, quantity, normal_quantity, streak_step, max_increments)
                sizing["stacks_now"] = stacks_now
                if full:
                    _bump("accounts_skipped")
                    return base | {
                        "status": "skipped",
                        "reason": "maxed sizing",
                        "sizing": sizing,
                        # Depth this account is stuck at, for the admin note.
                        "increment": int(round(stacks_now)),
                        "max_increments": int(max_increments),
                    }
            elif max_increments > 0:
                # A cap is configured but the open size could not be read from
                # either source. Entering blind is how a stack walks past its
                # limit, so this fails closed — the same rule the asset and
                # deposit gates follow. Entry-only: exits never reach here, so
                # an unreadable account can still close what it holds. A coin
                # this network does not list is the more precise answer.
                _bump("accounts_skipped")
                reason = api.not_listed(symbol) or "stack depth unknown"
                return base | {"status": "skipped", "reason": reason, "sizing": sizing}

            # The main account is already full on this coin and side: nobody
            # adds, even an account with room of its own (one that closed by
            # hand, or connected late). Checked after the account's own cap so
            # a full account still reads "maxed sizing".
            if main_full and not account.get("is_master"):
                _bump("accounts_skipped")
                return base | {
                    "status": "skipped",
                    "reason": MAIN_ACCOUNT_FULL,
                    "sizing": sizing,
                    "increment": int(round(stacks_now)) if stacks_now is not None else None,
                    "max_increments": int(max_increments) or None,
                    "main_increment": main_full["increment"],
                }

            lev = _effective_leverage(asset, leverage)
            applied, refusal, also_refused = _maybe_set_leverage(api, symbol, lev)
            # Refused outright (no fallback accepted) — the order still goes,
            # at whatever the account holds, and names the refusal if it fails.
            leverage_refused = refusal if applied is None else None
            base["leverage"] = applied if applied is not None else lev
            if applied is not None and lev is not None and applied != lev:
                # Stepped down (25x refused -> 15x): the Signal Log, the
                # private-feed summary and the daily admin note read this.
                base["leverage_fallback"] = {"asked": lev, "used": applied, "refused": refusal,
                                             "also_refused": list(also_refused)}

            # The exchange's position limit at this leverage (exchange_limit):
            # shrink an entry that would pass it, skip one with no room left —
            # instead of an order Binance refuses -2027. A refused leverage
            # leaves the account's real leverage unknown, so no limit is assumed.
            limit = exchange_limit.fit(
                api, symbol, position_side, applied, current, quantity, price,
            )
            if limit["action"] == "skip":
                _bump("accounts_skipped")
                sizing["limit"] = limit
                return base | {"status": "skipped", "reason": exchange_limit.LIMIT_REACHED, "sizing": sizing}
            if limit["action"] == "shrink":
                sizing["limit"] = limit
                quantity = limit["quantity"]
                sizing["quantity"] = quantity

            if t0 is not None:
                base["order_ms"] = _ms_since(t0)
            result = handle_entry(api, symbol, "BUY" if action == "BUY" else "SELL", quantity, price)

            if result is not None and result.get("status") == NOT_LISTED:
                _bump("accounts_skipped")
                return base | {"status": "skipped", "reason": result["reason"], "sizing": sizing}
            if result is None or result.get("result") is None:
                _bump("accounts_failed")
                # Entries retry ONLY when the request never reached the exchange
                # (a rate-limit backoff fails fast, before any order). A
                # timeout, by contrast, leaves the execution status unknown —
                # and an entry replayed blind is how one signal becomes two
                # positions. Exits are the opposite case: they re-read first.
                retryable = bool(result and result.get("rate_limited"))
                error = (result or {}).get("error", "no response")
                if leverage_refused:
                    error = f"{error} — {lev}x leverage refused ({leverage_refused})"
                    if also_refused:
                        error += f"; {' and '.join(f'{x}x' for x in also_refused)} refused too"
                return base | {
                    "error": error,
                    "retryable": retryable,
                    "sizing": sizing,
                    **({"leverage_refused": leverage_refused} if leverage_refused else {}),
                    # What the look-up after an unanswered order found
                    # (trading_handler.confirm_entry): not_placed | unknown.
                    **({"entry_check": result["entry_check"]} if result and result.get("entry_check") else {}),
                }

            # No answer arrived, but the look-up found the order filled
            # (confirm_entry): from here it is an ordinary fill, of what the
            # exchange says executed — so the position, the entry's tag (the
            # balance it was sized on) and the stack depth are all recorded.
            confirmed_late = bool(result.get("confirmed_late"))
            if confirmed_late and result.get("quantity") and float(result["quantity"]) != quantity:
                # A partial fill: the sizing block keeps the planned size.
                quantity = float(result["quantity"])
                sizing["quantity_filled"] = quantity

            # The order's real executed price beats TradingView's `close` for the
            # snapshot: `price` is what the strategy saw, not what we paid. Still
            # only a hint — the positions poller overwrites it with the venue's
            # own entry price on the next tick.
            fill_price = _avg_fill_price(result.get("result"))
            new_amount = (open_amounts or {}).get(account["api_key"], 0.0) + quantity
            _upsert_position_api(account, symbol, position_side, new_amount, fill_price or price)
            # Every filled entry writes the tag (2026-11-30): it carries the
            # balance this entry was sized on to the closed trade, whose % is
            # its P&L over that balance. On a coin with a streak ladder it also
            # says whether a step sized it (and a normal-size entry clears a
            # stale step left by a position closed outside the bot). After the
            # order, so it never delays one.
            _store_open_strategy(
                account, symbol, position_side, strategy, _entry_streak(q),
                entry_balance=balance, entry_qty=quantity, entry_first=current == 0,
            )
            _bump("accounts_traded")
            return base | {
                "status": "filled",
                "quantity": quantity,
                "fill_price": fill_price,
                "sizing": sizing,
                # Stack depth AFTER this fill: the pre-entry count plus this one.
                # Derived rather than re-read — the reference bot asks Binance for
                # the new position size per account per signal purely to print
                # this number, which is an API call per account we already have
                # the answer for.
                "increment": int(round(stacks_now)) + 1 if stacks_now is not None else None,
                "max_increments": int(max_increments) or None,
                # Shrunk to fit the exchange's position limit (the hourly email lists these).
                **({"shrunk_by_limit": True} if limit["action"] == "shrink" else {}),
                # The exchange did not answer in time; a look-up confirmed the
                # fill (Signal Log pill). `late_error` is what the order call said.
                **({"confirmed_late": True, "late_error": result.get("late_error")} if confirmed_late else {}),
            }

        # --- EXIT_LONG / EXIT_SHORT ------------------------------------------
        position_side = "LONG" if action == "EXIT_LONG" else "SHORT"
        if t0 is not None:
            # An exit reads the position first, inside handle_exit: this is
            # when that read (and then the close) started.
            base["order_ms"] = _ms_since(t0)
        result = handle_exit(api, symbol, position_side, price)

        if result is None:
            _bump("accounts_failed")
            return base | {"error": "no response"}
        if result.get("status", "").startswith("no "):
            _bump("accounts_skipped")
            return base | {"status": "skipped", "reason": result["status"]}
        if result.get("status") == NOT_LISTED:
            # No position can exist on a contract the network does not list:
            # a skip, never a failure the retry queue would chase for 5 minutes.
            _bump("accounts_skipped")
            return base | {"status": "skipped", "reason": result["reason"]}
        if result.get("result") is None:
            _bump("accounts_failed")
            # Unconfirmed exits are safe to retry — every attempt re-reads the
            # position first, so a close that did land is seen as flat. But only
            # a TRANSIENT failure is worth repeating: a rejection (precision,
            # min notional, position-mode mismatch) answers the same way in 60s,
            # and marking it retryable is what buried a real problem under five
            # silent attempts before anyone was told.
            retryable = bool(result.get("transient") or result.get("rate_limited"))
            return base | {"error": result.get("error", "unknown"), "retryable": retryable}

        closed_qty = float(result.get("closed_quantity") or 0)
        entry_price = result.get("entry_price")
        # Read the entry's tag NOW, before a later entry can overwrite it. Every
        # exit reads it since 2026-11-30: it carries the balance the position
        # was sized on (besides a missing label and a streak step). A local
        # call, after the order — it never delays a close.
        entry_tag = _recover_entry_tag(account, symbol, position_side)
        tag = strategy or (entry_tag or {}).get("strategy")
        increments_closed, max_increments = _closed_increments(account, asset, symbol, closed_qty, streak_runs)
        _upsert_position_api(account, symbol, position_side, 0.0, None)
        _BOOKKEEPING_EXECUTOR.submit(
            _deferred_close_bookkeeping,
            account, api, symbol, position_side, closed_qty, entry_price, tag,
            result.get("result"), exit_batch_id,
            increments_closed, max_increments, _streak_of_tag(entry_tag),
            _entry_balance_of_tag(entry_tag),
        )
        _bump("accounts_traded")
        return base | {
            "status": "filled",
            "closed_quantity": closed_qty,
            "increment": increments_closed,
            "max_increments": max_increments,
        }


# --- Job (one signal, all accounts, every exchange) ---------------------------

def _warm_limits(accounts: list[dict], symbol: str, price: Optional[float]) -> list:
    """Start one position-limit warm-up per exchange host (mainnet, testnet)
    on the plan pool, with the key of an account that is about to trade —
    the master's when it is in the fan-out. Returns the futures; the plan
    waits for them after its own read, since the first account to reach the
    limit check would wait for the same read anyway. Never raises.

    A paused or key-blocked account is never used: the read is signed, and
    a success on a blocked key would clear its flag outside the normal path."""
    seen: set[str] = set()
    futures: list = []
    for account in sorted(accounts, key=lambda a: not a.get("is_master")):
        if account.get("key_blocked") or account.get("exits_only"):
            continue
        try:
            api = client_for(account)
        except Exception:  # noqa: BLE001 - a warm-up must never fail a signal
            continue
        if not hasattr(api, "leverage_brackets"):
            continue  # a venue whose limit is not checked (MEXC, Bybit)
        host = str(getattr(api, "base_url", ""))
        if host in seen:
            continue
        seen.add(host)
        futures.append(_PLAN_EXECUTOR.submit(exchange_limit.prefetch, api, symbol, price))
    return futures


def _plan_exchange(
    exchange: str,
    action: str,
    symbol: str,
    uni_filter: Optional[set[str]],
    main_gate: bool = False,
    feed: Optional[str] = MAIN_FEED,
    strategy: Optional[str] = None,
    price: Optional[float] = None,
) -> dict:
    """What one exchange will do with the signal.

    ``{"reject": reason}`` when an entry fails this venue's asset gate (plus
    ``reject_detail`` for a switched-off coin: was it the kill switch?) or
    names a strategy paused on Admin → Strategies (STRATEGY_PAUSED; exits
    still run, so a paused strategy's open positions can always close),
    ``{"empty": True}`` when it has no eligible accounts, otherwise the asset,
    the accounts and the batched open-amounts read. Each venue is planned on
    its own so a ticker not configured on MEXC cannot stop Binance trading it.

    `main_gate` turns on the main-account rule (_main_account_full) — a live
    signal to everyone only, never a targeted manual trade or a retry.

    `feed` keeps only the accounts on that signal feed (hooks.account_feed);
    None keeps every feed — the admin's manual close, which names its
    accounts and must be able to close a tester's position too.
    """
    is_entry = action in ENTRY_ACTIONS
    asset = get_asset(symbol, exchange)
    if is_entry:
        # The strategy's own on/off switch (owner, 2026-11-27 — it was stored
        # but never read). Checked after get_asset(), which loads the list.
        if strategy_paused(strategy, exchange):
            return {"reject": STRATEGY_PAUSED, "reject_detail": {"strategy": strategy}}
        # FAIL CLOSED: entries need an enabled asset row with a base size.
        # The reason says WHICH gap — switched off, never added, or a list
        # that never loaded — so the admin alert can say what to do.
        if asset is None:
            reason, detail = asset_rejection(symbol, exchange)
            return {"reject": reason, "reject_detail": detail}
        # The coin is on, but only for some feeds (2026-12-10: DEXE and
        # SANTOS for the sub-master only). Exits never reach this.
        if feed is not None and not feed_allowed(asset, feed):
            return {"reject": ASSET_FEED_OFF,
                    "reject_detail": {"feed": feed, "feeds": sorted(asset.get("feeds") or ())}}
        if not asset.get("base_size"):
            return {"reject": "asset_misconfigured_base_size"}
        # Directional gate from the asset's side column (ALL | LONG | SHORT).
        allowed = asset.get("side", "ALL")
        wanted = "LONG" if action == "BUY" else "SHORT"
        if allowed not in ("ALL", wanted):
            return {"reject": f"side_{allowed}_blocks_{action}"}

    accounts = fetch_accounts(exchange=exchange)
    if feed is not None:
        accounts = [a for a in accounts if account_feed(a) == feed]
    elif is_entry and asset is not None:
        # No feed named (only a manual close does that today): an entry still
        # reaches only the feeds the coin is on.
        accounts = [a for a in accounts if feed_allowed(asset, account_feed(a))]
    if uni_filter is not None:
        accounts = [a for a in accounts if a.get("uni_id") in uni_filter]
    if not accounts:
        return {"empty": True}

    # The reads below are independent, so they run side by side (2026-12-13):
    # until then each waited for the one before, and every one of them sat
    # between the signal arriving and the first order leaving.
    # Binance's position limits for the coin, read ONCE here instead of by
    # every account in the fan-out (exchange_limit.prefetch). Usually nothing
    # to read at all: the limits are kept an hour and the signal's own price
    # stands in for the mark.
    warmups = _warm_limits(accounts, symbol, price) if is_entry else []

    # Streak sizing: one batched read for the whole fan-out, only for an asset
    # with a ladder. Read on exits too — the close message's
    # `Increments Closed` divides by the streak size the stack was opened at.
    streaks_future = None
    if _has_streak_ladder(asset):
        streaks_future = _PLAN_EXECUTOR.submit(_fetch_streaks, symbol, exchange, _streak_depth(asset))

    open_amounts = None
    if is_entry:
        position_side = "LONG" if action == "BUY" else "SHORT"
        open_amounts = _fetch_open_amounts(symbol, position_side, exchange)  # one batched call
        if open_amounts is None:
            log.warning("[%s] engine positions/check unavailable — per-account venue fallback", exchange)

    streak_runs = None
    if streaks_future is not None:
        try:
            streak_runs = streaks_future.result()
        except Exception:  # noqa: BLE001 - unreadable = base size, never a crash
            log.exception("[%s] streak read crashed for %s", exchange, symbol)
        if streak_runs is None:
            log.warning("[%s] streaks unavailable for %s — base size for every account", exchange, symbol)
    for warmup in warmups:
        warmup.result()  # prefetch never raises

    main_full = None
    if is_entry and main_gate and uni_filter is None:
        main_full = _main_account_full(
            symbol, "LONG" if action == "BUY" else "SHORT", asset, accounts, open_amounts, streak_runs,
        )
    return {
        "asset": asset, "accounts": accounts, "open_amounts": open_amounts,
        "streak_runs": streak_runs, "main_full": main_full,
    }


def _daily_reject_key(reason: str, exchange: str, symbol: str, strategy: Optional[str]) -> str:
    """The once-a-day key for a "switched off" rejection. A coin's key is the
    one used since 2026-11-09 (the state file already holds it); a paused
    strategy's names the strategy, so pausing a second one is told too."""
    if reason == STRATEGY_PAUSED:
        return f"{STRATEGY_PAUSED}|{exchange}|{symbol}|{(strategy or '').strip().lower()}"
    return f"{reason}|{exchange}|{symbol}"


def _process_trade_job(
    action: str,
    ticker: str,
    price: Optional[float],
    leverage: Optional[int],
    strategy: Optional[str],
    target_uni_ids: Optional[set[str]] = None,
    is_retry: bool = False,
    announce: bool = True,
    exchanges: Optional[Sequence[str]] = None,
    targets: Optional[dict[str, set[str]]] = None,
    feed: Optional[str] = MAIN_FEED,
    delivery: Optional[dict] = None,
    received_perf: Optional[float] = None,
    journal_id: Optional[str] = None,
    arrival: Optional[Any] = None,
) -> dict:
    """Every trade job — a live signal, a retry, an admin's close — runs
    through here (2026-12-13):
    - one at a time per coin, in arrival order (coin_queue): the job waits
      for the one ahead of it on the same coin, so it reads the open size
      that one wrote and a close never overtakes the entry before it;
    - counted as running, so a stop waits for it (restart_safety.wait_idle);
    - and, for a live signal, taken off the restart journal when it ends
      (`journal_id`, written by the webhook when it accepted the signal).
    The job itself is _trade_job."""
    restart_safety.job_started()
    try:
        with coin_queue.turn(ticker, hooks.COIN_QUEUE_WAIT_SECONDS) as queued_ms:
            return _trade_job(
                action, ticker, price, leverage, strategy, target_uni_ids,
                is_retry=is_retry, announce=announce, exchanges=exchanges, targets=targets,
                feed=feed, delivery=delivery, received_perf=received_perf, queued_ms=queued_ms,
                arrival=arrival,
            )
    finally:
        restart_safety.end(journal_id)
        restart_safety.job_finished()


def _trade_job(
    action: str,
    ticker: str,
    price: Optional[float],
    leverage: Optional[int],
    strategy: Optional[str],
    target_uni_ids: Optional[set[str]] = None,
    is_retry: bool = False,
    announce: bool = True,
    exchanges: Optional[Sequence[str]] = None,
    targets: Optional[dict[str, set[str]]] = None,
    feed: Optional[str] = MAIN_FEED,
    delivery: Optional[dict] = None,
    received_perf: Optional[float] = None,
    queued_ms: float = 0.0,
    arrival: Optional[Any] = None,
) -> dict:
    """Runs on the dispatch pool. Fans the signal out to every account on every
    exchange it applies to, and returns the MERGED summary.

    `queued_ms` is how long the job waited for the signal ahead of it on the
    same coin (coin_queue); it is stamped on every account that sent an
    order, beside `order_ms`, so a slow first order can be explained.

    `received_perf` is the webhook's time.perf_counter() at arrival: each
    account's `order_ms` is measured from it (from the job's start for a retry
    or an internal call, which have no arrival).

    `exchanges` narrows a live signal to a subset of the enabled venues (the
    admin manual-trade console); `targets` is the retry queue's
    {exchange: uni_ids} — a user with accounts on two venues is only ever
    replayed on the one that failed. `target_uni_ids` is the payload's flat
    user filter and applies on every venue.

    `announce` is whether THIS run owes the public channel a message. A live run
    always does; a retry does only when the live run published nothing (every
    account failed), which is the case where the close would otherwise never
    reach the channel at all. The retry queue clears the flag as soon as any run
    fills, so one signal is never announced twice.

    `feed` is the signal feed the job came in on (hooks.FEEDS): only accounts
    on that feed trade it. A TEST-feed job is never announced anywhere public,
    skips the main-account rule (testers follow other signals than the
    master) and reports to the admin chat under a test banner only. None =
    every feed, for the admin's manual close.

    `delivery` is the webhook's timing (`_delivery`): when TradingView fired
    the alert, when we received it, how fast we answered. Stamped on every
    trade-logs row this job writes; None for a retry or an internal call.

    `arrival` is the book price read when the signal arrived (arrival_quote,
    a Future; None when none was taken): added to the trade-logs rows.
    """
    started = time.time()
    t0 = received_perf if received_perf is not None else time.perf_counter()
    symbol = ticker.upper()
    is_entry = action in ENTRY_ACTIONS
    position_side = "LONG" if action in ("BUY", "EXIT_LONG") else "SHORT"
    if feed in PRIVATE_FEEDS:
        announce = False

    live = enabled_exchanges()
    if targets:
        run = [ex for ex in live if ex in targets]
    else:
        run = [ex for ex in live if not exchanges or ex in exchanges]
    if not run:
        run = list(live)

    # The main-account rule applies to a live signal sent to everyone. A
    # retry re-places what one account missed of THIS signal (the main account
    # may have filled it meanwhile), and a targeted manual trade is an admin's
    # deliberate choice — neither is held back.
    # The test feed never meets the main-account rule: its accounts follow
    # other signals than the master, so the master's stack says nothing
    # about theirs (and the master is never on the test feed anyway).
    # The sub-master feed neither: the sub-master follows its own run and its
    # own signals (2026-11-18).
    main_gate = (is_entry and not is_retry and not targets and target_uni_ids is None
                 and feed not in PRIVATE_FEEDS)
    plans = {
        ex: _plan_exchange(ex, action, symbol, targets.get(ex) if targets else target_uni_ids, main_gate, feed,
                           strategy=strategy, price=price)
        for ex in run
    }
    runnable = {ex: plan for ex, plan in plans.items() if "accounts" in plan}
    # What this job counts as for the Signal Log and the alerts. A manual close
    # (feed None) of tester accounts only is test traffic too.
    job_feed = feed or _feed_of_accounts([a for plan in runnable.values() for a in plan["accounts"]])
    # Test and sub-master traffic is reported privately (admin chat, its
    # own banner), never through the public builders.
    is_test = job_feed in PRIVATE_FEEDS

    if not runnable:
        # Nothing ran anywhere: every venue rejected the entry or had no
        # accounts. One alert for the whole signal, one rejected row per venue.
        reasons = {ex: plans[ex].get("reject", "no_accounts") for ex in run}
        distinct = sorted(set(reasons.values()))
        reason_text = distinct[0] if len(distinct) == 1 else "; ".join(
            f"{label(ex)}: {reason}" for ex, reason in reasons.items()
        )
        log.warning("signal rejected: %s %s (%s) [%s feed]", action, symbol, reason_text, job_feed)
        # One plain sentence per venue on what is wrong and where to fix it;
        # the reason code stays in the message for searching.
        hints = list(dict.fromkeys(
            h for ex in run
            if (h := notify.reject_hint(reasons[ex], symbol, label(ex), plans[ex].get("reject_detail"), action=action))
        ))
        # A coin switched off is announced ONCE per day per venue (owner,
        # 2026-11-09) — main and test feed alike, BUY and SELL alike — and so
        # is a paused strategy (2026-11-27): both are a switch doing what it
        # was told. Any other cause on any venue still alerts every time: that
        # one needs a human. The Signal Log row below is written either way.
        # A coin on for other feeds only (2026-12-10) is the same kind of switch.
        daily = all(r in ("asset_disabled", STRATEGY_PAUSED, ASSET_FEED_OFF) for r in reasons.values())
        if daily and not daily_alerts.first_today(
            _daily_reject_key(reasons[ex], ex, symbol, strategy) for ex in run
        ):
            log.info("signal rejected: %s %s — switched off, already announced today", action, symbol)
        elif is_test:
            notify.notify_test_feed_rejected(action, symbol, reason_text, label=labels(run), hints=hints, daily=daily,
                                             feed=job_feed)
        else:
            notify.notify_rejected(action, symbol, reason_text, label=labels(run), hints=hints, daily=daily)
        per_exchange = [
            _reject_summary(action, symbol, price, strategy, leverage, reasons[ex], ex, feed=job_feed) for ex in run
        ]
        merged = _merge_summaries(action, symbol, price, strategy, leverage, per_exchange, is_retry=is_retry)
        _finish_job(merged, per_exchange, started, delivery, arrival)
        return merged

    # Exits announce once, with realized PnL — opened BEFORE the fan-out so no
    # account's deferred bookkeeping can report into a batch that doesn't exist
    # yet. A retry opens one only when the live run published nothing, so a
    # close that took two attempts still reaches the channel exactly once.
    exit_batch_id = None
    if not is_entry and announce:
        exit_batch_id = notify.open_exit_batch(action, symbol, price=price)

    futures = {}
    for ex, plan in runnable.items():
        for account in plan["accounts"]:
            future = _ACCOUNT_EXECUTOR.submit(
                _run_account, account, action, symbol, price, leverage, strategy, plan["asset"],
                plan["open_amounts"], exit_batch_id, plan.get("streak_runs"), plan.get("main_full"),
                t0=t0,
            )
            futures[future] = account
    results = []
    for future in as_completed(futures):
        account = futures[future]
        try:
            results.append(future.result())
        except Exception as exc:  # noqa: BLE001 - one account must never kill the job
            log.exception("account task crashed for %s", account.get("name"))
            _bump("accounts_failed")
            results.append({
                "account": account.get("name"),
                "uni_id": account.get("uni_id"),
                "exchange": exchange_of(account),
                "status": "failed",
                "error": f"crash: {exc}",
                "retryable": False,
            })
    if queued_ms >= 1:
        for r in results:
            if "order_ms" in r:
                r["queued_ms"] = round(queued_ms, 1)

    filled = sum(1 for r in results if r["status"] == "filled")
    failed = sum(1 for r in results if r["status"] == "failed")
    skipped = sum(1 for r in results if r["status"] == "skipped")

    # The retry decision is made BEFORE the alert, because it decides what the
    # alert says: a red "MANUAL ACTION REQUIRED" for a timeout the queue clears
    # 60s later is how a real alert learns to be ignored.
    retrying: dict[str, set[str]] = {}
    if RETRY_ENABLED and not is_retry:
        for r in results:
            if r["status"] == "failed" and r.get("retryable") and r.get("uni_id"):
                retrying.setdefault(r.get("exchange", "binance"), set()).add(r["uni_id"])
        if retrying:
            from binance_abcd.retry_queue import enqueue_retry  # local import: avoid cycle

            enqueue_retry(
                action, symbol, price, leverage, strategy, retrying,
                # Nothing filled -> this run published nothing, so the retry
                # inherits the message — but only a message this run owed. A
                # silent run (the admin's manual close) must not grow a public
                # post just because its first attempt timed out.
                announce=announce and filled == 0,
                # A test-feed retry stays on the test feed; a manual close's
                # (None) keeps reaching whichever feed its accounts are on.
                feed=feed,
            )

    # What the channel prints beside an entry, best source first: a real
    # avgPrice from any account that filled, then the position's own entry
    # price (one extra read, only when the venue withheld every avgPrice), and
    # the signal price last — which for a manual trade does not exist at all.
    fill_price = _mean_fill_price(results)
    if is_entry and announce and not is_retry and filled and fill_price is None:
        all_accounts = [a for plan in runnable.values() for a in plan["accounts"]]
        fill_price = _position_entry_price(all_accounts, results, symbol, position_side)

    filled_on = [ex for ex in runnable if any(r.get("exchange") == ex and r["status"] == "filled" for r in results)]
    if is_test:
        # One private summary per test signal — never the public builders, and
        # never _send_admin, whose fallback is the public channel.
        notify.notify_test_feed(
            action, symbol,
            [(_account_label(r, len(live) > 1), r) for r in results],
            filled=filled, failed=failed, skipped=skipped, is_retry=is_retry,
            retrying=bool(retrying), label=labels(filled_on or list(runnable)),
            feed=job_feed,
        )
        # The sub-master trades real money: a close refused outright is
        # emailed at once, exactly as on the main feed (stuck_exits). The test
        # feed's is not.
        if job_feed == SUBMASTER_FEED and not is_retry:
            stuck_exits.report(action, symbol, [
                {"exchange": r.get("exchange", "binance"), "uni_id": r.get("uni_id"),
                 "name": r.get("account"), "error": r.get("error")}
                for r in results if r["status"] == "failed"
                and r.get("uni_id") not in retrying.get(r.get("exchange", "binance"), set())
            ], why="rejected")
    else:
        _notify_job(action, symbol, price, results,
                    filled=filled, failed=failed, skipped=skipped,
                    exit_batch_id=exit_batch_id, is_retry=is_retry,
                    retrying=retrying, fill_price=fill_price,
                    venue_label=labels(filled_on or list(runnable)),
                    name_venues=len(live) > 1)

    per_exchange = []
    for ex in run:
        if ex in runnable:
            # The Signal Log row records the leverage this venue's entries ASKED
            # for (the coin's own setting beats the alert's), not the alert's.
            venue_leverage = _effective_leverage(runnable[ex].get("asset"), leverage) if is_entry else leverage
            per_exchange.append(_exchange_summary(
                action, symbol, price, strategy, venue_leverage, ex, is_retry,
                [r for r in results if r.get("exchange") == ex],
                target_count=len(runnable[ex]["accounts"]),
                feed=job_feed,
            ))
        elif "reject" in plans[ex]:
            # This venue refused the entry while another traded it: its Signal
            # Log still records why, but nobody is paged for it.
            log.warning("[%s] signal rejected: %s %s (%s)", ex, action, symbol, plans[ex]["reject"])
            per_exchange.append(_reject_summary(
                action, symbol, price, strategy, leverage, plans[ex]["reject"], ex, feed=job_feed,
            ))
        # A venue with no eligible accounts while another ran is skipped
        # silently — enabling MEXC before its first account exists must not
        # write a rejected row per signal.

    merged = _merge_summaries(action, symbol, price, strategy, leverage, per_exchange, is_retry=is_retry)
    _finish_job(merged, per_exchange, started, delivery, arrival)
    return merged


def _feed_of_accounts(accounts: list[dict]) -> str:
    """A private feed only when every account is on that ONE feed — a manual
    close that names testers (or the sub-master) alone. Anything else (none,
    mixed, main) is main traffic."""
    feeds = {account_feed(a) for a in accounts}
    if len(feeds) == 1 and (only := next(iter(feeds))) in PRIVATE_FEEDS:
        return only
    return MAIN_FEED


def _exchange_summary(
    action: str, symbol: str, price, strategy, leverage, exchange: str, is_retry: bool,
    results: list, *, target_count: int, feed: str = MAIN_FEED,
) -> dict:
    """One venue's trade-logs row — today's exact shape plus `exchange` and
    the `feed` it came in on (the Signal Log tags and filters by it)."""
    filled = sum(1 for r in results if r["status"] == "filled")
    failed = sum(1 for r in results if r["status"] == "failed")
    skipped = sum(1 for r in results if r["status"] == "skipped")
    return {
        "action": action,
        "ticker": symbol,
        "success": filled > 0 and failed == 0,
        "price": price,
        "strategy": strategy,
        "leverage": leverage,
        "category": "retry" if is_retry else "signal",
        "target_count": target_count,
        "filled": filled,
        "failed": failed,
        "skipped": skipped,
        "details": results,
        "ts": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S"),
        "exchange": exchange,
        "feed": feed,
    }


def _merge_summaries(action: str, symbol: str, price, strategy, leverage, per_exchange: list, *, is_retry: bool) -> dict:
    """The whole signal as one dict — what the retry queue and the local JSONL
    read. Counts are summed, `details` concatenated (every row carries its
    `exchange`), `category` is rejected only when NO venue ran it."""
    ran = [s for s in per_exchange if s["category"] != "rejected"]
    filled = sum(s["filled"] for s in per_exchange)
    failed = sum(s["failed"] for s in per_exchange)
    return {
        "action": action,
        "ticker": symbol,
        "success": filled > 0 and failed == 0,
        "price": price,
        "strategy": strategy,
        "leverage": leverage,
        "category": ("retry" if is_retry else "signal") if ran else "rejected",
        "target_count": sum(s["target_count"] for s in per_exchange),
        "filled": filled,
        "failed": failed,
        "skipped": sum(s["skipped"] for s in per_exchange),
        "details": [row for s in per_exchange for row in s["details"]],
        "ts": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S"),
        "exchanges": [s["exchange"] for s in per_exchange],
        "feed": per_exchange[0].get("feed", MAIN_FEED) if per_exchange else MAIN_FEED,
    }


def _mean_fill_price(results: list) -> Optional[float]:
    """Average executed price across the accounts that filled. Order-independent
    (as_completed is not deterministic) and None when no fill reported a price."""
    prices = [r["fill_price"] for r in results if r.get("fill_price")]
    return sum(prices) / len(prices) if prices else None


def _published_increment(results: list) -> tuple[Optional[int], Optional[int]]:
    """The stack depth to publish for a whole fan-out, as (increment, max).

    **The MASTER account's depth** (2026-09-23), matching the reference bot and
    everything else the channel says: the published track record is the
    master's alone, so a blended figure could not be reconciled against it.

    Falls back to the most common depth among the accounts that filled when the
    accounts endpoint does not carry `is_master` (an engine deployed ahead of
    the API), or when the master did not fill. They all trade the same signal
    against the same per-asset cap and normally agree; the mode is what keeps
    one account that connected late (still at #1 while everyone else is at #3)
    from deciding what the channel says. Ties break toward the deeper count,
    since that is the one the cap is about.
    """
    master = [r for r in results if r.get("is_master") and r.get("status") == "filled"
              and r.get("increment")]
    if master:
        results = master
    depths = [r["increment"] for r in results
              if r.get("status") == "filled" and r.get("increment")]
    if not depths:
        return None, None
    ranked = sorted(depths, key=lambda d: (depths.count(d), d), reverse=True)
    winner = ranked[0]
    caps = [r["max_increments"] for r in results
            if r.get("status") == "filled" and r.get("increment") == winner
            and r.get("max_increments")]
    return winner, (caps[0] if caps else None)


def _account_label(row: dict, name_venues: bool) -> str:
    """'Live One (MEXC)' when more than one venue is enabled, else the bare name —
    admin alerts name accounts, and two venues can hold the same account name."""
    name = row.get("account")
    if not name_venues:
        return name
    return f"{name} ({label(row.get('exchange', 'binance'))})"


def _notify_leverage_fallbacks(action: str, symbol: str, results: list) -> None:
    """One admin note per venue + coin + (asked -> used) per day when entries
    stepped down to a fallback leverage. Daily, because the step-down repeats
    on every signal until the coin's leverage is set — the same reason the
    "coin turned off" rejection is daily."""
    groups: dict[tuple[str, int, int], list[dict]] = {}
    for r in results:
        fb = r.get("leverage_fallback")
        if isinstance(fb, dict) and fb.get("asked") and fb.get("used"):
            groups.setdefault((r.get("exchange", "binance"), int(fb["asked"]), int(fb["used"])), []).append(r)
    for (ex, asked, used), rows in groups.items():
        if not daily_alerts.first_today([f"leverage_fallback|{ex}|{symbol}|{asked}|{used}"]):
            continue
        notify.notify_leverage_fallback(
            action, symbol, asked, used, rows[0]["leverage_fallback"].get("refused"), len(rows), label=label(ex),
        )


def _notify_job(
    action: str,
    symbol: str,
    price: Optional[float],
    results: list,
    *,
    filled: int,
    failed: int,
    skipped: int,
    exit_batch_id: Optional[str],
    is_retry: bool,
    retrying: dict[str, set[str]],
    fill_price: Optional[float] = None,
    venue_label: Optional[str] = None,
    name_venues: bool = False,
) -> None:
    """Notification fan-out for one finished job — the public channels
    (Telegram + the Discord mirror) and the admin chat. Never raises — a
    notification problem must not fail the trade job that already executed."""
    try:
        if exit_batch_id:
            # Releases the exit message once every closed account reports its PnL
            # (or discards it when nothing actually closed).
            notify.seal_exit_batch(exit_batch_id, expected=filled, label=venue_label)
        elif action in ENTRY_ACTIONS and not is_retry:
            increment, max_increments = _published_increment(results)
            notify.notify_entry(
                action, symbol,
                fill_price=fill_price if fill_price is not None else _mean_fill_price(results),
                price=price,
                filled=filled, increment=increment, max_increments=max_increments,
                label=venue_label,
            )
            # Accounts already at their cap: an add that placed nothing. Admin
            # only, and live runs only — a retry re-walks the same accounts and
            # would repeat the note every 60s.
            notify.notify_max_increments(
                action, symbol,
                [(_account_label(r, name_venues), r.get("increment"), r.get("max_increments"))
                 for r in results if r.get("reason") == "maxed sizing"],
                held_back=[
                    (_account_label(r, name_venues), r.get("increment"), r.get("max_increments"),
                     r.get("main_increment"))
                    for r in results if r.get("reason") == MAIN_ACCOUNT_FULL
                ],
            )
            _notify_leverage_fallbacks(action, symbol, results)
        if failed and not is_retry:
            # Two audiences, one fan-out: what the engine is about to re-place
            # itself, and what will stay broken until someone opens the exchange.
            # Sending both under one red headline is what made the real one
            # unreadable. Retry runs stay silent entirely — the queue reports
            # the ending, once, when there is one.
            failures = [r for r in results if r["status"] == "failed"]

            def _queued(r: dict) -> bool:
                return r.get("uni_id") in retrying.get(r.get("exchange", "binance"), set())

            notify.notify_account_failures(
                action, symbol,
                [(_account_label(r, name_venues), r.get("error") or "unknown",
                  r.get("exchange", "binance")) for r in failures if not _queued(r)],
            )
            # A close refused outright may leave a real position open: emailed
            # NOW, not in the hourly summary (stuck_exits; exits only).
            stuck_exits.report(action, symbol, [
                {"exchange": r.get("exchange", "binance"), "uni_id": r.get("uni_id"),
                 "name": r.get("account"), "error": r.get("error")}
                for r in failures if not _queued(r)
            ], why="rejected")
            notify.notify_account_failures(
                action, symbol,
                [(_account_label(r, name_venues), r.get("error") or "unknown",
                  r.get("exchange", "binance")) for r in failures if _queued(r)],
                retrying=True,
            )
    except Exception:  # noqa: BLE001
        log.exception("telegram notification failed for %s %s", action, symbol)


def _reject_summary(
    action: str, symbol: str, price, strategy, leverage, reason: str, exchange: str,
    *, feed: str = MAIN_FEED,
) -> dict:
    """One venue's rejected trade-logs row. Pure — the caller decides whether
    the rejection is worth an alert (only when NO venue ran the signal)."""
    return {
        "action": action,
        "ticker": symbol,
        "success": False,
        "price": price,
        "strategy": strategy,
        "leverage": leverage,
        "category": "rejected",
        "target_count": 0,
        "filled": 0,
        "failed": 0,
        "skipped": 0,
        "details": [{"reason": reason, "exchange": exchange}],
        "ts": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S"),
        "exchange": exchange,
        "feed": feed,
    }


def _finish_job(
    merged: dict, per_exchange: list, started: float, delivery: Optional[dict] = None, arrival: Optional[Any] = None,
) -> None:
    """One JSONL line for the whole signal; one trade-logs POST per venue.
    The webhook's timing, when there is one, rides on all of them, and so
    does the book price at arrival (only ever taken for one venue)."""
    _bump("jobs_done")
    timing = delivery or {}
    # How long after arrival the first and the last order left (each account's
    # own `order_ms` rides in `details`, so the Signal Log row carries it too).
    orders = _order_times(merged.get("details") or [])
    summary_local = (merged | timing | orders | arrival_quote.fields_now(arrival)
                     | {"elapsed_s": round(time.time() - started, 3)})
    _append_trade_log(summary_local)
    for summary in per_exchange:
        _post_trade_log(summary | timing, summary["exchange"], arrival)
    log.info(
        "job done: %s %s [%s] -> filled=%s failed=%s skipped=%s in %.2fs%s",
        merged["action"], merged["ticker"], ",".join(merged.get("exchanges") or []),
        merged["filled"], merged["failed"], merged["skipped"],
        time.time() - started,
        f" (first order after {orders['first_order_ms']:.0f} ms, last after {orders['last_order_ms']:.0f} ms)"
        if orders else "",
    )


# --- The routes: one public path per venue -----------------------------------

# TradingView names perpetual contracts with a `.P` suffix (`MEXC:BTCUSDT.P`,
# `BINANCE:BTCUSDT.P`), and `{{ticker}}` carries it. The engine's asset rows
# and the venues' own symbols never do.
_PERP_SUFFIX = ".P"


def _normalize_ticker(raw: Any) -> str:
    """``MEXC:btcusdt.p`` -> ``BTCUSDT``: drop the chart's venue prefix and
    perpetual suffix, upper-case what is left. Empty when nothing was sent."""
    ticker = str(raw or "").strip().upper()
    for prefix in _TICKER_PREFIXES:
        if ticker.startswith(prefix):
            ticker = ticker[len(prefix):]
            break
    if ticker.endswith(_PERP_SUFFIX):
        ticker = ticker[: -len(_PERP_SUFFIX)]
    return ticker


def is_valid_ticker(ticker: str) -> bool:
    """A normalised ticker the engine may hand to a venue's signed request."""
    return bool(_TICKER_RE.fullmatch(ticker or ""))


def _iso_ms(moment: datetime) -> str:
    """UTC, millisecond precision, `Z` — what the API's timing parser reads."""
    return moment.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"


def _parse_sent_at(raw: Any) -> Optional[datetime]:
    """The payload's `sent_at`: TradingView's `{{timenow}}` (ISO 8601 UTC,
    e.g. 2026-10-24T14:15:01Z), or epoch seconds / milliseconds from another
    provider. Anything unreadable is None — a timing field never refuses a
    signal, and an alert whose author forgot to swap in the placeholder sends
    the literal text."""
    if raw is None or isinstance(raw, bool):
        return None
    try:
        if isinstance(raw, (int, float)) or (isinstance(raw, str) and re.fullmatch(r"\d+(\.\d+)?", raw.strip())):
            value = float(raw)
            if not math.isfinite(value) or value <= 0:
                return None
            return datetime.fromtimestamp(value / 1000 if value > 1e11 else value, tz=timezone.utc)
        text = str(raw).strip()
        if not text:
            return None
        parsed = datetime.fromisoformat(text.replace("Z", "+00:00").replace("z", "+00:00"))
        return parsed.replace(tzinfo=timezone.utc) if parsed.tzinfo is None else parsed.astimezone(timezone.utc)
    except (ValueError, OverflowError, OSError):
        return None


def _delivery(raw_sent_at: Any, received_at: datetime, started: float) -> dict:
    """The webhook's timing for the Signal Log's delivery proof. TradingView
    gives up after ~3 s and marks the alert "timed out" even when the request
    still arrives (24 Oct 2026, 14:15 UTC: it fired at :01, reached us at :09,
    five accounts filled) — this is what lets the log say so."""
    sent_at = _parse_sent_at(raw_sent_at)
    return {
        "sent_at": _iso_ms(sent_at) if sent_at else None,
        "received_at": _iso_ms(received_at),
        "ack_ms": round((time.perf_counter() - started) * 1000, 2),
    }


# --- Duplicate signals (owner, 2026-12-13: "just don't trade duplicated signals")
#
# The same alert saved twice in TradingView — or one alert delivered twice —
# used to trade twice: both copies passed every gate, and the stack cap was
# the only limit (both copies could even read the same open size and pass it
# together). Now the first copy trades and any copy of it arriving within
# hooks.DUPLICATE_SIGNAL_SECONDS is ignored: answered 200 (it was received
# fine), written to the Signal Log as rejected `duplicate_signal`, and told to
# the admin chat once a day per venue + feed + coin.
#
# "The same" is everything that says WHICH trade the signal asks for: feed,
# venue (the path), action, coin, strategy, the target accounts, and
# `signal_id`. Price and leverage are left out — two copies of one alert can
# differ there (a stale copy with an old leverage) and are still one signal.
# `signal_id` is for a sender that means two identical payloads as two trades:
# the admin console's "increments" sends N copies 150 ms apart, each with its
# own id. TradingView alerts carry none, so their copies still match.
# The window runs from the copy that was TRADED: a third copy 20 s after a
# second one that was itself dropped is compared with the first.
# A close taken on a coin ends its entry's window (EXIT_LONG forgets the BUY,
# EXIT_SHORT the SELL), so BUY → EXIT_LONG → BUY inside the window still
# trades the second BUY: that is a new position, not a copy.
# The memory is saved in out/ (RECENT_SIGNALS_FILE) and read back at start,
# so a copy arriving just after a restart is still caught; that is why the
# times are wall-clock, not monotonic (which restarts from zero).

DUPLICATE_SIGNAL = "duplicate_signal"

RECENT_SIGNALS_FILE = OUT_DIR / "recent_signals.json"
_RECENT_SIGNALS: dict[tuple, float] = {}
_RECENT_LOCK = threading.Lock()
# The entry each exit closes, for the rule above.
_ENTRY_CLOSED_BY = {"EXIT_LONG": "BUY", "EXIT_SHORT": "SELL"}


def _signal_key(
    feed: str, exchange: str, action: str, ticker: str, strategy: Optional[str],
    target_uni_ids: Optional[set[str]], signal_id: Optional[str],
) -> tuple:
    return (
        feed, exchange, action, ticker,
        (strategy or "").strip().lower(),
        tuple(sorted(target_uni_ids)) if target_uni_ids else None,
        signal_id or None,
    )


def _seen_recently(key: tuple, now: Optional[float] = None) -> Optional[float]:
    """Seconds since the same signal was taken, when that is inside the
    window — the caller then ignores this one. None = not a duplicate, and
    this signal is remembered as the one taken. Read through hooks at call
    time, so a test can switch the window on and off."""
    window = hooks.DUPLICATE_SIGNAL_SECONDS
    if window <= 0:
        return None
    now = time.time() if now is None else now
    with _RECENT_LOCK:
        for old_key, taken_at in list(_RECENT_SIGNALS.items()):
            if now - taken_at > window:
                del _RECENT_SIGNALS[old_key]
        taken_at = _RECENT_SIGNALS.get(key)
        if taken_at is not None:
            return now - taken_at
        _RECENT_SIGNALS[key] = now
        closes = _ENTRY_CLOSED_BY.get(key[2])
        if closes is not None:
            feed, exchange, _, ticker = key[:4]
            for old_key in list(_RECENT_SIGNALS):
                if old_key[:4] == (feed, exchange, closes, ticker):
                    del _RECENT_SIGNALS[old_key]
        state_file.save_later(RECENT_SIGNALS_FILE, _recent_snapshot)
        return None


def _recent_snapshot() -> list:
    with _RECENT_LOCK:
        return [[list(k), t] for k, t in _RECENT_SIGNALS.items()]


def restore_recent_signals(now: Optional[float] = None) -> int:
    """At start: read back the signals taken in the last window, so a copy
    arriving just after a restart is still ignored. Returns how many."""
    window = hooks.DUPLICATE_SIGNAL_SECONDS
    now = time.time() if now is None else now
    restored = 0
    with _RECENT_LOCK:
        for item in state_file.load(RECENT_SIGNALS_FILE, []):
            try:
                key, taken_at = item
                key = list(key)
                if len(key) != 7:
                    continue
                key[5] = tuple(key[5]) if key[5] else None  # the targets, a tuple in memory
                taken_at = float(taken_at)
            except (TypeError, ValueError):
                continue
            if window > 0 and 0 <= now - taken_at <= window:
                _RECENT_SIGNALS[tuple(key)] = taken_at
                restored += 1
    return restored


def reset_recent_signals() -> None:
    """Tests only."""
    with _RECENT_LOCK:
        _RECENT_SIGNALS.clear()


def _report_duplicate(
    action: str, ticker: str, price: Optional[float], leverage: Optional[int], strategy: Optional[str],
    exchange: str, feed: str, delivery: dict, gap_s: float,
) -> None:
    """The ignored copy's Signal Log row (rejected, `duplicate_signal` — the
    API files it as normal, not a problem) and, once a day per venue + feed +
    coin, a note to the admin chat (private feeds: their own private chat).
    Runs on the dispatch pool, off the request; never raises."""
    try:
        summary = _reject_summary(action, ticker, price, strategy, leverage, DUPLICATE_SIGNAL, exchange, feed=feed)
        summary["details"][0]["seconds_since_first"] = round(gap_s, 2)
        merged = _merge_summaries(action, ticker, price, strategy, leverage, [summary], is_retry=False)
        _append_trade_log(merged | delivery)
        _post_trade_log(summary | delivery, exchange)
        log.warning("duplicate signal ignored: %s %s [%s, %s feed] %.2fs after the one traded",
                    action, ticker, exchange, feed, gap_s)
        if daily_alerts.first_today([f"{DUPLICATE_SIGNAL}|{exchange}|{feed}|{ticker}"]):
            notify.notify_duplicate_signal(action, ticker, gap_s, label=label(exchange), feed=feed)
    except Exception:  # noqa: BLE001 - reporting a copy must never fail anything
        log.exception("could not report the duplicate %s %s", action, ticker)


def rerun_after_restart(entry: dict) -> None:
    """Run one unfinished EXIT again after a restart (restart_safety.recover).

    A normal run in every way — failures still go to the retry queue and the
    red alert — except that it posts nothing public (announce=False): the
    first run may already have published the close before it was cut off.
    Accounts the first run closed read flat and are skipped.

    The re-run is journaled again under the signal's ORIGINAL time, so a
    second crash in the middle of it is still found at the next start — and,
    once older than the replay window, reported rather than run for ever."""
    if entry.get("action") not in ("EXIT_LONG", "EXIT_SHORT"):
        raise ValueError("only an exit is ever run again after a restart")
    targets = entry.get("target_uni_ids")
    fields = ("action", "ticker", "price", "leverage", "strategy", "exchanges", "feed", "target_uni_ids")
    journal_id = restart_safety.begin({k: entry.get(k) for k in fields}, accepted_at=entry.get("accepted_at"))
    try:
        _DISPATCH_EXECUTOR.submit(
            _process_trade_job, entry["action"], entry["ticker"], entry.get("price"), entry.get("leverage"),
            entry.get("strategy"), set(targets) if targets else None,
            announce=False, exchanges=entry.get("exchanges") or None, feed=entry.get("feed") or MAIN_FEED,
            journal_id=journal_id,
        )
    except RuntimeError:
        restart_safety.end(journal_id)
        raise


def _feed_secret(feed: str) -> str:
    """The token a request on this feed must carry. Read at call time so a
    test can monkeypatch hooks.TEST_WEBHOOK_SECRET; empty = feed is off."""
    if feed == TEST_FEED:
        return hooks.TEST_WEBHOOK_SECRET
    if feed == SUBMASTER_FEED:
        return hooks.SUBMASTER_WEBHOOK_SECRET
    return WEBHOOK_SECRET


def _handle_webhook(exchange: str, feed: str = MAIN_FEED):
    """The trade path for ONE venue on ONE feed. The path a TradingView alert
    posts to is what decides which exchange's accounts the signal trades — so
    each venue gets its own alert(s), nothing in the payload names it, and an
    alert can never fan out to a venue its author did not point it at.

    The path also decides the FEED (hooks.FEEDS): a test path trades tester
    accounts only and takes only the test secret, so neither feed's token can
    fire the other's trades."""
    # Before anything else: the arrival is what the delivery proof measures.
    received_at = datetime.now(timezone.utc)
    started = time.perf_counter()
    _bump("received")

    data = request.get_json(silent=True)
    if data is None:
        try:
            data = json.loads(request.get_data(as_text=True) or "{}")
        except (json.JSONDecodeError, TypeError):
            data = {}
    if not isinstance(data, dict):
        data = {}

    secret = str(data.get("secret") or request.args.get("secret") or request.form.get("secret") or "")
    expected = _feed_secret(feed)
    if not expected or not hmac_mod.compare_digest(secret, expected):
        _bump("rejected")
        return jsonify({"error": "Unauthorized"}), 403

    # After the secret gate, so an unauthenticated probe learns nothing about
    # which venues this box runs.
    if exchange not in enabled_exchanges():
        _bump("rejected")
        return jsonify({"error": f"{exchange} is not enabled on this engine (BINANCE_ABCD_EXCHANGES)"}), 400

    action = str(data.get("action") or "").upper().strip()
    ticker = _normalize_ticker(data.get("symbol") or data.get("ticker"))

    if action not in VALID_ACTIONS:
        _bump("rejected")
        return jsonify({"error": f"invalid action (expected one of {', '.join(VALID_ACTIONS)})"}), 400
    if not ticker:
        _bump("rejected")
        return jsonify({"error": "missing symbol/ticker"}), 400
    if not is_valid_ticker(ticker):
        _bump("rejected")
        return jsonify({"error": "invalid symbol"}), 400

    # A payload may still name the venue (the admin console does); it just has
    # to agree with the path it was posted to. A mismatch is a misconfigured
    # alert, and trading the wrong venue silently is the worst answer to that.
    named, exchanges_error = _normalize_exchanges(data.get("exchanges"))
    if exchanges_error:
        _bump("rejected")
        return jsonify({"error": exchanges_error}), 400
    if named and named != [exchange]:
        _bump("rejected")
        return jsonify({"error": f"this webhook trades {exchange} only (payload named {', '.join(named)})"}), 400

    price = _parse_price(data.get("price", data.get("close")))

    leverage = _parse_leverage(data.get("leverage"))
    strategy = (str(data.get("strategy")).strip() or None) if data.get("strategy") else None
    # The sub-master's trades carry their own name, never the alert's: QuantLab
    # sends the master's (hooks.SUBMASTER_STRATEGY). Each QuantLab strategy on
    # it has its own (hooks.submaster_strategy: ANN Strategy V3 since
    # 2026-12-11). Swapped before the job, so the pause check, the entry tag,
    # the close and the Signal Log agree.
    if feed == SUBMASTER_FEED:
        strategy = hooks.submaster_strategy(strategy)
    target_uni_ids = _normalize_target_uni_ids(data.get("target_uni_ids"))
    signal_id = str(data.get("signal_id") or "").strip()[:64] or None
    # Measured up to the hand-off: what is left (submit + the JSON reply) is
    # microseconds, and the job must not read a value written after it starts.
    delivery = _delivery(data.get("sent_at"), received_at, started)

    # A copy of a signal already taken is answered, logged and NOT traded.
    gap = _seen_recently(_signal_key(feed, exchange, action, ticker, strategy, target_uni_ids, signal_id))
    if gap is not None:
        _bump("duplicates")
        _DISPATCH_EXECUTOR.submit(
            _report_duplicate, action, ticker, price, leverage, strategy, exchange, feed, delivery, gap,
        )
        return jsonify({
            "accepted": False,
            "duplicate": True,
            "action": action,
            "ticker": ticker,
            "exchange": exchange,
            "feed": feed,
            "seconds_since_first": round(gap, 2),
            "message": "Same signal already taken moments ago — this copy was not traded.",
        }), 200

    # Binance's book price now, on threads of its own (arrival_quote): the
    # Execution quality page tells TradingView's delay from ours with it.
    arrival = arrival_quote.start(exchange, ticker, started)

    # On the restart journal until the job ends (restart_safety): a stop
    # waits for it, and a crash leaves it for the next start to deal with.
    journal_id = restart_safety.begin({
        "action": action, "ticker": ticker, "price": price, "leverage": leverage,
        "strategy": strategy, "exchanges": [exchange], "feed": feed,
        "target_uni_ids": sorted(target_uni_ids) if target_uni_ids else None,
    })
    try:
        _DISPATCH_EXECUTOR.submit(
            _process_trade_job, action, ticker, price, leverage, strategy, target_uni_ids,
            exchanges=[exchange], feed=feed, delivery=delivery, received_perf=started,
            journal_id=journal_id, arrival=arrival,
        )
    except RuntimeError:
        # The process is shutting down and the pool takes no more work.
        restart_safety.end(journal_id)
        _bump("rejected")
        return jsonify({"error": "engine is restarting — signal not taken"}), 503
    _bump("jobs_dispatched")

    response = {
        "accepted": True,
        "queued": True,
        "action": action,
        "ticker": ticker,
        "exchange": exchange,
        "exchanges": [exchange],
        "feed": feed,
    }
    if price is not None:
        response["price"] = price
    if strategy:
        response["strategy"] = strategy
    if leverage is not None:
        response["leverage"] = leverage
    return jsonify(response), 200


def _register_webhooks() -> None:
    """One Flask endpoint per venue per feed, at that pair's path. Every known
    path is registered even when the venue is off, so a disabled venue answers
    a clear 400 rather than nginx's 404 — the two look identical from
    TradingView. A test path is registered with the test feed off too; it
    answers 403 until BINANCE_ABCD_TEST_WEBHOOK_SECRET is set."""
    for feed, paths in FEED_PATHS.items():
        for venue, path in paths.items():
            webhook_bp.add_url_rule(
                path,
                endpoint=f"{venue}_abcd_webhook" if feed == MAIN_FEED else f"{venue}_{feed}_webhook",
                view_func=(lambda v, f: (lambda: _handle_webhook(v, f)))(venue, feed),
                methods=["POST"],
            )


def webhook_catalogue() -> list[dict]:
    """Every webhook this engine answers, for /health (and through it the
    admin Webhooks page): exchange, feed, path, and whether a signal posted
    there right now would trade (venue on AND the feed has a secret)."""
    live = set(enabled_exchanges())
    return [
        {
            "exchange": venue,
            "feed": feed,
            "path": path,
            "enabled": venue in live and bool(_feed_secret(feed)),
        }
        for feed, paths in FEED_PATHS.items()
        for venue, path in paths.items()
    ]


_register_webhooks()


def binance_abcd_webhook():
    """Kept for callers that import the original view by name."""
    return _handle_webhook("binance")
