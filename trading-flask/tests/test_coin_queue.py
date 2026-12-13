"""One signal at a time per coin, in arrival order (2026-12-13, coin_queue).

Two signals on the same coin used to run side by side: two entries both read
the same open size and both passed the stack cap, and a close could read the
position before the entry ahead of it had filled. Other coins never wait."""

from __future__ import annotations

import threading
import time

import pytest

import binance_abcd.coin_queue as coin_queue
import binance_abcd.hooks as hooks
import binance_abcd.routes.webhook as webhook


def _hold(coin, order, release, entered, timeout=5.0, name=None):
    """A job that takes the coin's turn, records that it got in, and keeps
    the turn until `release` is set."""
    def run():
        with coin_queue.turn(coin, timeout) as waited_ms:
            order.append((name or coin, waited_ms))
            entered.set()
            release.wait(5)
    thread = threading.Thread(target=run, daemon=True)
    thread.start()
    return thread


def _wait_for_line(coin, length, deadline=2.0):
    """Until `length` jobs stand in the coin's line (the first one running)."""
    end = time.monotonic() + deadline
    while time.monotonic() < end:
        with coin_queue._cond:
            line = coin_queue._lines.get(coin.upper())
            if line is not None and len(line) >= length:
                return
        time.sleep(0.005)
    raise AssertionError(f"{coin}: {length} jobs never queued")


def test_same_coin_signals_run_one_after_another_in_arrival_order():
    order: list = []
    gates = [threading.Event() for _ in range(3)]
    entered = [threading.Event() for _ in range(3)]

    first = _hold("LTCUSDT", order, gates[0], entered[0], name="first")
    assert entered[0].wait(2)
    second = _hold("LTCUSDT", order, gates[1], entered[1], name="second")
    _wait_for_line("LTCUSDT", 2)
    third = _hold("LTCUSDT", order, gates[2], entered[2], name="third")
    _wait_for_line("LTCUSDT", 3)

    # Nobody behind the first gets in while it runs.
    assert not entered[1].wait(0.1) and not entered[2].is_set()
    assert coin_queue.status()["waiting"] == {"LTCUSDT": 2}

    gates[0].set()
    assert entered[1].wait(2)
    assert not entered[2].wait(0.1)  # still behind the second
    gates[1].set()
    assert entered[2].wait(2)
    gates[2].set()
    for t in (first, second, third):
        t.join(2)

    assert [name for name, _ in order] == ["first", "second", "third"]
    assert order[0][1] < 1 and order[1][1] >= 50  # the second waited for the first
    assert coin_queue.status()["waited"] == 2
    assert coin_queue._lines == {}  # an empty line is dropped


def test_another_coin_never_waits():
    order: list = []
    release, entered = threading.Event(), threading.Event()
    _hold("LTCUSDT", order, release, entered)
    assert entered.wait(2)

    other_release, other_entered = threading.Event(), threading.Event()
    other_release.set()
    _hold("RENDERUSDT", order, other_release, other_entered).join(2)
    assert other_entered.is_set()
    release.set()


def test_the_coin_is_compared_without_case():
    order: list = []
    release, entered = threading.Event(), threading.Event()
    _hold("ltcusdt", order, release, entered)
    assert entered.wait(2)
    second = threading.Event()
    _hold("LTCUSDT", order, threading.Event(), second)
    assert not second.wait(0.1)
    release.set()
    assert second.wait(2)


def test_a_signal_waiting_too_long_runs_anyway_and_leaves_the_line():
    """Past the wait limit a signal runs out of turn — an order a minute late
    is worse than two signals overlapping. The one behind it keeps waiting for
    the signal still running, not for the one that left."""
    order: list = []
    release, entered = threading.Event(), threading.Event()
    _hold("LTCUSDT", order, release, entered)
    assert entered.wait(2)

    impatient_in = threading.Event()
    _hold("LTCUSDT", order, threading.Event(), impatient_in, timeout=0.1, name="impatient")
    assert impatient_in.wait(2)  # ran without the first finishing

    status = coin_queue.status()
    assert status["out_of_turn"] == 1
    assert status["waiting"] == {}  # it left the line
    release.set()


def test_no_queue_when_the_wait_is_switched_off():
    with coin_queue.turn("LTCUSDT", 0) as waited_ms:
        assert waited_ms == 0.0
        assert coin_queue._lines == {}


def test_a_crash_inside_the_turn_still_hands_it_on():
    with pytest.raises(RuntimeError):
        with coin_queue.turn("LTCUSDT", 5):
            raise RuntimeError("boom")
    assert coin_queue._lines == {}
    with coin_queue.turn("LTCUSDT", 0.2) as waited_ms:
        assert waited_ms < 50


# --- Wired into the trade job ------------------------------------------------------

def test_the_trade_job_runs_inside_the_coins_turn(monkeypatch):
    monkeypatch.setattr(hooks, "COIN_QUEUE_WAIT_SECONDS", 5.0)
    seen = {}

    def fake_job(*args, **kwargs):
        with coin_queue._cond:
            seen["line"] = len(coin_queue._lines.get("LTCUSDT") or ())
        seen["queued_ms"] = kwargs["queued_ms"]
        return {"details": []}

    monkeypatch.setattr(webhook, "_trade_job", fake_job)
    webhook._process_trade_job("BUY", "LTCUSDT", None, None, None)
    assert seen == {"line": 1, "queued_ms": pytest.approx(0, abs=5)}
    assert coin_queue._lines == {}


def test_a_signal_that_waited_says_so_on_each_order(fake_accounts, fake_assets, monkeypatch):
    from test_fanout import _run_job

    real_job = webhook._trade_job
    monkeypatch.setattr(webhook, "_trade_job",
                        lambda *a, **kw: real_job(*a, **(kw | {"queued_ms": 240.0})))
    summary, _, _, _ = _run_job(fake_accounts, fake_assets, received_perf=time.perf_counter())
    filled = [r for r in summary["details"] if r["status"] == "filled"]
    assert filled and all(r["queued_ms"] == 240.0 for r in filled)
    skipped = [r for r in summary["details"] if "order_ms" not in r]
    assert all("queued_ms" not in r for r in skipped)
