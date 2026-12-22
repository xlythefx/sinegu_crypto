"""Configuration for the BINANCE_ABCD engine.

Every setting is env-driven with the ``BINANCE_ABCD_`` prefix, loaded from
``trading-flask/.env`` (see .env.example for the full key list). Required keys
raise at import time so a misconfigured service refuses to start rather than
trading with defaults.
"""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any, Optional

from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(PROJECT_ROOT / ".env", override=False)

_PREFIX = "BINANCE_ABCD_"


def _env_str(name: str, default: str | None = None) -> str:
    value = os.environ.get(_PREFIX + name, default)
    if value is None:
        raise RuntimeError(f"Missing required env var {_PREFIX + name} (set it in trading-flask/.env)")
    return value


def _env_int(name: str, default: int) -> int:
    raw = os.environ.get(_PREFIX + name)
    try:
        return int(raw) if raw not in (None, "") else default
    except ValueError:
        return default


def _env_float(name: str, default: float) -> float:
    raw = os.environ.get(_PREFIX + name)
    try:
        return float(raw) if raw not in (None, "") else default
    except ValueError:
        return default


def _env_bool(name: str, default: bool) -> bool:
    raw = os.environ.get(_PREFIX + name)
    if raw in (None, ""):
        return default
    return raw.strip().lower() in ("1", "true", "yes", "on")


# --- Service identity ---------------------------------------------------------
SERVICE_NAME = "binance-abcd"
# One public webhook PER VENUE: the path a TradingView alert posts to decides
# which exchange's accounts the signal trades, so each venue gets its own
# alert(s) and nothing in the payload has to name it. nginx proxies exactly
# these paths (deploy script) — adding a venue here means adding it there.
WEBHOOK_PATHS = {
    "binance": "/binance_abcd_webhook",
    "mexc": "/mexc_abcd_webhook",
    "bybit": "/bybit_abcd_webhook",
}
WEBHOOK_PATH = WEBHOOK_PATHS["binance"]  # the original path; launcher/tester default
FLASK_PORT = _env_int("FLASK_PORT", 5010)

# Signal feeds (2026-10-15). Every account follows exactly ONE feed, decided by
# the API from its owner's role (`feed` on GET /engine/{x}/accounts):
#   main — the paths above: TradingView, every customer, the master, staff.
#   test — the paths below: accounts owned by a `tester` user ONLY. Internal
#          test accounts (demo or real money) used to throw test signals at
#          prod and to try other signal providers. Nothing it does is posted
#          publicly, the master-account rules do not apply to it, and testers
#          are never billed.
#   submaster — the paths below that: accounts owned by a `submaster` user
#          ONLY (2026-11-18). A second house account with signals of its own,
#          on its own secret; private like the test feed (admin chat only,
#          no master rules), but real money, so its failures are reported.
# One feed per account because a venue merges positions by coin + side: an
# account on both feeds would have one feed's exit close the other's entry.
MAIN_FEED = "main"
TEST_FEED = "test"
SUBMASTER_FEED = "submaster"
FEEDS = (MAIN_FEED, TEST_FEED, SUBMASTER_FEED)
# Feeds that are never announced publicly and never meet the master's rules
# (the main-account hold-back): their accounts follow other signals.
PRIVATE_FEEDS = (TEST_FEED, SUBMASTER_FEED)
# Same one-path-per-venue rule as WEBHOOK_PATHS, and the same nginx rule: the
# deploy script's ENGINE_WEBHOOK_PATHS proxies these too.
TEST_WEBHOOK_PATHS = {
    "binance": "/binance_test_webhook",
    "mexc": "/mexc_test_webhook",
    "bybit": "/bybit_test_webhook",
}
SUBMASTER_WEBHOOK_PATHS = {
    "binance": "/binance_submaster_webhook",
    "mexc": "/mexc_submaster_webhook",
    "bybit": "/bybit_submaster_webhook",
}
# Every feed's paths, main first — what the engine registers and /health lists.
FEED_PATHS = {
    MAIN_FEED: WEBHOOK_PATHS,
    TEST_FEED: TEST_WEBHOOK_PATHS,
    SUBMASTER_FEED: SUBMASTER_WEBHOOK_PATHS,
}
# The ONE strategy name every sub-master signal carries, whatever its alert
# says (owner, 2026-12-07: "submaster quantlab should be separate"). QuantLab
# sends the sub-master's signals as "VWMA-Reversion" — the master's TradingView
# name — so its closes folded into the master's card on Admin → Strategies, and
# pausing the master's card paused the sub-master too. The webhook swaps the
# name in on arrival, so the entry tag, the closed trade, the Signal Log row and
# the pause switch all read this one. The API migration
# 2026_12_07_000001_label_submaster_quantlab_trades renamed the history.
SUBMASTER_STRATEGY = "VWMA Reversion - QuantLab (Submaster)"

