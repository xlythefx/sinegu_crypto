"""The duplicate-signal guard (owner, 2026-12-13: "just don't trade duplicated
signals"). The first copy of a signal trades; a copy arriving within
hooks.DUPLICATE_SIGNAL_SECONDS is answered 200, logged as rejected
`duplicate_signal`, and NOT traded. The suite runs with the guard off
(conftest); every test here turns it on."""

from __future__ import annotations

from unittest.mock import patch

import pytest

import binance_abcd.hooks as hooks
import binance_abcd.notify as notify
import binance_abcd.routes.webhook as webhook

SECRET = "test-webhook-secret"
BUY = {"secret": SECRET, "action": "BUY", "symbol": "LTCUSDT", "price": "80.5", "strategy": "VWMA-Reversion"}


@pytest.fixture(autouse=True)
def _guard_on(monkeypatch):
    monkeypatch.setattr(hooks, "DUPLICATE_SIGNAL_SECONDS", 30.0)


def _post(client, payload, path="/binance_abcd_webhook"):
    with patch.object(webhook._DISPATCH_EXECUTOR, "submit") as submit:
        response = client.post(path, json=payload)
    return response, submit


def _key(action="BUY", ticker="LTCUSDT", strategy="VWMA-Reversion", targets=None, signal_id=None,
         feed="main", exchange="binance"):
    return webhook._signal_key(feed, exchange, action, ticker, strategy, targets, signal_id)


# --- Over HTTP ------------------------------------------------------------------

def test_the_second_copy_is_answered_but_not_traded(client):
    first, first_submit = _post(client, BUY)
    assert first.get_json()["accepted"] is True
    assert first_submit.call_args.args[0] is webhook._process_trade_job

    copy, copy_submit = _post(client, BUY)
    assert copy.status_code == 200  # received fine: never a retry trigger for the sender
    body = copy.get_json()
    assert body["accepted"] is False and body["duplicate"] is True
    assert body["ticker"] == "LTCUSDT" and body["exchange"] == "binance" and body["feed"] == "main"
    assert 0 <= body["seconds_since_first"] < 30
    # Not traded: the only thing dispatched is the report of the copy.
    copy_submit.assert_called_once()
    assert copy_submit.call_args.args[0] is webhook._report_duplicate
    assert copy_submit.call_args.args[1:3] == ("BUY", "LTCUSDT")


def test_a_copy_with_another_price_or_leverage_is_still_a_copy(client):
    _post(client, BUY)
    copy, submit = _post(client, BUY | {"price": "80.7", "leverage": 10})
    assert copy.get_json()["duplicate"] is True
    assert submit.call_args.args[0] is webhook._report_duplicate


def test_the_strategy_name_is_compared_without_case_or_spaces(client):
    _post(client, BUY)
    copy, _ = _post(client, BUY | {"strategy": "  vwma-reversion "})
    assert copy.get_json()["duplicate"] is True


def test_each_copy_with_its_own_signal_id_is_traded(client):
    """The admin console's "increments": N identical payloads, each its own id."""
    for n in range(3):
        response, submit = _post(client, BUY | {"signal_id": f"console-{n}"})
        assert response.get_json()["accepted"] is True
        assert submit.call_args.args[0] is webhook._process_trade_job


def test_the_same_signal_id_twice_is_a_copy(client):
    _post(client, BUY | {"signal_id": "abc"})
    copy, _ = _post(client, BUY | {"signal_id": "abc"})
    assert copy.get_json()["duplicate"] is True


def test_another_coin_action_or_strategy_is_not_a_copy(client):
    _post(client, BUY)
    for other in (
        BUY | {"symbol": "RENDERUSDT"},
        BUY | {"action": "SELL"},
        BUY | {"strategy": "ANN Strategy V3"},
        BUY | {"target_uni_ids": ["uni-1"]},
    ):
        response, submit = _post(client, other)
        assert response.get_json()["accepted"] is True, other
        assert submit.call_args.args[0] is webhook._process_trade_job


def test_another_venue_is_not_a_copy(client, monkeypatch):
    monkeypatch.setattr(hooks, "EXCHANGES", ("binance", "mexc"))
    _post(client, BUY)
    response, submit = _post(client, BUY, path="/mexc_abcd_webhook")
    assert response.get_json()["accepted"] is True
    assert submit.call_args.args[0] is webhook._process_trade_job


def test_a_close_then_a_new_entry_inside_the_window_trades_both(client):
    """BUY → EXIT_LONG → BUY is a new position, not a copy of the first BUY."""
    _post(client, BUY)
    exit_, _ = _post(client, BUY | {"action": "EXIT_LONG"})
    assert exit_.get_json()["accepted"] is True
    again, submit = _post(client, BUY)
    assert again.get_json()["accepted"] is True
    assert submit.call_args.args[0] is webhook._process_trade_job


