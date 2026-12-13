"""Telegram notifications for the BINANCE_ABCD engine.

Fire-and-forget: every send goes to a tiny background pool over the shared
pooled HTTP session, so a slow/DOWN Telegram never adds latency to the trade
path. Fully disabled unless a bot token AND a chat id are configured.

Two destinations (both optional, second falls back to the first):

  ``TELEGRAM_CHAT_ID``        public channel — entries, exits + PnL percent
  ``TELEGRAM_ADMIN_CHAT_ID``  ops alerts — rejected signals, account failures,
                              accounts already at their increment cap

The public channel is deliberately minimal: ticker, side, the exchange that
executed it, the stack depth this entry reached (``Increment (2/3)``), price,
and — on a close — the realized PnL as a percentage. No leverage, no strategy
name, no USDT amounts, and **no account counts**: how many customers filled is
business information, and the channel is readable by anyone. Operational counts
live in the trade log and, where they need a human, the admin channel.

The layout is shared with the ``binance-flask`` bot (``src/notify.py``) so the
two read identically when they publish into one channel — change one and change
the other. What differs by design is the source of the percentage: that bot
bills a master account, this engine has none and aggregates across every filled
account, so the same ``PnL:`` line will not carry the same number.

Exits are announced ONCE per signal, not once per account. The realized PnL of
a close is only known after ``get_order_fill_summary`` reads userTrades, which
runs deferred per account — so a job opens an "exit batch" before the fan-out,
each account's bookkeeping reports into it, and the message is flushed when
every filled account has reported (or after ``TELEGRAM_PNL_WAIT_SECONDS``,
whichever comes first).

The PUBLIC messages are also mirrored to a Discord channel as coloured embeds
(``discord_notify.py``): ``_send_public`` is the one function that posts to
both, and only the three public builders call it. The admin builders go
through ``_send_admin`` → ``_send``, which knows nothing about Discord — so
an ops alert cannot reach the mirror by construction, not by a flag. The
mirror is independent of Telegram (a webhook URL alone turns it on) and it
receives the exact string the public chat gets, so it can publish nothing
the channel does not already.

Config lives in ``hooks.py`` under ``BINANCE_ABCD_TELEGRAM_*`` (and
``BINANCE_ABCD_DISCORD_*``) and is read through the ``hooks`` module (not
`from`-imported) so it stays monkeypatchable.
"""

from __future__ import annotations

import html
import json
import logging
import threading
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from typing import Any, Optional, Sequence

from binance_abcd import discord_notify, exchanges, hooks, key_status
from binance_abcd.http_client import get_session

log = logging.getLogger(__name__)

# Notifications are low volume and must never block a trade — two threads is plenty.
_executor = ThreadPoolExecutor(max_workers=2, thread_name_prefix="tg-notify")

# Exchange shown on every public signal header. Several bots publish into one
# channel, so the header has to name which exchange actually executed the trade.
# The default; a fan-out that filled on several venues passes its own label
# ("Binance + MEXC") through the `label` kwargs below.
BROKER_LABEL = "Binance"

# (emoji, label) per webhook action, worded as what the engine actually does.
_ACTION_LABEL = {
    "BUY": ("🟢", "Opening Long Positions"),
    "SELL": ("🔴", "Opening Short Positions"),
    "EXIT_LONG": ("🏁", "Closing Long Positions"),
    "EXIT_SHORT": ("🏁", "Closing Short Positions"),
}


# --- Formatting ---------------------------------------------------------------

def _esc(value: Any) -> str:
    return html.escape(str(value), quote=False)


def _fmt_price(price: Any) -> str:
    """Grouped thousands, 2 decimals — 109250.5 -> '109,250.50'. Sub-dollar
    tickers (DOGE at 0.14) keep 6 decimals so the price isn't rounded to '0.14'."""
    try:
        value = float(price)
    except (TypeError, ValueError):
        return _esc(price)
    return f"{value:,.6f}" if 0 < abs(value) < 1 else f"{value:,.2f}"


def _fmt_pct(value: Any, dp: int = 3) -> str:
    """Signed percent, 3 decimals (a close's PnL line) or 2 (a recap: the day
    figures every screen shows, 2026-12-01). Normalizes -0.0 so a tiny loss
    never prints '-0.000%'. Empty string when not numeric (caller omits the line)."""
    try:
        pct = round(float(value), dp)
    except (TypeError, ValueError):
        return ""
    if pct == 0:
        pct = 0.0
    return f"{pct:+.{dp}f}%"


def _increment_line(increment: Any, max_increments: Any, label: str = "Increment") -> str:
    """Stack depth for the public channel: 'Increment (2/3)' when the cap is
    known, 'Increment (#2)' when the asset has no cap configured. Empty string
    when the depth could not be derived — the caller omits the line entirely
    rather than publishing a guess."""
    try:
        count = int(increment)
    except (TypeError, ValueError):
        return ""
    if count < 1:
        return ""
    try:
        limit = int(max_increments)
    except (TypeError, ValueError):
        limit = 0
    return f"{label} ({count}/{limit})" if limit > 0 else f"{label} (#{count})"


def _header(action: str, ticker: str, default_emoji: str = "📈", label: Optional[str] = None) -> str:
    """The one headline every public signal opens with: what was done, to which
    ticker, on which exchange(s)."""
    emoji, action_label = _ACTION_LABEL.get(action.upper(), (default_emoji, action))
    return f"{emoji} <b>{action_label} — {_esc(ticker)} · {_esc(label or BROKER_LABEL)}</b>"


def _modal(values: list) -> Any:
    """Most common value, ties broken toward the larger. Used to pick the one
    depth a whole fan-out publishes — accounts normally agree, and the mode
    stops a single out-of-step account from deciding what the channel says."""
    present = [v for v in values if v]
    if not present:
        return None
    return sorted(present, key=lambda v: (present.count(v), v), reverse=True)[0]


def _increment_bar(count: int, limit: int) -> str:
    """🟢 per filled increment, ⚪ per remaining slot. Admin channel only —
    the public channel gets the plain '2/3' with no bar."""
    if limit <= 0:
        return ""
    return "🟢" * min(count, limit) + "⚪" * max(limit - count, 0)


# --- Transport ----------------------------------------------------------------

def _enabled() -> bool:
    return bool(hooks.TELEGRAM_ENABLED and hooks.TELEGRAM_BOT_TOKEN and hooks.TELEGRAM_CHAT_ID)


def telegram_enabled() -> bool:
    """Is there a Telegram bot + chat to send to at all? For callers outside
    this module that need to say "sent" vs "rendered only" honestly."""
    return _enabled()


def _admin_chat() -> str:
    return hooks.TELEGRAM_ADMIN_CHAT_ID or hooks.TELEGRAM_CHAT_ID


def _redact(message: str) -> str:
    """Scrub the bot token out of anything logged — a requests ConnectionError
    quotes the request path, and the token is IN the Telegram path."""
    token = str(hooks.TELEGRAM_BOT_TOKEN or "")
    return message.replace(token, "***") if token else message


def _send_sync(text: str, chat_id: str) -> None:
    url = f"https://api.telegram.org/bot{hooks.TELEGRAM_BOT_TOKEN}/sendMessage"
    payload = {
        "chat_id": chat_id,
        "text": text,
        "parse_mode": "HTML",
        "disable_web_page_preview": True,
    }
    try:
        response = get_session().post(url, json=payload, timeout=10)
        if not response.ok:
            log.warning("telegram send failed: %s %.200s", response.status_code, _redact(response.text))
    except Exception as exc:  # noqa: BLE001 - a notification must never raise
        log.warning("telegram send exception: %s", _redact(str(exc)))