# A second QuantLab strategy on the sub-master (owner, 2026-12-11: ANN Strategy
# V3 on BTC, ETH, BNB and RUNE) keeps a name of its own, so its trades get their
# own card and its own pause switch instead of folding into VWMA's. Keyed by the
# alert's `strategy`, compared like strategy_key(). Any other name, or none (the
# manual console's "Manual-Test", an old alert), still gets SUBMASTER_STRATEGY,
# exactly as before 2026-12-11.
# Shown as "ANN Strategy V3 (QL)" since the evening of 2026-12-11 (owner); it
# went live that morning as "ANN Strategy V3 - QuantLab (Submaster)", which is
# kept as an alias so a position opened under that tag still closes here. The
# API migration 2026_12_11_000001_rename_ann_v3_submaster_label renamed those
# first rows.
SUBMASTER_ANN_V3_STRATEGY = "ANN Strategy V3 (QL)"
# ICT Asia (owner + Dima, 2026-12-21): QuantLab's "ICT Asia - QuantLab" alias on
# EGLD, IOTX and COTI, Binance only, sub-master only.
SUBMASTER_ICT_ASIA_STRATEGY = "ICT Asia (QL)"
# ATR Reversion V1 (owner, 2026-12-22): QuantLab's vwap_deviation, alias
# "ATR Reversion V1 - QuantLab", on AAVE, Binance only, sub-master only.
SUBMASTER_ATR_V1_STRATEGY = "ATR Reversion V1 (QL)"
# ANN Strategy (Original) (owner, 2026-12-22): replaces ANN Strategy V3 on BTC,
# ETH, BNB and RUNE after Original beat V3 on Nexa staging (25 Nov - 22 Dec,
# after fees). QuantLab alias "ANN Strategy (Original)", futures prices, both
# sides. V3 keeps its own label so its closed trades stay on their own card.
SUBMASTER_ANN_ORIGINAL_STRATEGY = "ANN Strategy Original (QL)"
SUBMASTER_STRATEGIES = {
    "ann-strategy-v3": SUBMASTER_ANN_V3_STRATEGY,
    "ann-strategy-v3-quantlab-(submaster)": SUBMASTER_ANN_V3_STRATEGY,
    "ict-asia-quantlab": SUBMASTER_ICT_ASIA_STRATEGY,
    "atr-reversion-v1-quantlab": SUBMASTER_ATR_V1_STRATEGY,
    "ann-strategy-(original)": SUBMASTER_ANN_ORIGINAL_STRATEGY,
    "ann-strategy-original": SUBMASTER_ANN_ORIGINAL_STRATEGY,
}


def strategy_key(name: Optional[str]) -> str:
    """Lower case, every run of spaces / `_` / `-` as one `-`:
    "ANN Strategy V3" and "ann_strategy-v3" are the same strategy."""
    return "-".join((name or "").replace("_", " ").replace("-", " ").lower().split())


def submaster_strategy(alert_strategy: Optional[str]) -> str:
    """The name a sub-master signal trades under (see SUBMASTER_STRATEGY).
    A name that already IS a sub-master label is kept, so re-sending an open
    position's own tag names it the same way."""
    key = strategy_key(alert_strategy)
    if key in SUBMASTER_STRATEGIES:
        return SUBMASTER_STRATEGIES[key]
    for label in (SUBMASTER_STRATEGY, *SUBMASTER_STRATEGIES.values()):
        if key == strategy_key(label):
            return label
    return SUBMASTER_STRATEGY

# TradingView -> webhook shared secret. Required; compared with hmac.compare_digest.
WEBHOOK_SECRET = _env_str("WEBHOOK_SECRET")
# The TEST feed's own secret. A separate token so whatever holds it — a test
# server, another signal provider — can never fire a real customer's trade.
# Empty = the test feed is OFF (every test path answers 403). A value equal to
# the main secret is refused the same way: it would make the two feeds one.
_TEST_WEBHOOK_SECRET_RAW = _env_str("TEST_WEBHOOK_SECRET", "")
TEST_WEBHOOK_SECRET = (
    _TEST_WEBHOOK_SECRET_RAW if _TEST_WEBHOOK_SECRET_RAW != WEBHOOK_SECRET else ""
)
TEST_WEBHOOK_SECRET_IS_MAIN = bool(_TEST_WEBHOOK_SECRET_RAW) and not TEST_WEBHOOK_SECRET
# The SUB-MASTER feed's own secret, same rules: empty = the feed is OFF, and
# a value equal to the main or the test secret is refused (it would let one
# feed's token fire the other's trades).
_SUBMASTER_WEBHOOK_SECRET_RAW = _env_str("SUBMASTER_WEBHOOK_SECRET", "")
SUBMASTER_WEBHOOK_SECRET = (
    _SUBMASTER_WEBHOOK_SECRET_RAW
    if _SUBMASTER_WEBHOOK_SECRET_RAW not in (WEBHOOK_SECRET, _TEST_WEBHOOK_SECRET_RAW)
    else ""
)
SUBMASTER_WEBHOOK_SECRET_IS_SHARED = bool(_SUBMASTER_WEBHOOK_SECRET_RAW) and not SUBMASTER_WEBHOOK_SECRET
# /admin/* (cache flushes, manual closes, ledger reads, recap previews) has its
# OWN secret, held only by this box and the API beside it. Until 2026-10-07 it
# was the webhook secret above — which also sits at TradingView, in every
# developer's .env and in the API's .env, so anyone holding the token that
# fires a signal could also close every customer's positions. BOX-LOCAL like
# ENGINE_SECRET: the deploy script generates it on the server and never mirrors
# a local value. Empty falls back to the webhook secret so a box deployed
# before the key existed keeps its admin surface working; main() logs one
# warning while that is the case.
_ADMIN_SECRET_OWN = _env_str("ADMIN_SECRET", "")
ADMIN_SECRET = _ADMIN_SECRET_OWN or WEBHOOK_SECRET
ADMIN_SECRET_IS_FALLBACK = not _ADMIN_SECRET_OWN
# The interface waitress binds. nginx proxies the webhook paths over loopback
# and the API pings /admin/* on 127.0.0.1, so nothing needs the engine on a
# public interface — 0.0.0.0 left :5010, /admin/* included, one firewall rule
# away from the internet.
BIND_HOST = _env_str("BIND_HOST", "127.0.0.1")