def test_the_other_sides_close_does_not_reopen_the_window(client):
    _post(client, BUY)
    _post(client, BUY | {"action": "EXIT_SHORT"})
    copy, _ = _post(client, BUY)
    assert copy.get_json()["duplicate"] is True


def test_a_window_of_zero_turns_the_guard_off(client, monkeypatch):
    monkeypatch.setattr(hooks, "DUPLICATE_SIGNAL_SECONDS", 0.0)
    _post(client, BUY)
    again, submit = _post(client, BUY)
    assert again.get_json()["accepted"] is True
    assert submit.call_args.args[0] is webhook._process_trade_job


def test_a_refused_request_is_never_remembered(client):
    """A wrong-secret probe must not be able to block the real signal."""
    bad, submit = _post(client, BUY | {"secret": "nope"})
    assert bad.status_code == 403
    submit.assert_not_called()
    real, submit = _post(client, BUY)
    assert real.get_json()["accepted"] is True


# --- The window ------------------------------------------------------------------

def test_the_window_runs_from_the_copy_that_was_traded():
    key = _key()
    assert webhook._seen_recently(key, now=100.0) is None  # traded
    assert webhook._seen_recently(key, now=120.0) == pytest.approx(20.0)  # dropped
    # 35 s after the TRADED copy: a new signal, even though a copy came 15 s ago.
    assert webhook._seen_recently(key, now=135.0) is None
    assert webhook._seen_recently(key, now=140.0) == pytest.approx(5.0)


def test_the_window_edge():
    key = _key()
    assert webhook._seen_recently(key, now=0.0) is None
    assert webhook._seen_recently(key, now=30.0) == pytest.approx(30.0)
    assert webhook._seen_recently(key, now=30.01 + 30.0) is None


def test_feeds_never_share_a_window():
    assert webhook._seen_recently(_key(feed="main"), now=0.0) is None
    assert webhook._seen_recently(_key(feed="test"), now=1.0) is None
    assert webhook._seen_recently(_key(feed="submaster"), now=2.0) is None


# --- What the copy leaves behind ---------------------------------------------------

def test_the_copy_is_written_to_the_signal_log_as_rejected():
    with (
        patch.object(webhook, "_post_trade_log") as post,
        patch.object(notify, "_send_admin"),
    ):
        webhook._report_duplicate("BUY", "LTCUSDT", 80.5, 25, "VWMA-Reversion", "binance", "main",
                                  {"received_at": "2026-12-13 10:00:00"}, 4.267)
    post.assert_called_once()
    row, exchange = post.call_args.args
    assert exchange == "binance"
    assert row["category"] == "rejected" and row["success"] is False
    assert row["details"] == [{"reason": "duplicate_signal", "exchange": "binance", "seconds_since_first": 4.27}]
    assert row["feed"] == "main" and row["received_at"] == "2026-12-13 10:00:00"
    assert row["filled"] == 0 and row["target_count"] == 0


def test_the_admin_note_is_sent_once_a_day_per_coin():
    sent: list[str] = []
    with (
        patch.object(webhook, "_post_trade_log"),
        patch.object(notify, "_send_admin", side_effect=sent.append),
    ):
        for _ in range(3):
            webhook._report_duplicate("BUY", "LTCUSDT", 80.5, None, None, "binance", "main", {}, 2.0)
        webhook._report_duplicate("SELL", "RENDERUSDT", 1.5, None, None, "binance", "main", {}, 1.0)
    assert len(sent) == 2
    assert "Duplicate signal ignored" in sent[0] and "LTCUSDT" in sent[0] and "Binance" in sent[0]
    assert "2.0 s" in sent[0]
    assert "RENDERUSDT" in sent[1]


def test_a_private_feeds_note_goes_to_the_private_chat_with_its_banner():
    with (
        patch.object(webhook, "_post_trade_log"),
        patch.object(notify, "_send_admin") as admin,
        patch.object(notify, "_send_private") as private,
    ):
        webhook._report_duplicate("BUY", "LTCUSDT", 80.5, None, None, "binance", "submaster", {}, 3.0)
    admin.assert_not_called()
    private.assert_called_once()
    text = private.call_args.args[0]
    assert text.startswith(notify._feed_banner("submaster"))
    assert "Duplicate signal ignored" in text


def test_reporting_a_copy_never_raises():
    with patch.object(webhook, "_post_trade_log", side_effect=RuntimeError("boom")):
        webhook._report_duplicate("BUY", "LTCUSDT", 80.5, None, None, "binance", "main", {}, 1.0)