def _send(text: str, chat_id: Optional[str] = None) -> None:
    """Queue a Telegram message (no-op when Telegram is off)."""
    if not _enabled():
        return
    target = chat_id or hooks.TELEGRAM_CHAT_ID
    try:
        _executor.submit(_send_sync, text, target)
    except RuntimeError:
        _send_sync(text, target)  # pool shut down (process exiting) — best effort


def _send_admin(text: str) -> None:
    _send(text, _admin_chat())


def _send_public(text: str, *, color: int) -> None:
    """The public channel: the Telegram chat AND the Discord mirror. This is the
    only path to Discord, and only the public builders call it — admin text
    never comes through here. `color` is keyword-only with no default so a new
    public message has to decide what its side bar says."""
    _send(text)
    discord_notify.post(text, color=color)


def _public_enabled() -> bool:
    """Is there anywhere at all to publish a public message?"""
    return _enabled() or discord_notify.enabled()


# --- Public: lifecycle --------------------------------------------------------

def _count_line(emoji: str, noun: str, count: Any, suffix: str) -> Optional[str]:
    """'👤 3 accounts tradeable (Binance 2 · MEXC 1)' — a plain int reads as
    before; a {label: count} dict adds the per-venue split."""
    if count is None:
        return None
    if isinstance(count, dict):
        total = sum(count.values())
        split = " · ".join(f"{_esc(name)} {n}" for name, n in count.items())
        tail = f" ({split})" if len(count) > 1 else ""
    else:
        total = int(count)
        tail = ""
    return f"{emoji} {total} {noun}{'' if total == 1 else 's'} {suffix}{tail}"


def notify_startup(account_count: Any = None, asset_count: Any = None) -> None:
    """The engine came up — a deploy, a manual restart, or a crash systemd
    recovered (the unit is ``Restart=always``, so this fires on every one).

    Goes to the ADMIN chat, not the public channel, for two reasons: it is an
    ops event nobody following the trades needs, and the counts it carries are
    account data, which by this module's own rule never goes somewhere the
    whole internet can read. Counts may be ints or {venue label: int}.
    """
    lines = ["♻️ <b>BINANCE_ABCD engine restarted</b>", "✅ Online and ready"]
    for line in (
        _count_line("👤", "account", account_count, "tradeable"),
        _count_line("🎯", "asset", asset_count, "enabled"),
    ):
        if line:
            lines.append(line)
    _send_admin("\n".join(lines))


# --- Public: entries ----------------------------------------------------------

def notify_entry(
    action: str,
    ticker: str,
    *,
    fill_price: Any = None,
    price: Any = None,
    filled: int = 0,
    increment: Any = None,
    max_increments: Any = None,
    label: Optional[str] = None,
) -> None:
    """One public message per BUY/SELL signal. Suppressed when nothing filled —
    an all-skipped fan-out (maxed sizing, size too small) is not news.

    Three lines at most: what was traded, how deep the stack now is, and the
    executed price. Leverage, strategy and ACCOUNT COUNTS are deliberately NOT
    published — how many customers filled is business information, and the
    channel is public. Operational counts live in the trade log and the admin
    channel instead. `label` names the venue(s) that filled."""
    if filled <= 0:
        return
    lines = [_header(action, ticker, label=label)]

    depth = _increment_line(increment, max_increments)
    if depth:
        lines.append(depth)

    shown = fill_price if fill_price is not None else price
    if shown:  # never render a 0/None price to the channel
        lines.append(f"Entry Price: {_fmt_price(shown)}")
    color = discord_notify.RED if action.upper() == "SELL" else discord_notify.GREEN
    _send_public("\n".join(lines), color=color)


# --- Public: exits + realized PnL ---------------------------------------------

class _ExitBatch:
    """One EXIT signal's pending Telegram message, collecting per-account PnL."""

    __slots__ = ("action", "ticker", "price", "reports", "sealed", "expected", "timer", "label")

    def __init__(self, action: str, ticker: str, price: Any, label: Optional[str] = None) -> None:
        self.action = action
        self.ticker = ticker
        self.price = price
        self.reports: list[dict] = []
        self.sealed = False
        self.expected = 0
        self.timer: Optional[threading.Timer] = None
        # Venue label for the header; the fan-out sets it at seal time, once it
        # knows which venues actually closed something.
        self.label = label


_batches: dict[str, _ExitBatch] = {}
_batch_lock = threading.Lock()


def open_exit_batch(action: str, ticker: str, *, price: Any = None, label: Optional[str] = None) -> Optional[str]:
    """Start collecting an exit's per-account PnL. Call BEFORE the fan-out so no
    report can arrive before the batch exists. None when no public destination
    is configured — Telegram or Discord alone is enough to open one."""
    if not _public_enabled():
        return None
    batch_id = uuid.uuid4().hex
    batch = _ExitBatch(action, ticker, price, label)
    with _batch_lock:
        _batches[batch_id] = batch
    timer = threading.Timer(hooks.TELEGRAM_PNL_WAIT_SECONDS, _flush_exit_batch, args=(batch_id,))
    timer.daemon = True
    batch.timer = timer
    timer.start()
    return batch_id


def report_exit_fill(
    batch_id: Optional[str],
    *,
    realized_pnl: Any = None,
    exit_price: Any = None,
    quantity: Any = None,
    balance: Any = None,
    increments: Any = None,
    max_increments: Any = None,
    exchange: Any = None,
    is_master: Any = None,
) -> None:
    """One closed account reporting in. Flushes as soon as the batch is sealed
    and every expected account has reported.

    `increments` is how many of THIS account's entry-sized units the closed
    position was worth — the exit-side mirror of the entry's stack depth.

    `realized_pnl` is what the VENUE reported, i.e. GROSS. The commission is
    estimated here (`exchange` picks the taker rate) and carried beside it, so
    the published percentage is after fees — the basis every screen and the
    daily recap use. The figure posted to `past-positions/sync` is untouched:
    the API owns netting on ingest, and sending an already-netted P&L would
    net it twice.
    """
    if not batch_id:
        return
    with _batch_lock:
        batch = _batches.get(batch_id)
        if batch is None:  # already flushed (timed out) — drop the late report
            return
        batch.reports.append({
            "pnl": realized_pnl,
            "fee": hooks.estimate_round_trip_fee(quantity, exit_price, exchange),
            "exit_price": exit_price,
            "quantity": quantity,
            "balance": balance,
            "increments": increments,
            "max_increments": max_increments,
            "exchange": str(exchange).lower() if exchange else None,
            # Omitted, never False, when the caller does not know — an absent
            # key is how `_master_reports` tells "not the master" apart from
            # "this API cannot say". bool() would collapse the two.
            **({"is_master": bool(is_master)} if is_master is not None else {}),
        })
        ready = batch.sealed and len(batch.reports) >= batch.expected
    if ready:
        _flush_exit_batch(batch_id)


def seal_exit_batch(batch_id: Optional[str], *, expected: int, label: Optional[str] = None) -> None:
    """Declare how many accounts will report. Discards the batch (no message)
    when nothing actually closed; flushes immediately if all reports are in.
    `label` (the venues that closed) overrides whatever the batch was opened
    with — it is only known once the fan-out has run."""
    if not batch_id:
        return
    with _batch_lock:
        batch = _batches.get(batch_id)
        if batch is None:
            return
        batch.sealed = True
        batch.expected = expected
        if label:
            batch.label = label
        if expected <= 0:
            _batches.pop(batch_id, None)
            if batch.timer:
                batch.timer.cancel()
            return
        ready = len(batch.reports) >= expected
    if ready:
        _flush_exit_batch(batch_id)