# --- sinegutrade-api (engine machine-to-machine API) --------------------------
ENGINE_API_BASE = _env_str("ENGINE_API_BASE", "http://127.0.0.1:8000/api").rstrip("/")
ENGINE_SECRET = _env_str("ENGINE_SECRET")
ENGINE_API_TIMEOUT = _env_float("ENGINE_API_TIMEOUT", 10.0)
# The engine-API reads a SIGNAL waits on before its first order (positions/
# check, streaks). Short on purpose: each one has a fallback (the venue's own
# read, base size), and a slow API must not hold every order for 10 s.
ENGINE_API_SIGNAL_TIMEOUT = _env_float("ENGINE_API_SIGNAL_TIMEOUT", 3.0)
ENGINE_EXCHANGE = "binance"  # default route segment: /engine/binance/...

# --- Exchanges ----------------------------------------------------------------
# Which exchanges this process trades and polls, as a CSV of route segments.
# `binance` alone leaves every code path exactly as it was before MEXC existed;
# adding `mexc` is what switches the second exchange on. Deliberately NOT
# mirrored to prod by the deploy script — enabling an exchange there is a
# decision someone makes on the box, not a side effect of a local .env.
KNOWN_EXCHANGES = ("binance", "mexc", "bybit")
EXCHANGES = tuple(dict.fromkeys(
    e.strip().lower() for e in _env_str("EXCHANGES", "binance").split(",") if e.strip()
))
if not EXCHANGES:
    raise RuntimeError(f"{_PREFIX}EXCHANGES is empty — list at least one of {', '.join(KNOWN_EXCHANGES)}")
for _exchange in EXCHANGES:
    if _exchange not in KNOWN_EXCHANGES:
        raise RuntimeError(
            f"{_PREFIX}EXCHANGES names unknown exchange '{_exchange}' (known: {', '.join(KNOWN_EXCHANGES)})"
        )

# --- Binance futures ----------------------------------------------------------
BINANCE_API_BASE = _env_str("BINANCE_API_BASE", "https://fapi.binance.com").rstrip("/")
# Accounts flagged demo=1 route here instead (Binance futures testnet).
BINANCE_TESTNET_API_BASE = _env_str("TESTNET_API_BASE", "https://demo-fapi.binance.com").rstrip("/")
API_TIMEOUT = _env_float("API_TIMEOUT", 15.0)

# --- MEXC USDT-M futures ------------------------------------------------------
MEXC_API_BASE = _env_str("MEXC_API_BASE", "https://api.mexc.com").rstrip("/")
# Accounts flagged demo=1 route here instead: MEXC's futures testnet serves the
# SAME /api/v1 surface for the same login (10,000 test USDT, separate from the
# real balance). Two facts learned live on 2026-09-17: the testnet
# authenticates a production API key as-is (no separate testnet keys), and it
# sits behind a CDN, so an IP-BOUND key is always refused there with 406 (the
# whitelist is checked against the whole forwarded chain) — a demo MEXC key
# must be created without "Link IP address".
MEXC_TESTNET_API_BASE = _env_str("MEXC_TESTNET_API_BASE", "https://futures.testnet.mexc.com").rstrip("/")
# Seconds of clock skew MEXC tolerates on Request-Time (server default 10, max
# 60, above 30 not recommended). Sent as the Recv-Window header when > 0.
MEXC_RECV_WINDOW = _env_int("MEXC_RECV_WINDOW", 20)
# Margin mode for NEW positions: 1 isolated, 2 cross. An existing position's
# own openType is reused when stacking onto it.
MEXC_OPEN_TYPE = _env_int("MEXC_OPEN_TYPE", 1)
# MEXC requires `leverage` on every opening order. The signal's leverage wins,
# then the account's own setting for the contract; this is the last resort.
# 0 = no fallback: an entry with no leverage from either source is refused.
MEXC_DEFAULT_LEVERAGE = _env_int("MEXC_DEFAULT_LEVERAGE", 0)
# Contract specs (contractSize, volScale, minVol) change rarely; one public
# call fills the whole map.
MEXC_CONTRACTS_CACHE_TTL = _env_float("MEXC_CONTRACTS_CACHE_TTL", 3600.0)
# Fair price is shared across every account holding the same symbol in one
# positions tick — a few seconds of cache turns N calls into one.
MEXC_FAIR_PRICE_CACHE_TTL = _env_float("MEXC_FAIR_PRICE_CACHE_TTL", 15.0)
# Closed trades + fee receipts for MEXC accounts (fetch_mexc_history), the
# MEXC twin of PAST_POSITIONS_FETCH_INTERVAL.
MEXC_HISTORY_FETCH_INTERVAL = _env_float("MEXC_HISTORY_FETCH_INTERVAL", 180.0)

