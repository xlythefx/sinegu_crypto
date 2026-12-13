"""Binance's book price when a signal arrives (arrival_quote, 2026-12-13).

Admin → Execution quality compares every fill with the book at the moment
the signal reached us, to tell the market moving while the alert was on its
way (TradingView's delay) apart from the market moving while our orders went
out. The read must never slow an order and never cost a row.
"""

from __future__ import annotations

import threading
import time
from concurrent.futures import Future
from unittest.mock import MagicMock, patch

import pytest

import binance_abcd.arrival_quote as arrival_quote
import binance_abcd.routes.webhook as webhook
from binance_abcd import hooks

SECRET = "test-webhook-secret"


def _session(status=200, body=None, exc=None):
    session = MagicMock()
    if exc is not None:
        session.get.side_effect = exc
    else:
        response = MagicMock(status_code=status)
        response.json.return_value = body if body is not None else {"bidPrice": "80.10", "askPrice": "80.12"}
        session.get.return_value = response
    return session


def test_a_good_answer_gives_bid_ask_and_when_it_was_read():
    session = _session()
    t0 = time.perf_counter()
    with patch.object(arrival_quote, "get_session", return_value=session):
        quote = arrival_quote.read("ltcusdt", t0)
    assert quote["arrival_bid"] == 80.10
    assert quote["arrival_ask"] == 80.12
    assert 0 <= quote["arrival_quote_ms"] < 1000
    url = session.get.call_args.args[0]
    assert url == hooks.BINANCE_API_BASE + "/fapi/v1/ticker/bookTicker"
    assert session.get.call_args.kwargs["params"] == {"symbol": "LTCUSDT"}


@pytest.mark.parametrize("kwargs", [
    {"status": 400, "body": {"code": -1121, "msg": "Invalid symbol."}},
    {"body": {"bidPrice": "0", "askPrice": "80"}},
    {"body": {"bidPrice": "81", "askPrice": "80"}},
    {"body": {"bidPrice": "nan", "askPrice": "80"}},
    {"body": {"price": "80"}},
    {"exc": TimeoutError("slow")},
])
def test_a_bad_or_missing_answer_is_no_quote(kwargs):
    with patch.object(arrival_quote, "get_session", return_value=_session(**kwargs)):
        assert arrival_quote.read("LTCUSDT", time.perf_counter()) is None


def test_no_quote_when_off_on_another_venue_or_rate_limited(monkeypatch):
    monkeypatch.setattr(hooks, "ARRIVAL_QUOTE", False)
    assert arrival_quote.start("binance", "LTCUSDT", time.perf_counter()) is None
    monkeypatch.setattr(hooks, "ARRIVAL_QUOTE", True)
    assert arrival_quote.start("mexc", "LTCUSDT", time.perf_counter()) is None
    with patch.object(arrival_quote, "rate_limited_until", return_value=time.time() + 60):
        assert arrival_quote.start("binance", "LTCUSDT", time.perf_counter()) is None


def test_the_row_waits_for_the_quote_but_no_thread_does():
    """The post is handed on when the quote lands; until then nothing blocks."""
    quote: Future = Future()
    posted = []
    arrival_quote.when_ready(quote, posted.append)
    assert posted == []
    assert arrival_quote.fields_now(quote) == {}
    quote.set_result({"arrival_bid": 1.0, "arrival_ask": 1.1, "arrival_quote_ms": 40.0})
    assert posted == [{"arrival_bid": 1.0, "arrival_ask": 1.1, "arrival_quote_ms": 40.0}]
    assert arrival_quote.fields_now(quote)["arrival_bid"] == 1.0


def test_a_failed_quote_still_posts_the_row():
    quote: Future = Future()
    posted = []
    arrival_quote.when_ready(quote, posted.append)
    quote.set_exception(RuntimeError("boom"))
    assert posted == [{}]
    arrival_quote.when_ready(None, posted.append)
    assert posted == [{}, {}]


def test_the_webhook_starts_the_quote_and_hands_it_to_the_job(client, monkeypatch):
    monkeypatch.setattr(hooks, "ARRIVAL_QUOTE", True)
    with (
        patch.object(arrival_quote, "get_session", return_value=_session()),
        patch.object(webhook._DISPATCH_EXECUTOR, "submit") as submit,
    ):
        response = client.post("/binance_abcd_webhook", json={"secret": SECRET, "action": "BUY", "symbol": "LTCUSDT"})
        assert response.status_code == 200
        quote = submit.call_args.kwargs["arrival"]
        assert quote.result(timeout=5)["arrival_ask"] == 80.12


def test_the_trade_log_row_carries_the_book_price():
    quote: Future = Future()
    quote.set_result({"arrival_bid": 80.1, "arrival_ask": 80.12, "arrival_quote_ms": 35.5})
    sent = threading.Event()
    rows = []

    def capture(path, payload, exchange=None):
        rows.append(payload)
        sent.set()

    with (
        patch.object(webhook, "get_asset", return_value=None),
        patch.object(webhook.engine_client, "post_json", side_effect=capture),
        patch.object(webhook, "_append_trade_log") as local,
        patch.object(webhook.notify, "notify_rejected"),
    ):
        webhook._process_trade_job("BUY", "NOPEUSDT", None, None, None, arrival=quote)
        assert sent.wait(5)
    assert rows[0]["arrival_bid"] == 80.1
    assert rows[0]["arrival_ask"] == 80.12
    assert rows[0]["arrival_quote_ms"] == 35.5
    assert local.call_args.args[0]["arrival_ask"] == 80.12


def test_a_job_without_a_quote_posts_none_of_its_fields():
    sent = threading.Event()
    rows = []

    def capture(path, payload, exchange=None):
        rows.append(payload)
        sent.set()

    with (
        patch.object(webhook, "get_asset", return_value=None),
        patch.object(webhook.engine_client, "post_json", side_effect=capture),
        patch.object(webhook, "_append_trade_log"),
        patch.object(webhook.notify, "notify_rejected"),
    ):
        webhook._process_trade_job("BUY", "NOPEUSDT", None, None, None)
        assert sent.wait(5)
    assert "arrival_bid" not in rows[0]
