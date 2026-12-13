"""Faster orders (2026-12-13): lists kept fresh in the background, one
position-limit read per coin instead of one per account, the signal's own
price instead of a mark read, and each order's time since arrival recorded."""

from __future__ import annotations

import threading
import time
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import patch

import pytest

import binance_abcd.cache as cache_mod
import binance_abcd.cache_warmer as cache_warmer
import binance_abcd.exchange_limit as el
import binance_abcd.hooks as hooks
import binance_abcd.routes.webhook as webhook
from binance_abcd.cache import TTLCache


# --- The list cache ----------------------------------------------------------------

class _Loader:
    def __init__(self, *values):
        self.values = list(values)
        self.calls = 0

    def __call__(self):
        self.calls += 1
        value = self.values.pop(0) if self.values else None
        if isinstance(value, Exception):
            raise value
        return value


def test_refresh_ahead_reloads_shortly_before_expiry():
    loader = _Loader(["a"], ["b"])
    c = TTLCache(90.0, loader)
    assert c.get() == ["a"]
    assert c.refresh_if_due(lead=30.0) is False  # just loaded
    c._loaded_at = time.monotonic() - 61.0  # 29 s before expiry: inside the lead
    assert c.refresh_if_due(lead=30.0) is True
    assert c.get() == ["b"] and loader.calls == 2


def test_refresh_ahead_never_reloads_more_often_than_every_half_ttl():
    loader = _Loader(["a"], ["b"])
    c = TTLCache(90.0, loader)
    c.get()
    c._loaded_at = time.monotonic() - 40.0
    assert c.refresh_if_due(lead=89.0) is False  # lead clamped to 45 s
    assert loader.calls == 1


def test_a_failed_reload_serves_the_last_list_without_waiting_again():
    loader = _Loader(["a"], None, ["b"])
    c = TTLCache(90.0, loader, retry_after=15.0)
    c.get()
    c._loaded_at = time.monotonic() - 100.0  # expired
    assert c.get() == ["a"] and loader.calls == 2  # the reload failed: stale served
    # A signal right after the failure gets the stale list at once — no
    # second wait on an API that just did not answer.
    assert c.get() == ["a"] and loader.calls == 2
    assert c.refresh_if_due() is False and loader.calls == 2
    c._failed_at = time.monotonic() - 16.0  # backoff over
    assert c.get() == ["b"] and loader.calls == 3


def test_with_no_list_yet_a_failure_is_retried_every_time():
    """Backoff only ever serves a list we HAVE; with none, a signal still asks."""
    loader = _Loader(None, ["a"])
    c = TTLCache(90.0, loader, retry_after=15.0)
    assert c.get() is None
    assert c.get() == ["a"] and loader.calls == 2


def test_invalidate_forgets_a_failure_and_wakes_the_warmer():
    loader = _Loader(["a"], None, ["b"])
    c = TTLCache(90.0, loader, retry_after=15.0)
    c.get()
    c._loaded_at = time.monotonic() - 100.0
    c.get()  # failed
    cache_mod.REFRESH_WANTED.clear()
    c.invalidate()
    assert cache_mod.REFRESH_WANTED.is_set()
    assert c.get() == ["b"]  # a pushed change is fetched now, whatever failed before
    cache_mod.REFRESH_WANTED.clear()


def test_a_warmer_pass_refreshes_both_lists_and_never_raises(monkeypatch):
    seen = []
    monkeypatch.setattr(cache_warmer.accounts_api, "refresh_due", lambda lead: seen.append(("accounts", lead)))

    def boom(lead):
        seen.append(("assets", lead))
        raise RuntimeError("api down")

    monkeypatch.setattr(cache_warmer.assets_api, "refresh_due", boom)
    before = cache_warmer.warmer_status()["passes"]
    cache_warmer.refresh_pass()
    assert seen == [("accounts", hooks.CACHE_REFRESH_LEAD), ("assets", hooks.CACHE_REFRESH_LEAD)]
    assert cache_warmer.warmer_status()["passes"] == before + 1


# --- Position limits: one read per coin ---------------------------------------------

BRACKETS = [{"bracket": 1, "initialLeverage": 10, "notionalCap": 10000.0, "notionalFloor": 0.0}]


class _Api:
    base_url = "https://fapi.binance.com"

    def __init__(self, delay=0.0):
        self.delay = delay
        self.bracket_reads = 0
        self.mark_reads = 0
        self._count = threading.Lock()

    def leverage_brackets(self, symbol):
        with self._count:
            self.bracket_reads += 1
        time.sleep(self.delay)
        return BRACKETS

    def mark_price(self, symbol):
        with self._count:
            self.mark_reads += 1
        return 0.40

    def open_amount(self, symbol, side):
        return 0.0