# --- Bybit USDT perpetuals (V5, category=linear, accountType=UNIFIED) ---------
BYBIT_API_BASE = _env_str("BYBIT_API_BASE", "https://api.bybit.com").rstrip("/")
# Accounts flagged demo=1 route here. This is Bybit's DEMO TRADING host, NOT
# api-testnet.bybit.com — they are different products and the distinction
# matters when someone pastes a key: demo is reached from the ordinary
# bybit.com login (its own sub-UID) and its keys are minted in the Demo Trading
# module, so a live key is refused here and a demo key is refused on the live
# host. testnet.bybit.com is a separate site with a separate registration
# altogether. Demo balances are topped up with POST /v5/account/demo-apply-money.
BYBIT_DEMO_API_BASE = _env_str("BYBIT_DEMO_API_BASE", "https://api-demo.bybit.com").rstrip("/")
# Clock skew Bybit tolerates, in MILLISECONDS (its own default is 5000). NOT the
# same unit as MEXC_RECV_WINDOW above, which is SECONDS — hence the _MS suffix.
# Copying MEXC's 20 here would ask Bybit for a 20 ms window and fail every call.
BYBIT_RECV_WINDOW_MS = _env_int("BYBIT_RECV_WINDOW_MS", 5000)
# Instrument specs (qtyStep, minOrderQty, tickSize, maxLeverage) change rarely;
# one public call fills the whole map. The Bybit twin of the MEXC contracts TTL.
BYBIT_INSTRUMENTS_CACHE_TTL = _env_float("BYBIT_INSTRUMENTS_CACHE_TTL", 3600.0)
# Closed trades + fee receipts for Bybit accounts (fetch_bybit_history).
BYBIT_HISTORY_FETCH_INTERVAL = _env_float("BYBIT_HISTORY_FETCH_INTERVAL", 180.0)

# hedge (dual-side) or oneway; verified per account at startup, cached after.
POSITION_MODE = _env_str("POSITION_MODE", "hedge").strip().lower()
SYNC_POSITION_MODE_ON_STARTUP = _env_bool("SYNC_POSITION_MODE_ON_STARTUP", True)
POSITION_MODE_CACHE_TTL = _env_float("POSITION_MODE_CACHE_TTL", 21600.0)  # 6h

# --- Concurrency (queue + workers, fast ACK) ----------------------------------
# Concurrent signals. 16 since 2026-12-13 (was 8): a signal may now wait its
# turn behind another on the same coin (coin_queue), holding a thread while it
# waits, and that must never leave other coins short of one.
DISPATCH_WORKERS = _env_int("DISPATCH_WORKERS", 16)
FANOUT_WORKERS = _env_int("FANOUT_WORKERS", 32)        # global in-flight account ceiling
HTTP_POOL_MAXSIZE = _env_int("HTTP_POOL_MAXSIZE", 64)  # shared requests.Session pool
WAITRESS_THREADS = _env_int("WAITRESS_THREADS", 16)
# Ready connections to each Binance host (binance_abcd/warm_pool, 2026-11-30):
# accounts on the host × WARM_PER_ACCOUNT + WARM_EXTRA public pings fired at
# once every WARM_INTERVAL_SECONDS, so every account's order on a signal leaves
# on an open connection instead of the 3rd one onward opening its own first.
WARM_CONNECTIONS = _env_bool("WARM_CONNECTIONS", True)
WARM_INTERVAL_SECONDS = _env_float("WARM_INTERVAL_SECONDS", 20.0)
WARM_PER_ACCOUNT = _env_int("WARM_PER_ACCOUNT", 2)
WARM_EXTRA = _env_int("WARM_EXTRA", 2)
# Post-close bookkeeping runs on its OWN pool, not the fan-out pool: the fill
# summary sleeps between retries, and a sleeping bookkeeping task sitting in a
# fan-out worker would delay the NEXT signal's orders behind it.
BOOKKEEPING_WORKERS = _env_int("BOOKKEEPING_WORKERS", 16)

