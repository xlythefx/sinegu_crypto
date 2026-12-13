"""TTL cache with single-flight refresh and stale-on-failure fallback.

Improvements over the reference implementation:
- single-flight: when the value expires, exactly one thread runs the loader;
  concurrent callers wait for it instead of stampeding the backend.
- stale-on-failure: a loader failure (exception or ``None``) serves the last
  good value instead of nothing, so a Laravel blip never blanks the account
  list mid-signal.
- refresh-ahead (2026-12-13): ``refresh_if_due`` lets a background thread
  (cache_warmer) reload the value BEFORE it expires, so the signal path finds
  it fresh and never waits for a reload. ``invalidate()`` wakes that thread
  through ``REFRESH_WANTED``, so a change pushed by the API is picked up at
  once rather than by the next signal.
- failure backoff (``retry_after``): right after a failed load, a caller that
  already has a value gets it straight away instead of every signal waiting
  out the API's timeout again. Off (0) unless the owner of the cache asks.
"""

from __future__ import annotations

import threading
import time
from typing import Any, Callable

# Set by invalidate(): something changed, reload now. The cache warmer waits
# on it between its regular checks.
REFRESH_WANTED = threading.Event()


class TTLCache:
    def __init__(self, ttl_seconds: float, loader: Callable[[], Any], retry_after: float = 0.0):
        self._ttl = ttl_seconds
        self._loader = loader
        self._retry_after = max(0.0, retry_after)
        self._lock = threading.Lock()
        self._value: Any = None
        self._loaded_at: float | None = None
        self._failed_at: float | None = None

    def get(self, force: bool = False) -> Any:
        with self._lock:
            if not force and self._fresh():
                return self._value
            if not force and self._value is not None and self._recently_failed():
                # The last reload failed moments ago: serve the last good value
                # now; the warmer keeps retrying in the background.
                return self._value
            # This thread holds the lock while refreshing: concurrent callers
            # block briefly and then read the value it produced (single-flight).
            return self._load()

    def refresh_if_due(self, lead: float = 0.0) -> bool:
        """Reload when the value is missing, invalidated, or expires within
        `lead` seconds — the background warmer's call. Holds back for
        `retry_after` after a failure, like get(). True when a load ran."""
        lead = min(max(0.0, lead), self._ttl / 2)  # never reload more often than every half TTL
        with self._lock:
            if self._loaded_at is not None and (time.monotonic() - self._loaded_at) < self._ttl - lead:
                return False
            if self._recently_failed():
                return False
            self._load()
            return True

    def _load(self) -> Any:
        """Run the loader; the caller holds the lock."""
        try:
            fresh = self._loader()
        except Exception:  # noqa: BLE001 - loader failures serve stale
            fresh = None

        if fresh is not None:
            self._value = fresh
            self._loaded_at = time.monotonic()
            self._failed_at = None
        else:
            self._failed_at = time.monotonic()
        return self._value

    def _fresh(self) -> bool:
        return self._loaded_at is not None and (time.monotonic() - self._loaded_at) < self._ttl

    def _recently_failed(self) -> bool:
        return (
            self._retry_after > 0
            and self._failed_at is not None
            and (time.monotonic() - self._failed_at) < self._retry_after
        )

    def age(self) -> float | None:
        """Seconds since the last successful load, or None if never loaded."""
        with self._lock:
            return None if self._loaded_at is None else time.monotonic() - self._loaded_at

    def invalidate(self) -> None:
        with self._lock:
            self._loaded_at = None
            # A change was pushed: try the API now, whatever failed before.
            self._failed_at = None
        REFRESH_WANTED.set()
