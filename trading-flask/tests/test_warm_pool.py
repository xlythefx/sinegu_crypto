"""Ready connections to Binance (binance_abcd/warm_pool, 2026-11-30).

The 3rd account onward used to open its own connection on a signal and fill
~0.13-0.16 s after the master. These pin what the warmer keeps open and that
its pings really overlap (pings in a row would reuse one connection)."""

from __future__ import annotations

import threading
import time

import pytest

from binance_abcd import hooks, warm_pool


def account(api_key: str, *, exchange: str = "binance", demo: bool = False, **extra) -> dict:
    return {"api_key": api_key, "secret_key": "s", "exchange": exchange, "demo": demo, **extra}


def test_targets_count_tradeable_binance_accounts_per_host(monkeypatch):
    monkeypatch.setattr(hooks, "WARM_PER_ACCOUNT", 2)
    monkeypatch.setattr(hooks, "WARM_EXTRA", 2)
    accounts = [
        account("master", is_master=True),
        account("c1"),
        account("c2"),
        account("demo1", demo=True),
        account("mexc1", exchange="mexc"),
        account("bybit1", exchange="bybit", demo=True),
    ]
    got = warm_pool.targets(accounts)
    assert got == {
        hooks.BINANCE_API_BASE: 3 * 2 + 2,
        hooks.BINANCE_TESTNET_API_BASE: 1 * 2 + 2,
    }


def test_targets_skip_untradeable_rows_and_cap_below_the_pool(monkeypatch):
    monkeypatch.setattr(hooks, "WARM_PER_ACCOUNT", 2)
    monkeypatch.setattr(hooks, "WARM_EXTRA", 2)
    monkeypatch.setattr(warm_pool, "tradeable", lambda a: "sandbox" if a["api_key"] == "skip" else None)
    many = [account(f"a{i}") for i in range(100)] + [account("skip")]
    got = warm_pool.targets(many)
    assert got == {hooks.BINANCE_API_BASE: hooks.HTTP_POOL_MAXSIZE - warm_pool.POOL_HEADROOM}


class _FakeSession:
    """Answers every ping after a short wait and records how many were in
    flight at once — the number of connections the pool would have to open."""

    def __init__(self, status: int = 200):
        self.status = status
        self.in_flight = 0
        self.peak = 0
        self.calls: list[str] = []
        self._lock = threading.Lock()

    def get(self, url, timeout=None):  # noqa: ARG002
        with self._lock:
            self.calls.append(url)
            self.in_flight += 1
            self.peak = max(self.peak, self.in_flight)
        time.sleep(0.05)
        with self._lock:
            self.in_flight -= 1

        class _R:
            status_code = self.status

        return _R()


def test_warm_host_fires_every_ping_at_once(monkeypatch):
    fake = _FakeSession()
    monkeypatch.setattr(warm_pool, "get_session", lambda: fake)
    assert warm_pool.warm_host("https://fapi.binance.com", 8) == 8
    assert fake.peak == 8  # all overlapping: 8 connections, not one reused 8 times
    assert set(fake.calls) == {"https://fapi.binance.com/fapi/v1/ping"}


def test_warm_host_counts_only_answers(monkeypatch):
    monkeypatch.setattr(warm_pool, "get_session", lambda: _FakeSession(status=503))
    assert warm_pool.warm_host("https://fapi.binance.com", 3) == 0
    assert warm_pool.warm_host("https://fapi.binance.com", 0) == 0


def test_warm_once_sends_nothing_during_rate_limit_backoff(monkeypatch):
    fake = _FakeSession()
    monkeypatch.setattr(warm_pool, "get_session", lambda: fake)
    monkeypatch.setattr(warm_pool, "rate_limited_until", lambda: time.time() + 60)
    monkeypatch.setattr(warm_pool, "fetch_accounts", lambda exchange=None: [account("m")])
    assert warm_pool.warm_once() == {}
    assert fake.calls == []
    assert warm_pool.warm_status()["skipped"] == "rate-limit backoff"


def test_warm_once_reports_each_host(monkeypatch):
    fake = _FakeSession()
    monkeypatch.setattr(hooks, "WARM_PER_ACCOUNT", 1)
    monkeypatch.setattr(hooks, "WARM_EXTRA", 1)
    monkeypatch.setattr(warm_pool, "get_session", lambda: fake)
    monkeypatch.setattr(warm_pool, "rate_limited_until", lambda: 0.0)
    monkeypatch.setattr(warm_pool, "fetch_accounts", lambda exchange=None: [account("m"), account("c")])
    hosts = warm_pool.warm_once()
    assert hosts[hooks.BINANCE_API_BASE]["target"] == 3
    assert hosts[hooks.BINANCE_API_BASE]["ok"] == 3
    status = warm_pool.warm_status()
    assert status["skipped"] is None and status["last_run"] is not None
    assert status["hosts"][hooks.BINANCE_API_BASE]["ok"] == 3


def test_the_warmer_can_be_switched_off(monkeypatch):
    monkeypatch.setattr(hooks, "WARM_CONNECTIONS", False)
    started = []
    monkeypatch.setattr(warm_pool.threading, "Thread", lambda *a, **k: started.append(1))
    warm_pool.start_connection_warmer(threading.Event())
    assert started == []


@pytest.fixture(autouse=True)
def _reset_status():
    yield
    with warm_pool._status_lock:
        warm_pool._status.update(last_run=None, skipped=None, hosts={})