# --- Caches -------------------------------------------------------------------
ACCOUNTS_CACHE_TTL = _env_float("ACCOUNTS_CACHE_TTL", 90.0)
ASSETS_CACHE_TTL = _env_float("ASSETS_CACHE_TTL", 90.0)
LEVERAGE_CACHE_TTL = _env_float("LEVERAGE_CACHE_TTL", 86400.0)
# The account and coin lists are reloaded in the BACKGROUND (cache_warmer,
# 2026-12-13) this many seconds before they expire, so a signal never waits
# for a reload. A change in the admin still reaches the engine at once: the
# API's refresh ping wakes the warmer.
CACHE_REFRESH_LEAD = _env_float("CACHE_REFRESH_LEAD", 30.0)
# After a failed reload, signals keep the last good list for this long
# instead of each waiting on the API's timeout again; the warmer retries.
CACHE_RETRY_AFTER_FAILURE = _env_float("CACHE_RETRY_AFTER_FAILURE", 15.0)

# --- Duplicate signals --------------------------------------------------------
# The same signal arriving again within this many seconds of the one that was
# traded is ignored (owner, 2026-12-13: "just don't trade duplicated
# signals"). Same = feed + venue + action + coin + strategy + target accounts
# + `signal_id` (a sender that means two copies as two trades — the admin
# console's increments — gives each its own id). 0 = off.
DUPLICATE_SIGNAL_SECONDS = _env_float("DUPLICATE_SIGNAL_SECONDS", 30.0)

# --- One signal at a time per coin (coin_queue, 2026-12-13) ---------------------
# Signals on the same coin run one after another, in the order they arrived,
# so the second reads the open size the first just wrote (the stack cap) and a
# close never overtakes the entry before it. A signal waits at most this long
# for the one ahead of it, then runs anyway (logged). 0 = off (all parallel).
COIN_QUEUE_WAIT_SECONDS = _env_float("COIN_QUEUE_WAIT_SECONDS", 30.0)

# --- Restarts (restart_safety, 2026-12-13) ---------------------------------------
# On a stop (deploy, update, systemctl restart) the engine lets the signals it
# already accepted finish for up to this long before it exits.
SHUTDOWN_DRAIN_SECONDS = _env_float("SHUTDOWN_DRAIN_SECONDS", 20.0)
# After a restart: a pending retry or an unfinished EXIT younger than this is
# run again; anything older (and every unfinished ENTRY) is reported to the
# admin chat for a person to check instead.
RESTART_REPLAY_SECONDS = _env_float("RESTART_REPLAY_SECONDS", 600.0)

# --- Market price at arrival (arrival_quote, 2026-12-13) ----------------------
# When a Binance signal arrives, read the coin's best bid / ask (one public
# call, weight 2) on threads of its own, and send it with the Signal Log row.
# Admin → Execution quality compares each fill with it, which tells the price
# move while the alert was on its way apart from our own speed. Orders never
# wait for it. Off = no read, the row simply carries no quote.
ARRIVAL_QUOTE = _env_bool("ARRIVAL_QUOTE", True)

# --- Leverage -----------------------------------------------------------------
# What an entry asks the exchange for, best source first: the coin's own
# leverage (Admin -> Trading Assets, `assets.leverage`), then the alert's
# `leverage`, then this. 0 = no default: an entry naming none leaves the
# account's existing setting alone (the behaviour before 2026-11-10).
DEFAULT_LEVERAGE = _env_int("DEFAULT_LEVERAGE", 25)


def _leverage_ladder(raw: str | None) -> tuple[int, ...]:
    """CSV of leverages -> the distinct ones in 1-125, highest first. Anything
    unreadable is dropped; an empty result switches the fallback off."""
    out: set[int] = set()
    for part in (raw or "").split(","):
        try:
            lev = int(part.strip())
        except ValueError:
            continue
        if 1 <= lev <= 125:
            out.add(lev)
    return tuple(sorted(out, reverse=True))


# When the exchange REFUSES the leverage an entry asks for (Binance -4028
# "Leverage 25 is not valid" — the coin's maximum is lower), try these in
# order, highest first, before giving up; only values BELOW the one refused
# are tried. Owner's request 2026-11-27: 15x, then 10x. Empty = no fallback.
LEVERAGE_FALLBACKS = _leverage_ladder(os.environ.get(_PREFIX + "LEVERAGE_FALLBACKS", "15,10"))