def discard_exit_batch(batch_id: Optional[str]) -> None:
    """Drop a batch without sending (signal rejected before the fan-out)."""
    if not batch_id:
        return
    with _batch_lock:
        batch = _batches.pop(batch_id, None)
    if batch and batch.timer:
        batch.timer.cancel()


def _weighted(reports: list[dict], key: str) -> Optional[float]:
    """Quantity-weighted mean of `key` across reports that have both values,
    falling back to a plain mean when no quantities are known."""
    values = [(r[key], r.get("quantity")) for r in reports if r.get(key) is not None]
    if not values:
        return None
    total_qty = 0.0
    weighted = 0.0
    plain: list[float] = []
    for raw_value, raw_qty in values:
        try:
            value = float(raw_value)
        except (TypeError, ValueError):
            continue
        plain.append(value)
        try:
            qty = float(raw_qty)
        except (TypeError, ValueError):
            qty = 0.0
        if qty > 0:
            weighted += value * qty
            total_qty += qty
    if total_qty > 0:
        return weighted / total_qty
    return sum(plain) / len(plain) if plain else None


def _master_reports(reports: list[dict]) -> Optional[list[dict]]:
    """The MASTER account's reports, or None when the caller should fall back
    to every account.

    The public track record is the master's alone (`PublicStatsController`
    scopes to `user_credentials.type = 'master'`), so anything the channel
    publishes per signal has to be the master's too, or the daily recap can
    never add up to the closes it was built from. Blending every filled
    account was worth ~0.05pp on 22 Sep and grows with each customer whose
    sizing sits differently against their balance.

    Three cases, deliberately distinguished:
      * the master reported  -> its reports;
      * the flag is present and no report carries it (the master did not fill:
        key blocked, disabled, joined later) -> `[]`, i.e. publish nothing
        rather than a customer blend;
      * no report carries the flag at all -> None, meaning the API predates
        `is_master` and the caller keeps the old pooled behaviour. Without
        this an engine deployed ahead of the API would silently drop the
        figure from every message in the channel.
    """
    if not any("is_master" in report for report in reports):
        return None
    return [report for report in reports if report.get("is_master")]


def _pnl_percent(reports: list[dict]) -> Optional[float]:
    """Realized PnL AFTER exchange commission, as a percent of the balance it
    was sized against — the MASTER account's, see :func:`_master_reports`.

    The denominator is `balance` AS REPORTED: since 2026-12-01 the balance the
    closed entries were SIZED on (the entry tag's `entry_balance`), the base
    the API measures the same trade on, so this line is the site's figure for
    the trade. A position opened before entry balances were tagged reports
    the wallet from the fan-out's account list instead — loaded before the
    order, so already the balance BEFORE this close landed. Until 2026-09-28 it was
    `balance - net`, which took the close out of a balance that never held it:
    the denominator came out short by the P&L, overstating every win and
    understating every loss (27 Sep: +2.224% published against the recap's
    +2.189%; +2.175% on the true pre-close wallet). Returns None when nothing reported a PnL (or there is no balance to divide
    by): the channel publishes percentages only, never USDT amounts.

    **After fees since 2026-09-23.** The venue reports gross; every screen we
    own and the daily recap are after fees, so publishing gross here made the
    channel the one surface claiming a bigger profit than the customer
    received, and made the daily recap unable to add up to the closes it was
    built from. An UNKNOWN fee (no exit price yet — see
    `hooks.estimate_round_trip_fee`) leaves that account's figure gross rather
    than treating the trade as free.
    """
    scoped = _master_reports(reports)
    if scoped is not None:
        reports = scoped

    total = 0.0
    saw_pnl = False
    denom = 0.0
    for report in reports:
        try:
            pnl = float(report["pnl"])
        except (TypeError, ValueError, KeyError):
            continue
        try:
            pnl -= float(report["fee"])
        except (TypeError, ValueError, KeyError):
            pass
        total += pnl
        saw_pnl = True
        try:
            balance = float(report["balance"])
        except (TypeError, ValueError, KeyError):
            continue
        if balance > 0:
            denom += balance
    if not saw_pnl or denom <= 0:
        return None
    return total / denom * 100


def _flush_exit_batch(batch_id: str) -> None:
    """Render and send the batch's single message. Idempotent — the first caller
    (last report, or the watchdog timer) pops the batch and everyone else no-ops."""
    with _batch_lock:
        batch = _batches.pop(batch_id, None)
    if batch is None:
        return
    if batch.timer:
        batch.timer.cancel()

    lines = [_header(batch.action, batch.ticker, default_emoji="🏁", label=batch.label)]

    # How deep the stack was that just closed — the mirror of the entry line,
    # and the MASTER's depth where it is known (same rule as the percentage:
    # the channel reports one account, not a blend). The modal across accounts
    # stays the fallback for an API that does not send `is_master`.
    depth_reports = _master_reports(batch.reports)
    if depth_reports is None:
        depth_reports = batch.reports
    depth = _increment_line(
        _modal([r.get("increments") for r in depth_reports]),
        _modal([r.get("max_increments") for r in depth_reports]),
        label="Increments Closed",
    )
    if depth:
        lines.append(depth)

    exit_price = _weighted(batch.reports, "exit_price")
    shown = exit_price if exit_price is not None else batch.price
    if shown:
        lines.append(f"Exit Price: {_fmt_price(shown)}")

    pct = _pnl_percent(batch.reports)
    if pct is not None:
        lines.append(f"PnL: {_fmt_pct(pct)}")

    # The side bar is the sign of the PnL line, judged on the same rounding
    # `_fmt_pct` prints — a -0.0001 that reads "+0.000%" is not a red card.
    if pct is None:
        color = discord_notify.GREY
    else:
        color = discord_notify.GREEN if round(pct, 3) >= 0 else discord_notify.RED
    _send_public("\n".join(lines), color=color)


# --- Public: scheduled performance reports ------------------------------------

_REPORT_META = {
    "daily": ("📅", "Daily Report"),
    "weekly": ("🗓", "Weekly Report"),
    "monthly": ("🏆", "Monthly Report"),
}

_MONTHS = ("Jan", "Feb", "Mar", "Apr", "May", "Jun",
           "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")

# Podium for the daily asset ranking, in rank order.
_MEDALS = ("🥇", "🥈", "🥉")


def _parse_iso_day(value: Any) -> Optional[tuple]:
    """('2026-09-06') -> (2026, 9, 6); None for anything else."""
    try:
        year, month, day = (int(part) for part in str(value).split("-"))
    except (TypeError, ValueError):
        return None
    if not (1 <= month <= 12 and 1 <= day <= 31):
        return None
    return year, month, day


def _fmt_day_range(start: Any, end: Any) -> str:
    """'6 Sep 2026' for one day, '1 - 29 Sep 2026' inside a month, '31 Aug -
    6 Sep 2026' across one. Falls back to the raw strings if either is unparseable
    — a report with an odd-looking heading still beats no report."""
    first, last = _parse_iso_day(start), _parse_iso_day(end)
    if not first or not last:
        return f"{_esc(start)} - {_esc(end)}"
    fy, fm, fd = first
    ly, lm, ld = last
    if first == last:
        return f"{fd} {_MONTHS[fm - 1]} {fy}"
    if (fy, fm) == (ly, lm):
        return f"{fd} - {ld} {_MONTHS[lm - 1]} {ly}"
    head = f"{fd} {_MONTHS[fm - 1]}" + (f" {fy}" if fy != ly else "")
    return f"{head} - {ld} {_MONTHS[lm - 1]} {ly}"


