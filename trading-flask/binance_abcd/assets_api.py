"""Enabled tradeable assets from sinegutrade-api, TTL-cached per exchange.

Asset rows carry the sizing config: base_size (one increment), the stack cap,
and side (ALL | LONG | SHORT — which entry directions are allowed). Entries
FAIL CLOSED: no asset row, or a disabled one, means the entry is rejected.
Exits never consult assets.

Assets are PER EXCHANGE: each venue's rows carry its own ``assets.broker``
label (Binance / MEXC — see exchanges.SPECS) and are fetched from its own
route, so a ticker enabled on Binance says nothing about MEXC. ``base_size`` is
in COINS on every exchange; the MEXC adapter converts to contracts at the edge.

**The `max_increments` COLUMN is a max position SIZE, not a count.** The name is
inherited from the mother schema, whose own migration comments it as "Max
position size (Binance: decimals allowed)", and `binance-flask` reads it the
same way (`assets_api.py`: "Binance assets repurpose the max_increments column
as a max position size"). The count of entries that may stack is DERIVED:

    max_increments (count) = round(max_size / base_size)

Reading the column as a count directly is what let LTCUSDT stack to 4 entries
against an intended cap of 3 (42 / 14): the webhook compares a count against
the cap, so a cap of `42` meant "42 entries", and the limit never fired. This
module is the ONE place the column is interpreted — everything downstream sees
`max_size` (units) and `max_increments` (entries) as two clearly separate
numbers, so the two can never be confused again.
"""

from __future__ import annotations

import logging
import threading

from binance_abcd import engine_client, exchanges
from binance_abcd.cache import TTLCache
from binance_abcd.hooks import ASSETS_CACHE_TTL, CACHE_RETRY_AFTER_FAILURE, ENGINE_EXCHANGE, FEEDS

log = logging.getLogger(__name__)

ASSETS_BROKER = exchanges.spec(ENGINE_EXCHANGE).assets_broker

_caches: dict[str, TTLCache] = {}
_caches_lock = threading.Lock()

# Per exchange, from the last SUCCESSFUL load: the coins that exist but are
# switched off, ``{ticker: {"killed": bool, "killed_reason": str | None}}`` —
# or None when the API is older than the `disabled` key and cannot say. An
# exchange missing from the dict has never loaded at all. Only `rejection()`
# reads it: what may be TRADED is still the enabled list alone.
_disabled: dict[str, dict[str, dict] | None] = {}

# Per exchange, from the last SUCCESSFUL load: the strategy names paused on
# Admin → Strategies (the card's on/off switch), lower-cased. Global — every
# venue's payload carries the same list. An API older than the key sends none:
# nothing is paused, as before.
_paused_strategies: dict[str, frozenset[str]] = {}

# An entry whose alert names a paused strategy (see strategy_paused()).
STRATEGY_PAUSED = "strategy_paused"

# Why an entry found no tradeable asset row (see rejection()).
ASSET_DISABLED = "asset_disabled"          # the row exists, switched off
ASSET_NOT_ADDED = "asset_not_added"        # no row for this ticker on the venue
ASSET_NOT_CONFIGURED = "asset_not_configured"  # either — an API too old to say
ASSETS_UNAVAILABLE = "assets_unavailable"  # the list never loaded
# The coin is on, but only for other signal feeds (see _asset_feeds()).
ASSET_FEED_OFF = "asset_feed_off"


def _disabled_map(data: dict) -> dict[str, dict] | None:
    rows = data.get("disabled")
    if not isinstance(rows, list):
        return None
    out: dict[str, dict] = {}
    for row in rows:
        if not isinstance(row, dict):
            continue
        ticker = str(row.get("ticker", "")).upper()
        if ticker:
            out[ticker] = {
                "killed": bool(row.get("killed")),
                "killed_reason": row.get("killed_reason") or None,
            }
    return out


def _loader(exchange: str):
    broker = exchanges.spec(exchange).assets_broker

    def _load_assets() -> dict[str, dict] | None:
        data = engine_client.get_json("assets", params={"broker": broker}, exchange=exchange)
        if data is None:
            return None
        assets = data.get("assets")
        if not isinstance(assets, list):
            log.warning("[%s] assets payload malformed: %.200s", exchange, data)
            return None
        _disabled[exchange] = _disabled_map(data)
        _paused_strategies[exchange] = frozenset(
            str(name).strip().lower() for name in (data.get("paused_strategies") or [])
            if str(name or "").strip()
        )

        by_ticker: dict[str, dict] = {}
        for asset in assets:
            ticker = str(asset.get("ticker", "")).upper()
            if not ticker or not asset.get("enabled"):
                continue
            try:
                base_size = float(asset.get("base_size") or 0)
            except (TypeError, ValueError):
                base_size = 0.0
            # The column is a max position SIZE in contract units (see module docs).
            try:
                max_size = float(asset.get("max_increments") or 0)
            except (TypeError, ValueError):
                max_size = 0.0
            by_ticker[ticker] = {
                "ticker": ticker,
                "base_size": base_size,
                "max_size": max_size,
                "max_increments": _increment_cap(max_size, base_size),
                "side": str(asset.get("side") or "ALL").upper(),
                "streak_sizes": _streak_ladder(asset),
                "leverage": _asset_leverage(asset),
                "feeds": _asset_feeds(asset),
            }
        return by_ticker

    return _load_assets