# --- Pollers ------------------------------------------------------------------
RUN_POLLERS = _env_bool("RUN_POLLERS", True)
BALANCES_FETCH_INTERVAL = _env_float("BALANCES_FETCH_INTERVAL", 300.0)
POSITIONS_FETCH_INTERVAL = _env_float("POSITIONS_FETCH_INTERVAL", 300.0)
TRANSFERS_FETCH_INTERVAL = _env_float("TRANSFERS_FETCH_INTERVAL", 600.0)
TRANSFERS_LOOKBACK_DAYS = _env_int("TRANSFERS_LOOKBACK_DAYS", 3)
# 180s, not 60s. /fapi/v1/income costs WEIGHT 30 against a 2400/min per-IP
# ceiling, where every other poller's call costs 5 — so this one loop is ~95%
# of the engine's whole Binance budget and is what decides how many accounts
# the platform can carry (at 60s it tops out around 80). It only feeds the
# backfill safety net; nothing time-critical waits on it.
PAST_POSITIONS_FETCH_INTERVAL = _env_float("PAST_POSITIONS_FETCH_INTERVAL", 180.0)
INCOME_LOOKBACK_HOURS = _env_int("INCOME_LOOKBACK_HOURS", 24)
# First-run seed for the fee-receipts ledger (the same poller, the same income
# call — see fee_receipts.py). Wide enough to catch the ENTRY fills of positions
# still open when the ledger starts: a close whose entry fills predate the
# ledger can never be confirmed and stays on the estimated fee. Later ticks use
# the fee watermark. Binance serves userTrades for 7 days back at most, so
# anything above 168 buys nothing for fills (funding rows go further).
FEES_LOOKBACK_HOURS = _env_int("FEES_LOOKBACK_HOURS", 168)
# Closes younger than this are deferred so Binance can index userTrades.
PAST_POSITIONS_INDEXING_LAG_SECONDS = _env_float("PAST_POSITIONS_INDEXING_LAG_SECONDS", 120.0)
# Pollers start this many seconds apart so their ticks don't pile onto the same
# instant (they share one IP's weight budget, and 300/300/600 realign constantly).
POLLER_START_STAGGER_SECONDS = _env_float("POLLER_START_STAGGER_SECONDS", 7.0)

# --- Fill summary (realized PnL read after a close) ---------------------------
# Binance's userTrades index trails the fill by a second or two, so the first
# read after a close often returns an empty list. Retrying is what puts the
# `PnL:` line on the Telegram close message; the total wait must stay under
# TELEGRAM_PNL_WAIT_SECONDS, which is what releases that message.
FILL_SUMMARY_ATTEMPTS = _env_int("FILL_SUMMARY_ATTEMPTS", 3)
FILL_SUMMARY_RETRY_SECONDS = _env_float("FILL_SUMMARY_RETRY_SECONDS", 2.0)

# --- Retry queue --------------------------------------------------------------
RETRY_ENABLED = _env_bool("RETRY_ENABLED", True)
RETRY_INTERVAL_SECONDS = _env_float("RETRY_INTERVAL_SECONDS", 60.0)
RETRY_MAX_ATTEMPTS = _env_int("RETRY_MAX_ATTEMPTS", 5)

# --- Exit retry (in-call, before the queue) -----------------------------------
# A close that failed transiently (Binance -1007/HTTP 408 "execution status
# unknown", a 5xx, a timeout) is re-attempted IN the fan-out worker rather than
# waiting RETRY_INTERVAL_SECONDS for the queue: 60s is a long time to hold a
# position the strategy has already exited. Safe because every attempt re-reads
# positionRisk first, so an unconfirmed order that actually landed is seen as a
# flat side and closes nothing twice. The budget is deliberately small — the
# worker is held for the whole sleep, and the queue is still the backstop.
EXIT_RETRY_ATTEMPTS = _env_int("EXIT_RETRY_ATTEMPTS", 2)
EXIT_RETRY_SECONDS = _env_float("EXIT_RETRY_SECONDS", 1.5)

# --- Entry confirmation (after an unanswered order) ---------------------------
# An entry is NEVER re-placed blind (one signal would become two positions), but
# a timeout does not mean "not placed": on 3 Dec 2026 a RENDER buy read
# "Read timed out" and had filled. So an entry that failed in transit is LOOKED
# UP by the id we gave it (trading_handler.confirm_entry), up to
# ENTRY_CONFIRM_ATTEMPTS times, waiting ENTRY_CONFIRM_SECONDS × attempt before
# each (2 + 4 + 6 s by default). The worker is held for it, like an exit retry.
ENTRY_CONFIRM_ATTEMPTS = _env_int("ENTRY_CONFIRM_ATTEMPTS", 3)
ENTRY_CONFIRM_SECONDS = _env_float("ENTRY_CONFIRM_SECONDS", 2.0)

# --- Sizing -------------------------------------------------------------------
REFERENCE_BALANCE = _env_float("REFERENCE_BALANCE", 1000.0)
# Entries are refused below this much total deposited capital (initial_deposit
# net of later deposits/withdrawals, supplied by the accounts endpoint). The
# gate is on DEPOSIT, not balance: an account funded above the threshold keeps
# trading after a drawdown. 0 disables the gate. Exits are never gated — a
# position must always be closable.
MIN_DEPOSIT = _env_float("MIN_DEPOSIT", 1000.0)
# Tickers whose size only scales in whole base_size steps (no /10 fine steps).
COARSE_STEP_TICKERS = {
    t.strip().upper()
    for t in _env_str("COARSE_STEP_TICKERS", "BTCUSDT").split(",")
    if t.strip()
}