def _asset_ranking(assets: list) -> list[str]:
    """The day's assets, best first, one line each — EVERY symbol traded, not
    just the podium; a ranking that hides the losers is not a ranking.

    Medals go to the top three BY RANK, profit or not: the podium says who did
    best that day, and the signed percent beside it says whether best was good.
    (Awarding them only in profit was tried on 2026-09-14 and read as a missing
    medal, not as a statement.)
    """
    ranked: list[tuple[str, float, int]] = []
    for asset in assets:
        if not isinstance(asset, dict):
            continue
        try:
            share = float(asset.get("pct"))
        except (TypeError, ValueError):
            continue
        try:
            trades = int(asset.get("trades") or 0)
        except (TypeError, ValueError):
            trades = 0
        ranked.append((str(asset.get("symbol") or "?"), share, trades))

    lines = []
    for rank, (symbol, share, trades) in enumerate(ranked, start=1):
        badge = _MEDALS[rank - 1] if rank <= len(_MEDALS) else f"{rank}."
        count = f" · {trades} trade{'s' if trades != 1 else ''}" if trades else ""
        lines.append(f"{badge} {_esc(symbol)} {_fmt_pct(share, 2)}{count}")
    return lines


def notify_report(kind: str, summary: dict, exchange: Optional[str] = None) -> None:
    """A scheduled daily/weekly/monthly recap for the PUBLIC channel — one per
    exchange, `exchange` being the venue label the entries and exits already
    carry ("Binance", "MEXC"), so the recap reads the same way they do.

    Same privacy rule as every other public message, and here it is structural
    rather than remembered: `summary` is built by ``reports.py`` out of
    ``/api/public/track-record``, which is world-readable already — so there is
    no balance, no USD amount, no account count and no name available to print
    even by mistake. What ships is a percentage return, counts of TRADES and
    trading days, and — on the daily only — the day's assets ranked by their
    share of that return. Tickers are already public on every entry and exit.

    Since 2026-12-01 a recap's Return is the days ADDED, on UTC days — the
    figure the site's calendar and Monthly earnings show — printed to 2 dp like
    them. The ranking stays on the daily (the owner's layout).

    A window with no priced day says so ("No trades closed") rather than
    publishing "+0.000%": a quiet week and a flat week are different claims, and
    staying silent instead would make the bot look broken.
    """
    _send_public(render_report(kind, summary, exchange), color=discord_notify.BLUE)


def is_daily_win(summary: dict) -> bool:
    """Does this daily recap go to the wins channel? Positive on the SAME
    rounding the recap prints, so a +0.004% day that reads "+0.00%" is not
    celebrated. A day with no priced trade is never a win."""
    pct = summary.get("return_pct")
    return summary.get("trading_days", 0) > 0 and pct is not None and round(float(pct), 2) > 0


def notify_daily_win(summary: dict, png: Optional[bytes], exchange: Optional[str] = None) -> None:
    """A positive daily recap to the Discord WINS channel, as an image card
    (``win_card.py``) under a short embed. Same public ``summary`` as the recap
    itself, so the same privacy rule holds by construction. No Telegram twin:
    the public channel already carries the full recap."""
    venue = f" · {_esc(exchange)}" if exchange else ""
    day = _fmt_day_range(summary.get("start"), summary.get("end"))
    text = (
        f"🏆 <b>Winning day — {day}{venue}</b>\n"
        f"Return: <b>{_fmt_pct(summary.get('return_pct'), 2)}</b>"
    )
    discord_notify.post_win(text, png)


def preview_report(kind: str, summary: dict, exchange: Optional[str] = None) -> str:
    """The recap exactly as :func:`notify_report` would post it, sent to the
    ADMIN chat with a test banner instead of to the public channel — for
    checking wording and figures without the subscribers seeing a duplicate
    of the real one. Same renderer, so what the admin sees is what will go
    out. Returns the rendered text (the banner excluded)."""
    text = render_report(kind, summary, exchange)
    _send_admin(
        f"🧪 <b>TEST — preview of the {_esc(kind)} recap</b>\n"
        f"(what the public channel would receive if it fired now; not posted there)\n\n{text}"
    )
    return text


def render_report(kind: str, summary: dict, exchange: Optional[str] = None) -> str:
    """Render a recap; :func:`notify_report` and :func:`preview_report` share
    this so a preview can never differ from the message that goes out."""
    emoji, label = _REPORT_META.get(kind, ("📊", "Performance Report"))
    venue = f" · {_esc(exchange)}" if exchange else ""
    lines = [
        f"{emoji} <b>{label} — {_fmt_day_range(summary.get('start'), summary.get('end'))}{venue}</b>",
        "",
    ]

    if summary.get("trading_days"):
        lines.append(f"Return: <b>{_fmt_pct(summary.get('return_pct'), 2)}</b>")
        if kind != "daily":
            days = summary.get("trading_days", 0)
            lines.append(
                f"Trading days: {days} "
                f"({summary.get('winning_days', 0)} up / {summary.get('losing_days', 0)} down)"
            )
        trades = summary.get("trades", 0)
        lines.append(f"Trades closed: {trades}")
        best, worst = summary.get("best_pct"), summary.get("worst_pct")
        # Only once there are two days to compare — on a single trading day the
        # best and the worst are both just the return already printed above.
        if kind != "daily" and best is not None and summary.get("trading_days", 0) > 1:
            lines.append(f"Best day: {_fmt_pct(best, 2)} · Worst day: {_fmt_pct(worst, 2)}")
        if kind == "daily":
            ranking = _asset_ranking(summary.get("assets") or [])
            if ranking:
                lines += ["", "<b>Assets traded</b>", *ranking]
    else:
        lines.append("No trades closed.")

    return "\n".join(lines)


# --- Admin: operational alerts ------------------------------------------------

_ASSETS_PAGE = "Admin → Trading Assets"

# The words Trading Assets uses for each signal feed ("Who trades it").
_FEED_WORDS = {"main": "the master & customers", "submaster": "the sub-master", "test": "testers"}


def _feeds_text(feeds) -> str:
    words = [_esc(_FEED_WORDS.get(f, str(f))) for f in feeds]
    if not words:
        return "no one"
    return words[0] + " only" if len(words) == 1 else ", ".join(words[:-1]) + " and " + words[-1] + " only"


def reject_hint(
    reason: str, ticker: str, venue: str, detail: Optional[dict] = None, *, action: str = "",
) -> Optional[str]:
    """One plain sentence for a venue's rejection: what is wrong, where to fix
    it. None for a reason with nothing useful to add.

    Built 2026-11-09: `asset_not_configured` read the same for a coin an admin
    switched off and a coin never added, so an admin who had paused LTC was
    sent looking for a missing setup. The code stays on the message's Reason
    line; this is the line a person acts on.
    """
    t, v = _esc(ticker), _esc(venue)
    detail = detail or {}
    if reason == "strategy_paused":
        name = _esc(detail.get("strategy") or "this strategy")
        return (f"⏸️ The strategy <b>{name}</b> is <b>paused</b> on Admin → Strategies, so this entry was not "
                f"traded on {v}. Open positions still close. Turn the strategy back on there to trade it.")
    if reason == "asset_disabled":
        if detail.get("killed"):
            why = f" ({_esc(detail['killed_reason'])})" if detail.get("killed_reason") else ""
            return (f"🛑 {t} was switched off by the <b>kill switch</b> on {v}{why}. "
                    f"Turn it back on in {_ASSETS_PAGE} when you are ready.")
        return f"🔴 {t} is <b>turned off</b> on {v}. Turn it back on in {_ASSETS_PAGE} to trade it."
    if reason == "asset_feed_off":
        who = _feeds_text(detail.get("feeds") or ())
        return (f"🔒 {t} on {v} is set to trade for <b>{who}</b>, so this signal was not traded. "
                f"Open positions still close. Change \"Who trades it\" in {_ASSETS_PAGE} to allow it.")
    if reason == "asset_not_added":
        return f"➕ {t} is <b>not added</b> on {v} yet. Add it in {_ASSETS_PAGE} (with a base size) to trade it."
    if reason == "asset_not_configured":
        return f"❓ {t} is not set up on {v} — it is either turned off or not added yet. Check {_ASSETS_PAGE}."
    if reason == "assets_unavailable":
        return (f"📡 The coin list for {v} could not be loaded from the API, so the entry could not be "
                f"checked. Check that the API is up (Admin → Bot Engine).")
    if reason == "asset_misconfigured_base_size":
        return f"⚙️ {t} on {v} has <b>no base size</b>. Set one in {_ASSETS_PAGE}."
    if reason.startswith("side_") and "_blocks_" in reason:
        allowed = reason[len("side_"):].split("_blocks_", 1)[0]
        what = f"this {_esc(action)}" if action else "this direction"
        return (f"↔️ {t} on {v} is set to <b>{_esc(allowed)} only</b>, so {what} is not traded. "
                f"Change its side in {_ASSETS_PAGE} to allow it.")
    if reason == "no_accounts":
        return f"👤 No account on {v} is set up to receive this signal."
    return None