def _asset_feeds(asset: dict) -> frozenset[str] | None:
    """The signal feeds that may OPEN trades on this coin (hooks.FEEDS), or
    None = every feed.

    Owner, 2026-12-10: DEXE and SANTOS trade for the sub-master only. The
    on/off switch is one per coin per venue, so switching a coin off for the
    master and customers also stopped the sub-master's own signals on it.
    An older API sends no key (None, every feed, as before). A list FAILS
    CLOSED like the rest of the entry gate: an unknown name is dropped, so a
    list holding none we know allows no feed rather than every one."""
    raw = asset.get("feeds")
    if raw is None:
        return None
    if not isinstance(raw, list):
        return frozenset()
    return frozenset(str(f).strip().lower() for f in raw if str(f).strip().lower() in FEEDS)


def feed_allowed(asset: dict, feed: str) -> bool:
    """May an account on `feed` open a trade on this coin? Exits never ask."""
    feeds = asset.get("feeds")
    return feeds is None or feed in feeds


def _asset_leverage(asset: dict) -> int | None:
    """The coin's own leverage (1-125), or None = not set (the alert's applies).
    An older API sends no key; a value outside the range is ignored rather
    than clamped — 0 or 500 is a typo, not a wish for 1x or 125x."""
    raw = asset.get("leverage")
    if raw in (None, ""):
        return None
    try:
        value = int(float(raw))
    except (TypeError, ValueError):
        return None
    return value if 1 <= value <= 125 else None


STREAK_KINDS = ("loss", "win")


def _streak_ladder(asset: dict) -> dict[str, dict[int, float]]:
    """The asset's streak ladder as ``{"loss": {n: size}, "win": {n: size}}``
    — only the kinds that have steps; empty dict = feature off.

    Empty when the switch is off, when an older API sends no ladder at all, or
    when every step is unusable; the entry path then sizes exactly as before
    and makes no streak read. A malformed step is dropped rather than failing
    the whole asset list: one bad row must not stop every ticker trading.
    """
    if not asset.get("streak_sizing_enabled"):
        return {}
    ladder: dict[str, dict[int, float]] = {}
    for step in asset.get("streak_sizes") or []:
        try:
            kind = str(step.get("kind"))
            streak = int(step.get("streak"))
            size = float(step.get("size"))
        except (AttributeError, TypeError, ValueError):
            continue
        if kind in STREAK_KINDS and 1 <= streak <= 10 and size > 0:
            ladder.setdefault(kind, {})[streak] = size
    return {kind: dict(sorted(steps.items())) for kind, steps in ladder.items()}


def _increment_cap(max_size: float, base_size: float) -> float:
    """How many base-sized entries fit in the max position size — 0 = no cap.

    Balance-independent on purpose: the count is a property of the ASSET (this
    ticker allows a 3-deep stack), while the size each account actually trades
    scales with its balance. That split is what makes one cap correct for a 500
    USDT account and a 50,000 USDT one alike.

    Floors at 1 rather than 0 when a max size is set but is smaller than one
    base size: that configuration means "one entry", and returning 0 would read
    as "no cap" and allow unlimited stacking — the exact inversion of intent.
    """
    if max_size <= 0 or base_size <= 0:
        return 0.0
    return float(max(1, round(max_size / base_size)))


def _cache_for(exchange: str) -> TTLCache:
    cache = _caches.get(exchange)
    if cache is None:
        with _caches_lock:
            cache = _caches.get(exchange)
            if cache is None:
                cache = TTLCache(ASSETS_CACHE_TTL, _loader(exchange), retry_after=CACHE_RETRY_AFTER_FAILURE)
                _caches[exchange] = cache
    return cache


def refresh_due(lead: float) -> None:
    """Reload every enabled exchange's coin list that expires within `lead`
    seconds — the background warmer's job, so a signal finds it fresh."""
    for name in exchanges.enabled():
        _cache_for(name).refresh_if_due(lead)


def fetch_assets(force: bool = False, exchange: str = ENGINE_EXCHANGE) -> dict[str, dict]:
    """Enabled assets keyed by upper-case ticker, for one exchange. Empty dict if never fetched."""
    return _cache_for(exchange).get(force=force) or {}


def get_asset(ticker: str, exchange: str = ENGINE_EXCHANGE) -> dict | None:
    return fetch_assets(exchange=exchange).get(ticker.upper())


def rejection(ticker: str, exchange: str = ENGINE_EXCHANGE) -> tuple[str, dict]:
    """Why `ticker` has no tradeable row on `exchange`: (reason, detail).

    Asked only after get_asset() came back empty — which loads the list — so
    it never makes a call of its own. Until 2026-11-09 every such entry was
    `asset_not_configured`, which read the same for a coin an admin paused
    and one nobody ever added, and sent people looking in the wrong place.
    """
    if exchange not in _disabled:
        return ASSETS_UNAVAILABLE, {}
    disabled = _disabled[exchange]
    if disabled is None:
        return ASSET_NOT_CONFIGURED, {}
    info = disabled.get(ticker.upper())
    if info is not None:
        return ASSET_DISABLED, dict(info)
    return ASSET_NOT_ADDED, {}


def strategy_paused(strategy: str | None, exchange: str = ENGINE_EXCHANGE) -> bool:
    """Is the strategy this alert names switched off on Admin → Strategies?

    Until 2026-11-27 that switch was stored and shown but never read here, so
    switching a strategy off stopped nothing. Matched on the trimmed name,
    ignoring case — the card's key is the name the trades carry. Asked after
    get_asset(), which loads the list; an alert with no strategy, or a list
    that never loaded, is never paused."""
    name = (strategy or "").strip().lower()
    return bool(name) and name in _paused_strategies.get(exchange, frozenset())


def assets_cache_age(exchange: str = ENGINE_EXCHANGE) -> float | None:
    return _cache_for(exchange).age()


def invalidate_assets_cache() -> None:
    """Drop every exchange's list — an asset write pings this without saying
    which broker's row changed."""
    for cache in list(_caches.values()):
        cache.invalidate()