# --- Telegram notifications ----------------------------------------------------
# Entries, exits + PnL percent go to TELEGRAM_CHAT_ID; operational alerts
# (rejected signals, per-account failures, poller crashes) go to
# TELEGRAM_ADMIN_CHAT_ID, which falls back to the main chat when unset.
# Everything is off unless BOTH a bot token and a chat id are configured.
TELEGRAM_ENABLED = _env_bool("TELEGRAM_ENABLED", True)
TELEGRAM_BOT_TOKEN = _env_str("TELEGRAM_BOT_TOKEN", "")  # secret — .env only
TELEGRAM_CHAT_ID = _env_str("TELEGRAM_CHAT_ID", "")      # -100... id or @channelname
TELEGRAM_ADMIN_CHAT_ID = _env_str("TELEGRAM_ADMIN_CHAT_ID", "")
# How long an exit message waits for every closed account to report its realized
# PnL (read from userTrades, deferred) before sending with whatever arrived.
TELEGRAM_PNL_WAIT_SECONDS = _env_float("TELEGRAM_PNL_WAIT_SECONDS", 25.0)

# The developer error bot (2026-11-23): every notify_error (poller crash, rate
# limit / ban, billing or recaps switched off) is ALSO posted to the API's
# /engine/{exchange}/dev-alert, which DMs it to Christian's error bot. On by
# default; the test suite switches it off. Not mirrored to prod (a box flag).
DEV_ALERTS_ENABLED = _env_bool("DEV_ALERTS", True)

# --- Discord mirror (public messages only) ------------------------------------
# The PUBLIC messages — entries, exits + PnL percent, scheduled recaps — are
# also posted to a Discord channel as embeds. Ops alerts are never mirrored:
# there is no admin webhook and no fallback of admin text to the public one.
# Independent of Telegram (works with Telegram off); off while the URL is empty.
# The URL carries the webhook's token — anyone holding it can post to the
# channel — so it lives in the gitignored .env only.
DISCORD_ENABLED = _env_bool("DISCORD_ENABLED", True)
DISCORD_WEBHOOK_URL = _env_str("DISCORD_WEBHOOK_URL", "")  # secret — .env only
# The "wins" channel: when a DAILY recap closes positive, that venue's day is
# also posted there as an image card (win_card.py). Nothing else ever goes to
# it. Off while empty; a credential like the URL above.
DISCORD_WINS_WEBHOOK_URL = _env_str("DISCORD_WINS_WEBHOOK_URL", "")  # secret — .env only

# --- Scheduled performance reports (public channel) ---------------------------
# Recaps posted on a clock rather than in response to a signal. They are built
# from GET /api/public/track-record — the SAME endpoint the landing page reads —
# so the channel and the website can never disagree about the track record, and
# so everything published is publishable by construction: that endpoint is
# already world-readable and carries percentages and counts only.
#
# Times are local to REPORT_TIMEZONE — UTC since 2026-12-01, like every day on
# the platform. Each recap covers the day(s) ENDING ON THE DAY BEFORE it fires,
# so 00:15 UTC posts yesterday complete (08:15 Manila). The formats are:
#   REPORT_DAILY_AT    "HH:MM"                       ("00:15")
#   REPORT_WEEKLY_AT   "<mon..sun> HH:MM"            ("sat 00:15" = Sat–Fri)
#   REPORT_MONTHLY_AT  "<last|1-28> HH:MM"           ("1 00:15" = last month)
# An empty value disables that one report; a malformed one is logged, alerted to
# the admin chat and skipped — a typo in a recap must not stop the engine trading.
REPORT_ENABLED = _env_bool("REPORT_ENABLED", True)
REPORT_TIMEZONE = _env_str("REPORT_TIMEZONE", "UTC")
REPORT_DAILY_AT = _env_str("REPORT_DAILY_AT", "00:15")
REPORT_WEEKLY_AT = _env_str("REPORT_WEEKLY_AT", "sat 00:15")
REPORT_MONTHLY_AT = _env_str("REPORT_MONTHLY_AT", "1 00:15")
# A report the engine was down for is still posted when it comes back, but only
# within this window. Past it the period is marked done and skipped: a Tuesday
# recap arriving on Thursday is worse than no recap.
REPORT_CATCHUP_HOURS = _env_float("REPORT_CATCHUP_HOURS", 12.0)
REPORT_TICK_SECONDS = _env_float("REPORT_TICK_SECONDS", 30.0)

