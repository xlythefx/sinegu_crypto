"""Tradeable accounts from sinegutrade-api, TTL-cached per exchange.

The backend does all the gating (enabled, not deleted, not sandbox, owner not
suspended) — whatever this returns is safe to trade. One exception, asked for
with ``include_paused=1``: an account PAUSED for an unpaid invoice is listed
with ``exits_only: true`` (2026-11-25). A pause stops new trades but must
never strand an open position, so the fan-out skips its ENTRIES
(routes/webhook._run_account) and still runs its exits; the pollers keep it in
sync. The API lists such rows only when asked, so an engine that does not
know the flag can never open a trade on one. Each enabled exchange is
loaded from its own route (/engine/{exchange}/accounts) and every row is
stamped with ``exchange`` so the rest of the engine can route reads and writes
back to the same segment. A Binance account with demo=1 signs against the
Binance futures testnet instead of mainnet; see exchanges.tradeable for what
demo means elsewhere.
"""

from __future__ import annotations

import logging
import threading

from binance_abcd import engine_client, exchanges
from binance_abcd.cache import TTLCache
from binance_abcd.hooks import ACCOUNTS_CACHE_TTL, CACHE_RETRY_AFTER_FAILURE, ENGINE_EXCHANGE

log = logging.getLogger(__name__)

_caches: dict[str, TTLCache] = {}
_caches_lock = threading.Lock()


def _loader(exchange: str):
    def _load_accounts() -> list[dict] | None:
        data = engine_client.get_json("accounts", {"include_paused": 1}, exchange=exchange)
        if data is None:
            return None
        accounts = data.get("accounts")
        if not isinstance(accounts, list):
            # The shape, never the payload: this is the one body on the whole
            # surface that carries every api_key and secret_key in clear.
            log.warning(
                "[%s] accounts payload malformed: 'accounts' is %s (%s)",
                exchange, type(accounts).__name__, engine_client.error_fields(data) or "no error field",
            )
            return None
        return [
            dict(a, exchange=exchange)
            for a in accounts
            if a.get("api_key") and a.get("secret_key")
        ]

    return _load_accounts


def _cache_for(exchange: str) -> TTLCache:
    cache = _caches.get(exchange)
    if cache is None:
        with _caches_lock:
            cache = _caches.get(exchange)
            if cache is None:
                cache = TTLCache(ACCOUNTS_CACHE_TTL, _loader(exchange), retry_after=CACHE_RETRY_AFTER_FAILURE)
                _caches[exchange] = cache
    return cache


def refresh_due(lead: float) -> None:
    """Reload every enabled exchange's list that expires within `lead`
    seconds — the background warmer's job, so a signal finds it fresh."""
    for name in exchanges.enabled():
        _cache_for(name).refresh_if_due(lead)


def fetch_accounts(force: bool = False, exchange: str | None = None) -> list[dict]:
    """Every account the engine may trade, across every enabled exchange (or
    one exchange when named). Empty list if never fetched."""
    names = (exchange,) if exchange else exchanges.enabled()
    accounts: list[dict] = []
    for name in names:
        accounts.extend(_cache_for(name).get(force=force) or [])
    return accounts


def account_futures_base_url(account: dict) -> str:
    """Mainnet, or the testnet base for demo accounts (Binance); MEXC has one host."""
    return exchanges.base_url_for(account)


def accounts_cache_age(exchange: str = ENGINE_EXCHANGE) -> float | None:
    return _cache_for(exchange).age()


def invalidate_accounts_cache() -> None:
    """Drop every exchange's list — the backend pings this on any account change
    and does not say which exchange moved."""
    for cache in list(_caches.values()):
        cache.invalidate()