def _rejected_text(
    action: str, ticker: str, reason: str, label: Optional[str], hints: Sequence[str], daily: bool = False,
) -> str:
    venue = f" · {_esc(label)}" if label else ""
    lines = [f"⚠️ <b>Signal rejected</b> — {_esc(action)} {_esc(ticker)}{venue}", *hints]
    lines.append(f"Reason: <code>{_esc(reason)}</code> — no order placed.")
    if daily:
        # The webhook holds the rest of today's copies back (daily_alerts);
        # say so, or the silence after this message reads as signals stopping.
        lines.append(f"🔕 Shown once a day: more {_esc(ticker)} signals today are refused without "
                     f"another message (the Signal Log still lists each one).")
    return "\n".join(lines)


def notify_rejected(
    action: str, ticker: str, reason: str, label: Optional[str] = None, hints: Sequence[str] = (),
    daily: bool = False,
) -> None:
    """A signal never reached the fan-out on ANY venue (coin turned off or not
    added, side gate, no accounts). `label` names the venue(s) it was rejected
    on; `hints` are reject_hint()'s sentences, already escaped HTML; `daily`
    marks the once-a-day "coin turned off" message."""
    _send_admin(_rejected_text(action, ticker, reason, label, hints, daily))


def notify_account_failures(
    action: str, ticker: str, failures: list[tuple], *, retrying: bool = False
) -> None:
    """One consolidated alert listing every account the exchange rejected.
    `failures` = list of (account_name, error) or (account_name, error, exchange);
    the venue, when given, is what picks the right remedy to print.

    `retrying=True` when the retry queue has already taken these accounts: the
    close is UNCONFIRMED, not abandoned, and the engine re-places it on its own.
    The red MANUAL ACTION wording is reserved for a failure nobody is going to
    fix — a non-transient rejection here, or `notify_retry_abandoned` once the
    attempts run out. An alert that cries wolf on every exchange timeout is an
    alert that stops being read, which costs exactly the real one.
    """
    if not failures:
        return
    is_exit = action.upper().startswith("EXIT")
    if retrying:
        head = "⏳ <b>EXIT UNCONFIRMED — RETRYING</b>" if is_exit else "⏳ <b>ENTRY DELAYED — RETRYING</b>"
        sub = ("the exchange did not confirm the close on:" if is_exit
               else "the order has not been placed yet on:")
    elif is_exit:
        head = "🔴 <b>EXIT FAILED — MANUAL ACTION REQUIRED</b>"
        sub = "positions may still be OPEN — check/close manually on:"
    else:
        # Not "order not placed": an entry the exchange never answered is
        # looked up first (trading_handler.confirm_entry), and a look-up that
        # failed cannot say. Each line carries its own verdict.
        head = "⚠️ <b>ENTRY FAILED</b>"
        sub = "out of sync with the rest — what happened is on each line:"
    lines = [head, f"{_esc(ticker)} ({_esc(action)}) — {sub}"]
    for failure in failures[:20]:
        error = failure[1] if len(failure) > 1 else "unknown"
        lines.append(f"  • {_esc(failure[0])} — {_esc(error)}")
    if len(failures) > 20:
        lines.append(f"  … +{len(failures) - 20} more")
    lines.append(f"({len(failures)} account(s) affected)")
    if retrying:
        lines.append(
            f"Retrying every {int(hooks.RETRY_INTERVAL_SECONDS)}s, up to "
            f"{hooks.RETRY_MAX_ATTEMPTS} attempts — a red alert follows only if they all fail."
        )
    lines += _credential_fixes(failures)
    lines += _leverage_fix(ticker, failures)
    _send_admin("\n".join(lines))


def _leverage_fix(ticker: str, failures: list[tuple]) -> list[str]:
    """One line when the exchange refused the LEVERAGE before the order failed
    (webhook marks the error "…x leverage refused (…)"). The venue's -2027 on
    its own reads as "the position is too big" and sends people to shrink a
    size that was never the problem — the SANTOS signals of 9 Nov 2026 failed
    at $98 because Binance no longer allowed 25x on the coin."""
    if not any("leverage refused" in str(f[1] if len(f) > 1 else "") for f in failures):
        return []
    return [
        "",
        f"⚙️ <b>The exchange refused the leverage.</b> Set a lower leverage for "
        f"{_esc(ticker)} in Admin → Trading Assets → Edit — the coin's own leverage "
        f"replaces the alert's on the next signal.",
    ]


def _credential_fixes(failures: list[tuple]) -> list[str]:
    """The "what do we tell them" block, for failures the exchange refused on
    the CREDENTIALS rather than on the order.

    The venue's own sentence is not a fix: Binance's "Invalid API-key, IP, or
    permissions for action" names three possible faults and no remedy, and
    whoever reads this alert has to answer a customer with something they can
    act on. So the alert carries the action, once per distinct fault.

    Tuples may carry the venue as a third item; without one the fix is read
    against Binance, whose wording is the one that needs translating.
    """
    remedies: list[str] = []
    for failure in failures:
        error = failure[1] if len(failure) > 1 else ""
        venue = str(failure[2]) if len(failure) > 2 and failure[2] else "binance"
        fix = key_status.fix_for(str(error), venue)
        if not fix:
            continue
        line = f"  • {_esc(exchanges.label(venue))}: {_esc(fix)}"
        if line not in remedies:
            remedies.append(line)
    if not remedies:
        return []
    return [
        "",
        "🔑 <b>The CREDENTIALS were refused, not the order.</b> What fixes it:",
        *remedies,
        "The account is flagged in the app — the customer gets these steps and the "
        "IP to allow-list there — and is skipped on entries until it is fixed, so "
        "this alert does not repeat on every signal.",
    ]