def test_accounts_reaching_the_limit_check_together_share_one_read():
    api = _Api(delay=0.05)
    with ThreadPoolExecutor(max_workers=12) as pool:
        caps = list(pool.map(lambda _: el.cap_usd(api, "SANTOSUSDT", 10), range(12)))
    assert api.bracket_reads == 1
    assert set(caps) == {10000.0}


def test_the_signals_price_is_used_and_the_mark_is_not_read():
    api = _Api()
    el.fit(api, "SANTOSUSDT", "LONG", 10, 0.0, 30000.0, signal_price=0.40)
    assert api.mark_reads == 0


def test_without_a_signal_price_the_mark_is_read_once():
    api = _Api()
    for _ in range(3):
        el.fit(api, "SANTOSUSDT", "LONG", 10, 0.0, 30000.0, signal_price=None)
    assert api.mark_reads == 1


def test_a_mark_already_read_wins_over_the_signals_price():
    api = _Api()
    el.prefetch(api, "SANTOSUSDT", None)  # the console: no price, mark read
    assert el._price(api, "SANTOSUSDT", 0.55) == pytest.approx(0.40)


def test_prefetch_warms_the_brackets_and_skips_the_mark_when_the_signal_has_a_price():
    api = _Api()
    el.prefetch(api, "SANTOSUSDT", 0.40)
    assert (api.bracket_reads, api.mark_reads) == (1, 0)
    el.cap_usd(api, "SANTOSUSDT", 10)
    assert api.bracket_reads == 1  # the fan-out found it ready


def test_prefetch_never_raises():
    class Broken(_Api):
        def leverage_brackets(self, symbol):
            raise RuntimeError("timeout")

    el.prefetch(Broken(), "SANTOSUSDT", None)


def test_testnet_and_mainnet_keep_their_own_limits():
    main, test = _Api(), _Api()
    test.base_url = "https://demo-fapi.binance.com"
    el.cap_usd(main, "SANTOSUSDT", 10)
    el.cap_usd(test, "SANTOSUSDT", 10)
    assert (main.bracket_reads, test.bracket_reads) == (1, 1)


class _Host:
    def __init__(self, base_url):
        self.base_url = base_url

    def leverage_brackets(self, symbol):
        return BRACKETS


def test_the_plan_warms_one_host_once_with_an_account_about_to_trade():
    accounts = [
        {"uni_id": "c1", "demo": False},
        {"uni_id": "blocked", "demo": False, "key_blocked": True},
        {"uni_id": "paused", "demo": False, "exits_only": True},
        {"uni_id": "m", "demo": False, "is_master": True},
        {"uni_id": "d", "demo": True},
    ]
    used = []

    def client_for(account):
        used.append(account["uni_id"])
        return _Host("https://demo-fapi.binance.com" if account.get("demo") else "https://fapi.binance.com")

    with (
        patch.object(webhook, "client_for", side_effect=client_for),
        patch.object(webhook.exchange_limit, "prefetch") as prefetch,
    ):
        for future in webhook._warm_limits(accounts, "LTCUSDT", 80.5):
            future.result()
    assert used[0] == "m"  # the master's key first
    assert "blocked" not in used and "paused" not in used
    hosts = sorted(call.args[0].base_url for call in prefetch.call_args_list)
    assert hosts == ["https://demo-fapi.binance.com", "https://fapi.binance.com"]
    assert {call.args[1:] for call in prefetch.call_args_list} == {("LTCUSDT", 80.5)}


def test_a_venue_without_limits_is_not_warmed():
    class NoLimits:
        base_url = "https://contract.mexc.com"

    with (
        patch.object(webhook, "client_for", return_value=NoLimits()),
        patch.object(webhook.exchange_limit, "prefetch") as prefetch,
    ):
        assert webhook._warm_limits([{"uni_id": "a"}], "LTCUSDT", 80.5) == []
    prefetch.assert_not_called()


# --- Timing -----------------------------------------------------------------------

def test_order_times_cover_the_accounts_that_sent_an_order():
    results = [{"order_ms": 41.2}, {"status": "skipped"}, {"order_ms": 12.5}, {"order_ms": None}]
    assert webhook._order_times(results) == {"first_order_ms": 12.5, "last_order_ms": 41.2}
    assert webhook._order_times([{"status": "skipped"}]) == {}


def test_each_filled_account_records_when_its_order_left(fake_accounts, fake_assets):
    from test_fanout import _run_job

    arrived = time.perf_counter()
    summary, _, _, _ = _run_job(fake_accounts, fake_assets, received_perf=arrived)
    filled = [r for r in summary["details"] if r["status"] == "filled"]
    assert filled and all(isinstance(r.get("order_ms"), float) and r["order_ms"] >= 0 for r in filled)