# --- Monthly invoicing (binance_abcd/monthly_invoices.py) ---------------------
# On day MONTHLY_INVOICE_DAY at MONTHLY_INVOICE_AT (local to
# MONTHLY_INVOICE_TIMEZONE — default the 1st, 16:00 Thailand time, GMT+7) the engine refreshes
# every balance and asks the API to invoice the month that just ended. The fee
# math stays in Laravel's InvoiceService; this only decides WHEN. Runs only
# where the pollers run (RUN_POLLERS), so a dev box without them never bills.
MONTHLY_INVOICE_ENABLED = _env_bool("MONTHLY_INVOICE_ENABLED", True)
MONTHLY_INVOICE_TIMEZONE = _env_str("MONTHLY_INVOICE_TIMEZONE", "Asia/Bangkok")
MONTHLY_INVOICE_DAY = _env_int("MONTHLY_INVOICE_DAY", 1)
MONTHLY_INVOICE_AT = _env_str("MONTHLY_INVOICE_AT", "16:00")
# A run the engine was down for still happens when it comes back, within this
# window — invoices are due on the 8th, so a late run is far better than none.
MONTHLY_INVOICE_CATCHUP_HOURS = _env_float("MONTHLY_INVOICE_CATCHUP_HOURS", 72.0)
MONTHLY_INVOICE_TICK_SECONDS = _env_float("MONTHLY_INVOICE_TICK_SECONDS", 60.0)
# Generating every customer's invoice is one request; give it room.
MONTHLY_INVOICE_API_TIMEOUT = _env_float("MONTHLY_INVOICE_API_TIMEOUT", 120.0)

# --- Taker commission (for the PUBLISHED close percentage only) ---------------
# The engine reads Binance/MEXC `realizedPnl`, which is GROSS — before
# commission. The DB stores it NET (the API's App\Services\Pnl\TradingFee nets
# it on ingest), so until 2026-09-23 the channel published a bigger percentage
# than every screen we own, and the daily recap could never add up to the
# closes it was made of. The close message now nets the same way.
#
# These rates MUST match `services.{exchange}.taker_fee_rate` in
# sinegutrade-api's config, and the estimate MUST match TradingFee::estimate —
# quantity x exit price x rate x 2 (entry leg + exit leg, both taker, because
# the engine only ever places MARKET orders). What is published is therefore
# the same figure the row will hold, give or take the later fee-receipt rebase.
# Bybit's published non-VIP USDT-perpetual taker fee is 0.055% — the HIGHEST of
# the three, which is why it must be listed rather than left to the default: a
# Bybit close falling back to Binance's 0.05% would publish a fee 10% too small.
TAKER_FEE_RATES = {"binance": 0.0005, "mexc": 0.0002, "bybit": 0.00055}
DEFAULT_TAKER_FEE_RATE = 0.0005


def taker_fee_rate(exchange: Optional[str] = None) -> float:
    return TAKER_FEE_RATES.get((exchange or "").lower(), DEFAULT_TAKER_FEE_RATE)


def estimate_round_trip_fee(
    quantity: Any, exit_price: Any, exchange: Optional[str] = None
) -> Optional[float]:
    """Round-trip taker commission for one close, or None when it cannot be
    computed. None is NOT zero: with no exit price the fill is not indexed yet,
    and the published percentage stays gross rather than pretending the trade
    was free. Mirrors TradingFee::estimate on the API side."""
    try:
        notional = abs(float(quantity)) * abs(float(exit_price))
    except (TypeError, ValueError):
        return None
    if notional <= 0:
        return None
    return notional * taker_fee_rate(exchange) * 2


# --- Local output -------------------------------------------------------------
OUT_DIR = PROJECT_ROOT / "out"
OUT_DIR.mkdir(exist_ok=True)


def account_feed(account: dict) -> str:
    """The feed an account follows. An API that predates feeds sends no key:
    every account is then on the main feed, exactly as before. An unknown
    value is main too — never a private feed by accident."""
    feed = account.get("feed")
    return feed if feed in FEEDS else MAIN_FEED


def test_feed_enabled() -> bool:
    # Read through the module so a test can monkeypatch TEST_WEBHOOK_SECRET.
    return bool(TEST_WEBHOOK_SECRET)


def submaster_feed_enabled() -> bool:
    return bool(SUBMASTER_WEBHOOK_SECRET)


def feed_secret(feed: str) -> str:
    """The token a request on this feed must carry; empty = the feed is off.
    Read through the module at call time so a test can monkeypatch it."""
    if feed == TEST_FEED:
        return TEST_WEBHOOK_SECRET
    if feed == SUBMASTER_FEED:
        return SUBMASTER_WEBHOOK_SECRET
    return WEBHOOK_SECRET


def engine_headers() -> dict[str, str]:
    """Headers for every sinegutrade-api engine call."""
    return {"X-Engine-Secret": ENGINE_SECRET, "Accept": "application/json"}


def engine_url(path: str, exchange: str | None = None) -> str:
    """Absolute URL for an engine endpoint path like 'accounts', under the
    given exchange's route segment (/engine/{exchange}/...). Defaults to
    Binance so every pre-MEXC caller keeps its URL."""
    return f"{ENGINE_API_BASE}/engine/{exchange or ENGINE_EXCHANGE}/{path.lstrip('/')}"


def public_url(path: str) -> str:
    """Absolute URL for an /api/public endpoint like 'track-record'.

    Unauthenticated by design (no X-Engine-Secret): these are the endpoints the
    marketing site reads, and the engine consumes them for exactly that reason —
    a report built from public data cannot leak anything private.
    """
    return f"{ENGINE_API_BASE}/public/{path.lstrip('/')}"