def notify_retry_abandoned(
    action: str, ticker: str, uni_ids: list, attempts: int, *, test_feed: bool = False,
    feed: Optional[str] = None, why: Optional[str] = None,
) -> None:
    """The engine has STOPPED retrying — the one moment a human is actually
    needed, and until now it was a log line nobody reads.

    `why` replaces "gave up after N attempt(s)" when the reason is not the
    attempts running out (a retry too old to run after a restart).

    Sent both when the attempts run out and when a retry run hits a failure
    that is no longer worth repeating. Identifies users by uni_id rather than
    account name because this far from the fan-out the queue carries ids, not
    accounts.

    `test_feed` marks a tester account's retry: same alert under the test
    banner, admin chat ONLY (no public fallback, like every test-feed message).
    """
    if not uni_ids:
        return
    is_exit = action.upper().startswith("EXIT")
    gave_up = _esc(why) if why else f"gave up after {attempts} attempt(s)"
    if is_exit:
        head = "🔴 <b>EXIT FAILED — MANUAL ACTION REQUIRED</b>"
        sub = f"{gave_up} — positions may still be OPEN for:"
    else:
        head = "⚠️ <b>ENTRY ABANDONED</b>"
        sub = f"{gave_up} — no order was placed for:"
    if test_feed:
        head = f"{_feed_banner(feed)}\n{head}"
    lines = [head, f"{_esc(ticker)} ({_esc(action)}) — {sub}"]
    for uni_id in list(uni_ids)[:20]:
        lines.append(f"  • user <code>{_esc(uni_id)}</code>")
    if len(uni_ids) > 20:
        lines.append(f"  … +{len(uni_ids) - 20} more")
    lines.append(f"({len(uni_ids)} account(s) affected)")
    (_send_private if test_feed else _send_admin)("\n".join(lines))


# --- Admin: the test feed -----------------------------------------------------
#
# Signals on the TEST feed (hooks.TEST_WEBHOOK_PATHS) trade tester accounts
# only. They never reach the public builders, and they go out through
# _send_private — never _send_admin, whose fallback is the PUBLIC channel when
# no admin chat is configured. No admin chat = no test message; the Signal Log
# still has every row.

_TEST_BANNER = "🧪 <b>TEST FEED</b> — tester accounts only, nothing posted publicly"
# The sub-master's own feed (hooks.SUBMASTER_FEED, 2026-11-18): private like
# the test feed, but REAL money on a house account.
_SUBMASTER_BANNER = "🟣 <b>SUB-MASTER FEED</b> — sub-master accounts only, nothing posted publicly"


def _feed_banner(feed: Optional[str]) -> str:
    """The banner over a private feed's message (default: the test feed)."""
    return _SUBMASTER_BANNER if feed == hooks.SUBMASTER_FEED else _TEST_BANNER


def _test_result_line(name: Any, result: dict) -> str:
    """'Tester A — filled 0.5 · 2/3 · streak -2 step 2' — what a tester needs
    to read a test signal without opening the Signal Log."""
    status = result.get("status")
    if status == "filled":
        qty = result.get("quantity", result.get("closed_quantity"))
        text = f"filled {_fmt_num(qty)}" if qty is not None else "filled"
        inc, cap = result.get("increment"), result.get("max_increments")
        if inc:
            text += f" · {inc}/{cap}" if cap else f" · #{inc}"
        sizing = result.get("sizing") or {}
        if sizing.get("streak_step"):
            text += f" · streak {int(sizing.get('streak_run') or 0):+d} step {sizing['streak_step']}"
        if result.get("confirmed_late"):
            text += " · confirmed after a slow reply"
    elif status == "skipped":
        text = f"skipped: {result.get('reason') or 'no reason given'}"
    else:
        text = f"failed: {result.get('error') or 'unknown'}"
    fallback = result.get("leverage_fallback") or {}
    if fallback.get("used"):
        text += f" · {fallback['used']}x ({fallback.get('asked')}x refused)"
    return f"  • {_esc(name)} — {_esc(text)}"


def _fmt_num(value: Any) -> str:
    try:
        return f"{float(value):g}"
    except (TypeError, ValueError):
        return str(value)


def notify_test_feed(
    action: str,
    ticker: str,
    rows: list[tuple],
    *,
    filled: int,
    failed: int,
    skipped: int,
    is_retry: bool = False,
    retrying: bool = False,
    label: Optional[str] = None,
    feed: Optional[str] = None,
) -> None:
    """One private summary per test-feed (or sub-master-feed) signal: every
    account's outcome on one message. `rows` = (account_label, result dict).
    Retry runs stay silent, as on the main feed — the queue reports the
    ending. `feed` picks the banner."""
    if is_retry:
        return
    emoji, action_label = _ACTION_LABEL.get(action.upper(), ("📈", action))
    lines = [
        _feed_banner(feed),
        f"{emoji} <b>{action_label} — {_esc(ticker)} · {_esc(label or BROKER_LABEL)}</b>",
        f"Filled {filled} · skipped {skipped} · failed {failed}",
    ]
    for name, result in rows[:20]:
        lines.append(_test_result_line(name, result))
    if len(rows) > 20:
        lines.append(f"  … +{len(rows) - 20} more")
    if retrying:
        lines.append(f"Retrying the failed account(s) every {int(hooks.RETRY_INTERVAL_SECONDS)}s.")
    _send_private("\n".join(lines))


def notify_test_feed_rejected(
    action: str, ticker: str, reason: str, label: Optional[str] = None, hints: Sequence[str] = (),
    daily: bool = False,
    feed: Optional[str] = None,
) -> None:
    """A test (or sub-master) signal that reached no account (coin turned off
    or not added, side gate, no account on the venue). Private, like the rest
    of the feed."""
    _send_private(f"{_feed_banner(feed)}\n{_rejected_text(action, ticker, reason, label, hints, daily)}")


def notify_max_increments(
    action: str, ticker: str, entries: list[tuple], held_back: Sequence[tuple] = (),
) -> None:
    """Calm ADMIN note: accounts whose same-side position is already at its
    `max_increments` cap, so this add placed nothing.

    Not a failure and never retried — the intended exposure is already on. It
    goes to the admin channel rather than the public one for the same reason
    the account counts came off the entry message: it is operational detail,
    and a trader seeing "no add placed" would read it as a missed trade.

    `entries` = list of (account_name, increment, max_increments); increment
    may be None when the depth could not be derived, and then the line just
    says the account is already at its cap.

    `held_back` = (account_name, increment, max_increments, main_increment):
    accounts with room of their own that were held back because the MAIN
    account was already full (webhook.MAIN_ACCOUNT_FULL) — typically one that
    closed its position by hand, so it reads 0 while everyone else is full.
    """
    if not entries and not held_back:
        return
    lines = [f"📊 <b>Max increments reached — {_esc(ticker)} ({_esc(action)})</b>"]
    for name, inc, limit in entries[:20]:
        try:
            count, cap = int(inc), int(limit)
        except (TypeError, ValueError):
            lines.append(f"  • {_esc(name)} — already at max · no add placed")
            continue
        if cap > 0:
            lines.append(f"  • {_esc(name)} — {count}/{cap} {_increment_bar(count, cap)} · no add placed")
        else:
            lines.append(f"  • {_esc(name)} — at increment #{count} (max) · no add placed")
    if len(entries) > 20:
        lines.append(f"  … +{len(entries) - 20} more")
    if held_back:
        main = next((m for *_, m in held_back if m is not None), None)
        cap = next((c for _, _, c, _ in held_back if c), None)
        main_text = f" ({main}/{cap})" if main is not None and cap else ""
        lines.append(f"Held back — the main account is already full{main_text}:")
        for name, inc, limit, _main in list(held_back)[:20]:
            depth = f"{int(inc)}/{int(limit)}" if inc is not None and limit else "has room"
            lines.append(f"  • {_esc(name)} — {depth} · no entry placed")
        if len(held_back) > 20:
            lines.append(f"  … +{len(held_back) - 20} more")
    lines.append(f"({len(entries) + len(held_back)} account(s) affected)")
    _send_admin("\n".join(lines))


