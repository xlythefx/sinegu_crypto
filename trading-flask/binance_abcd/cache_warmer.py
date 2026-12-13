"""Keeps the account and coin lists fresh in the background (2026-12-13).

Until then both lists were loaded LAZILY: the first caller after the 90 s
cache expired reloaded them from the API, and with signals 15 minutes apart
that caller was nearly always a signal — so the signal waited for one or two
API round trips (more when Laravel was slow) before the first order left.

Now one daemon thread reloads each enabled exchange's lists a little before
they expire (hooks.CACHE_REFRESH_LEAD), and at once when the API pings
/admin/refresh-accounts or /admin/refresh-assets (the cache's invalidate()
sets cache.REFRESH_WANTED). A signal reads whatever is in memory.

Nothing about WHAT may be traded changes: the lists are the same API answers,
the TTL still bounds how old they can be, and a pushed change is reloaded
before any signal can read the old list (invalidate() marks it expired, so a
signal arriving mid-reload waits for the reload, as before).

Not gated on RUN_POLLERS: it serves the signal path, like warm_pool.
"""

from __future__ import annotations

import logging
import threading
import time
from typing import Optional

from binance_abcd import accounts_api, assets_api, hooks
from binance_abcd.cache import REFRESH_WANTED

log = logging.getLogger(__name__)

# How often the thread looks at the lists' ages (a reload happens only when one
# is due). Short, so a refresh lands within seconds of the lead time.
CHECK_SECONDS = 5.0

_state = {"started": False, "passes": 0, "last_pass_at": None}
_state_lock = threading.Lock()


def refresh_pass() -> None:
    """One pass: reload whatever is due. Never raises."""
    for name, refresh in (("accounts", accounts_api.refresh_due), ("assets", assets_api.refresh_due)):
        try:
            refresh(hooks.CACHE_REFRESH_LEAD)
        except Exception:  # noqa: BLE001 - the warmer must never die
            log.exception("cache warmer: %s refresh failed", name)
    with _state_lock:
        _state["passes"] += 1
        _state["last_pass_at"] = time.time()


def _loop(stop: threading.Event) -> None:
    while not stop.is_set():
        # Cleared BEFORE the pass: a change pushed while the pass runs sets it
        # again and is picked up straight after, never lost.
        REFRESH_WANTED.clear()
        refresh_pass()
        REFRESH_WANTED.wait(CHECK_SECONDS)


def start_cache_warmer(stop: Optional[threading.Event] = None) -> None:
    with _state_lock:
        if _state["started"]:
            return
        _state["started"] = True
    event = stop or threading.Event()
    threading.Thread(target=_loop, args=(event,), name="cache-warmer", daemon=True).start()
    log.info("cache warmer started (lists reloaded %.0fs before they expire)", hooks.CACHE_REFRESH_LEAD)


def warmer_status() -> dict:
    """For /health."""
    with _state_lock:
        last = _state["last_pass_at"]
        return {
            "running": _state["started"],
            "passes": _state["passes"],
            "last_pass_age": None if last is None else round(time.time() - last, 1),
        }