def notify_leverage_fallback(
    action: str, ticker: str, asked: int, used: int, refusal: Optional[str], accounts: int,
    label: Optional[str] = None,
) -> None:
    """Calm ADMIN note: the exchange refused the leverage this coin's entries
    ask for, so they traded at a lower one (webhook._maybe_set_leverage, 15x
    then 10x). Not a failure — the trade went through — but the coin is
    asking for something the exchange no longer allows, and the margin per
    trade is higher than intended until someone sets the coin's own leverage.
    The caller sends it once a day per venue + coin (daily_alerts)."""
    venue = label or BROKER_LABEL
    lines = [
        f"⚙️ <b>Leverage lowered — {_esc(ticker)} ({_esc(action)}) · {_esc(venue)}</b>",
        f"{_esc(venue)} refused {asked}x"
        + (f" ({_esc(refusal)})" if refusal else "")
        + f", so {accounts} account(s) traded at {used}x instead.",
        f"To stop asking for {asked}x, set this coin's leverage in Admin → Trading Assets.",
        "Shown once a day per coin.",
    ]
    _send_admin("\n".join(lines))


def notify_duplicate_signal(
    action: str, ticker: str, gap_s: float, label: Optional[str] = None, feed: Optional[str] = None,
) -> None:
    """Calm ADMIN note: the same signal arrived twice, a few seconds apart, and
    only the first was traded (webhook._seen_recently, 2026-12-13). Nothing is
    wrong with the trade; the usual cause is one TradingView alert saved twice,
    which someone should delete. The caller sends it once a day per venue +
    feed + coin (daily_alerts); the Signal Log lists every copy."""
    venue = label or BROKER_LABEL
    lines = [
        f"🔁 <b>Duplicate signal ignored — {_esc(action)} {_esc(ticker)} · {_esc(venue)}</b>",
        f"The same signal arrived again {gap_s:.1f} s after the first. The first was traded; "
        f"the copy was not.",
        "If this alert is saved twice in TradingView, delete one of them.",
        f"Shown once a day for {_esc(ticker)}; the Signal Log lists every copy.",
    ]
    text = "\n".join(lines)
    if feed in hooks.PRIVATE_FEEDS:
        _send_private(f"{_feed_banner(feed)}\n{text}")
    else:
        _send_admin(text)


def notify_restart_leftovers(rerun: list[dict], reported: list[dict]) -> None:
    """ADMIN-only note after a restart that cut signals off mid-way
    (restart_safety.recover): which exits were run again, and which signals
    a person must check. Private — never the public fallback — because the
    exits were re-run silently and only the admins need to look."""
    from binance_abcd.restart_safety import describe

    lines = ["🔄 <b>Engine restarted while signals were still running</b>"]
    if rerun:
        lines.append("Run again (closes re-read every position first, so nothing closes twice):")
        lines += [f"• {_esc(describe(e))}" for e in rerun]
    if reported:
        lines.append("<b>Not run again — please check Admin → Open positions:</b>")
        lines += [f"• {_esc(describe(e))}" for e in reported]
        lines.append(
            "An entry is never repeated, because some accounts may have filled before the restart "
            "and a second run would open them twice. A close older than "
            f"{hooks.RESTART_REPLAY_SECONDS / 60:.0f} minutes is not repeated either."
        )
    _send_private("\n".join(lines))


def _send_private(text: str) -> None:
    """Admin chat ONLY — no fallback to the public channel. For messages that
    carry customer names and money (the monthly invoice run), where the
    `_admin_chat()` fallback would publish them to the world."""
    if not hooks.TELEGRAM_ADMIN_CHAT_ID:
        log.warning("admin chat not configured — private message not sent")
        return
    _send(text, hooks.TELEGRAM_ADMIN_CHAT_ID)


def _month_label(month: str) -> str:
    try:
        return datetime.strptime(month, "%Y-%m").strftime("%B %Y")
    except ValueError:
        return month


_INVOICE_LIST_LIMIT = 25


def notify_monthly_invoices(month: str, exchange: str, result: dict) -> None:
    """The monthly run's outcome: who was billed what, and who needs a human."""
    totals = result.get("totals") or {}
    lines = [
        f"🧾 <b>Monthly invoices — {_esc(_month_label(month))}</b> · {_esc(exchanges.label(exchange))}",
        f"Billed <b>{totals.get('billed', 0)}</b> · ${float(totals.get('amount') or 0):,.2f} total"
        f" · $0 fee {totals.get('zero_fee', 0)}"
        f" · skipped {totals.get('skipped', 0)} · failed {totals.get('failed', 0)}"
        f" · emailed {totals.get('emailed', 0)}",
    ]
    billed = [c for c in result.get("created") or [] if float(c.get("total_fee") or 0) > 0]
    if billed:
        lines.append("")
        for c in billed[:_INVOICE_LIST_LIMIT]:
            lines.append(f"• {_esc(c.get('owner_name'))} — ${float(c['total_fee']):,.2f} (due {_esc(c.get('due_date'))})")
        if len(billed) > _INVOICE_LIST_LIMIT:
            lines.append(f"… and {len(billed) - _INVOICE_LIST_LIMIT} more (Admin → Invoices)")
    needs_human = [s for s in result.get("skipped") or [] if s.get("reason") != "already invoiced"]
    for title, rows, key in (("⚠️ Check by hand", needs_human, "reason"), ("❌ Failed", result.get("failed") or [], "error")):
        if rows:
            lines.append("")
            lines.append(f"<b>{title}</b>")
            for r in rows[:_INVOICE_LIST_LIMIT]:
                lines.append(f"• {_esc(r.get('owner_name'))} — {_esc(r.get(key))}")
    _send_private("\n".join(lines))


def render_billing_announcement(month: str) -> str:
    """The PUBLIC "invoices are out" post — wording approved by the owner on
    2026-10-01. Public, so it explains the schedule and carries no names,
    amounts or customer counts (the /api/public/* rule)."""
    period = _esc(_month_label(month))
    short = _esc(_month_label(month).split(" ")[0])
    return "\n".join([
        f"🧾 <b>{short} invoices are out!</b>",
        "",
        f"Hi everyone 👋 Your Pixel Alpha invoice for <b>{period}</b> is now ready in your dashboard. "
        "If the bots made you new profit last month, you'll also find it in your email.",
        "",
        "<b>How billing works</b>",
        "💡 You only pay <b>20% of new profit</b>, the profit above your previous high. "
        "A losing month is never invoiced, and losses are recovered before any fee is due again.",
        "",
        "📅 <b>The schedule, every month:</b>",
        "• <b>1st</b> · Invoice issued and emailed to you",
        "• <b>2nd</b> · Friendly reminder if it's still open",
        "• <b>3rd</b> · Final reminder",
        "• <b>4th</b> · Due date. Accounts still unpaid <b>pause new trades</b> until the invoice is settled",
        "",
        "✅ Paying takes a minute: open <b>Dashboard → Billing &amp; Invoices</b> and pay in <b>USDT (TRC-20)</b>. "
        "As soon as your payment arrives, your invoice is marked paid. "
        "If trading was paused, it switches back on <b>automatically</b>.",
        "",
        "Questions about your invoice? We're happy to help:",
        "📧 support@pixel-alpha.com",
        "",
        "Thank you for trading with Pixel Alpha 🚀",
    ])


def notify_billing_announcement(month: str) -> None:
    """Posted to the public channel (Telegram + Discord mirror) after each
    monthly invoice run that billed anyone."""
    _send_public(render_billing_announcement(month), color=discord_notify.BLUE)


_STEP_WORDS = {
    # step: (emoji, what it is, what to do by hand when it did not happen)
    "invoice": ("🧾", "Monthly invoices", "Create them in Admin → Sandbox → Invoice Testing."),
    "gentle": ("📨", "Payment reminder (2nd)", "Remind the unpaid customers by hand."),
    "firm": ("📨", "Final reminder (3rd)", "Remind the unpaid customers by hand."),
    "enforce": ("⛔", "Unpaid accounts paused (4th)", "The nightly overdue job pauses them at 00:10 UTC as a safety net."),
}


def notify_billing_step(step: str, month: str, exchange: str, result: dict) -> None:
    """A reminder or pause step's outcome: who is still unpaid, and for how much."""
    emoji, title, _ = _STEP_WORDS.get(step, ("🧾", step, ""))
    totals = result.get("totals") or {}
    rows = result.get("unpaid") or result.get("paused") or []
    count = totals.get("unpaid", totals.get("overdue", len(rows)))
    head = (
        f"{emoji} <b>{_esc(title)} — {_esc(_month_label(month))}</b> · {_esc(exchanges.label(exchange))}"
    )
    if not count:
        _send_private(f"{head}\nEveryone has paid — nothing to send.")
        return
    lines = [head, f"<b>{count}</b> unpaid · ${float(totals.get('amount') or 0):,.2f} · emailed {totals.get('emailed', 0)}"]
    if step == "enforce":
        lines[1] += f" · accounts paused {totals.get('disabled', 0)}"
    lines.append("")
    for r in rows[:_INVOICE_LIST_LIMIT]:
        lines.append(f"• {_esc(r.get('owner_name'))} — ${float(r.get('total_fee') or 0):,.2f}"
                     + ("" if r.get("emailed", True) else " (email failed)"))
    if len(rows) > _INVOICE_LIST_LIMIT:
        lines.append(f"… and {len(rows) - _INVOICE_LIST_LIMIT} more (Admin → Invoices)")
    _send_private("\n".join(lines))


def notify_billing_refused(step: str, month: str, exchange: str, body: dict) -> None:
    _, title, by_hand = _STEP_WORDS.get(step, ("", step, ""))
    detail = body.get("message") or body.get("error_code") or json.dumps(body)[:300]
    _send_private(
        f"❌ <b>{_esc(title)} did NOT run — {_esc(_month_label(month))}</b> · {_esc(exchanges.label(exchange))}\n"
        f"{_esc(detail)}\n{_esc(by_hand)}"
    )


def notify_billing_missed(step: str, month: str, late_hours: float) -> None:
    _, title, by_hand = _STEP_WORDS.get(step, ("", step, ""))
    _send_private(
        f"⚠️ <b>{_esc(title)} for {_esc(_month_label(month))} did NOT run</b>\n"
        f"The engine was down at the scheduled time ({late_hours:.0f}h ago, past the catch-up window).\n"
        f"{_esc(by_hand)}"
    )


def notify_error(context: str, detail: str) -> None:
    """A hard operational error (poller crash, rate limit, job crash).

    To the admin group, and to the developer error bot through the API."""
    _send_admin(f"❌ <b>Error</b> — {_esc(context)}\n{_esc(detail)}")
    forward_dev_alert(context, detail)


def forward_dev_alert(context: str, detail: str, run_async: bool = True) -> None:
    """POST the error to the API's /engine/binance/dev-alert, which DMs the
    developer error bot (the API owns that bot and its mute switches). In a
    daemon thread: a slow or dead API must never hold up a poller or a signal.
    Best-effort; the admin group already has the message either way."""
    if not hooks.DEV_ALERTS_ENABLED:
        return

    def _post() -> None:
        try:
            from binance_abcd import engine_client

            engine_client.post_json("dev-alert", {"context": str(context)[:200], "detail": str(detail)[:1800]})
        except Exception as exc:  # noqa: BLE001 - reporting an error must never cause one
            log.warning("dev-alert forward failed: %s", exc)

    if run_async:
        threading.Thread(target=_post, name="dev-alert", daemon=True).start()
    else:
        _post()


def render_kill_switch(exchange: str, ticker: str, losses: Any, reason: str) -> str:
    try:
        venue = exchanges.label(exchange) if exchange else ""
    except Exception:  # noqa: BLE001 - an unknown venue name must not lose the alert
        venue = str(exchange)
    lines = [
        f"🛑 <b>Kill switch — {_esc(ticker)} switched off</b>" + (f" · {_esc(venue)}" if venue else ""),
        _esc(reason) if reason else f"The master lost {_esc(losses)} trades in a row.",
        "No new trades on this coin for anyone. Open positions still close on the exit signal.",
        "Turn it back on in Admin → Trading Assets when ready.",
    ]
    return "\n".join(lines)


def render_payment_received(payment: dict) -> str:
    """One invoice paid — the admin chat's copy of the team's "Invoice paid" email."""
    name = str(payment.get("name") or "A customer").strip() or "A customer"
    try:
        amount = f"${float(payment.get('amount')):,.2f}"
    except (TypeError, ValueError):
        amount = "an unknown amount"
    period = str(payment.get("period") or "").strip()
    method = str(payment.get("method") or "").strip()
    exchange = str(payment.get("exchange") or "").strip().lower()
    try:
        venue = exchanges.label(exchange) if exchange else ""
    except Exception:  # noqa: BLE001 - an unknown venue name must not lose the alert
        venue = exchange
    if payment.get("test"):
        title = f"🧪 <b>Test payment — {_esc(name)}</b> (not real money)"
    else:
        title = f"💰 <b>Invoice paid — {_esc(name)}</b>"
    detail = amount + (f" for {_esc(period)}" if period else "") + (f" · {_esc(method)}" if method else "")
    tail = f"Invoice #{_esc(payment.get('invoice_id'))}" + (f" · {_esc(venue)}" if venue else "")
    lines = [title, detail, tail]
    if payment.get("was_paused"):
        lines.append("Trading had been paused for this invoice and is switched back on.")
    return "\n".join(lines)


def notify_payment_received(payment: dict) -> None:
    """An invoice was paid (the API's Billing PaymentNotifier).

    ADMIN chat only, through `_send_private` — never the public channel: who
    paid and how much is business information, the same rule that keeps
    account counts out of the channel.
    """
    _send_private(render_payment_received(payment))


def render_team_report(title: str, lines: Sequence[str], link: str = "") -> str:
    """A scheduled report the API built for the team (e.g. the weekly
    Customers vs master summary). Neutral, unlike a risk alert."""
    out = [f"📊 <b>{_esc(title)}</b>"]
    out += [_esc(str(line)) for line in list(lines)[:30]]
    if link.startswith("https://"):
        out.append(f'<a href="{_esc(link)}">Open the page</a>')
    return "\n".join(out)


def notify_team_report(title: str, lines: Sequence[str], link: str = "") -> None:
    """ADMIN chat only (`_send_private`), never the public fallback: a team
    report names customers and their results."""
    _send_private(render_team_report(title, lines, link))


def render_risk_alert(label: str, title: str, lines: Sequence[str]) -> str:
    """A HIGH-RISK alert the API found (App\\Services\\Alerts\\RiskAlerts —
    a trade that reached accounts outside its signal feed)."""
    out = [f"🚨 <b>HIGH RISK — {_esc(label)}</b>", f"<b>{_esc(title)}</b>"]
    out += [_esc(str(line)) for line in list(lines)[:30]]
    return "\n".join(out)


def notify_risk_alert(label: str, title: str, lines: Sequence[str]) -> None:
    """ADMIN chat only (`_send_private`), never the public fallback: it names
    accounts."""
    _send_private(render_risk_alert(label, title, lines))


def notify_kill_switch(exchange: str, ticker: str, losses: Any, reason: str) -> None:
    """The API's kill switch turned a coin off (App\\Services\\Assets\\KillSwitch).

    ADMIN chat only, through `_send_private` — never the public fallback: the
    channel announces trades, not the operator's risk controls, and a silent
    coin there reads as the strategy pausing, which is exactly what happened.
    """
    _send_private(render_kill_switch(exchange, ticker, losses, reason))
