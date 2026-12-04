"""An entry the exchange never answered is LOOKED UP before it is called failed.

Prod, 3 Dec 2026 12:15 UTC: a RENDERUSDT buy for one customer came back
"Read timed out (read timeout=15.0)". The engine logged it failed, the admin
chat read "ENTRY REJECTED — order not placed", and the entry's bookkeeping (the
position row, the balance it was sized on) was skipped. An hour later the exit
closed TWO entries on that account: the order had filled.

Entries are never re-placed blind (one signal would become two positions), so
the fix is a look-up by the id we now give every entry order — and three
answers kept apart: filled (a fill), no such order (not placed) and a look-up
that failed (unknown, never read as "not placed").
"""

from __future__ import annotations

from unittest.mock import MagicMock, patch

import pytest
import requests

import binance_abcd.exchanges as exchanges
import binance_abcd.routes.webhook as webhook
import binance_abcd.trading_handler as trading_handler
from binance_abcd import notify
from binance_abcd.binance_adapter import BinanceAdapter
from binance_abcd.binance_api import ORDER_DOES_NOT_EXIST, BinanceAPI
from binance_abcd.bybit_adapter import BybitAdapter
from binance_abcd.mexc_adapter import MexcAdapter

# What the 3 Dec order call returned: no response at all.
_TIMEOUT = {
    "_error": True,
    "message": "HTTPSConnectionPool(host='fapi.binance.com', port=443): Read timed out. (read timeout=15.0)",
    "response": "",
    "http_status": None,
    "rate_limited": False,
    "transient": True,
}
_MARGIN_REFUSED = {
    "_error": True,
    "message": "400 Client Error: Bad Request for url: https://fapi.binance.com/fapi/v1/order",
    "response": '{"code":-2019,"msg":"Margin is insufficient."}',
    "http_status": 400,
    "rate_limited": False,
    "transient": False,
}
_BACKOFF = {"_error": True, "rate_limited": True, "message": "Binance rate-limit backoff in effect",
            "response": "", "http_status": 429}
_FILLED = {"orderId": 77, "status": "FILLED", "executedQty": "120", "avgPrice": "1.19300", "clientOrderId": "x"}


@pytest.fixture(autouse=True)
def _no_sleep(monkeypatch):
    """No real waiting — the back-off is held in the fan-out worker."""
    monkeypatch.setattr(trading_handler, "ENTRY_CONFIRM_ATTEMPTS", 3)
    monkeypatch.setattr(trading_handler, "ENTRY_CONFIRM_SECONDS", 0.0)


def _api(order_answer: dict, lookups: list | None = None) -> MagicMock:
    """A BinanceAPI stand-in. `lookups` = one (order dict | None, Binance code)
    per GET /fapi/v1/order, the code landing in last_read_code as the real
    client sets it."""
    api = MagicMock(name="BinanceAPI")
    api.api_key = "k"
    api.place_market_order.return_value = order_answer
    answers = iter(lookups or [])

    def get_order(symbol, client_order_id):
        order, code = next(answers)
        api.last_read_code = code
        return order

    api.get_order.side_effect = get_order
    return api


def _entry(api: MagicMock, quantity: float = 120.0):
    with patch.object(trading_handler, "ensure_position_mode", return_value=None):
        return trading_handler.handle_entry(BinanceAdapter(api), "RENDERUSDT", "BUY", quantity, 1.19)


def _sent_id(api: MagicMock) -> str:
    return api.place_market_order.call_args.kwargs["client_order_id"]


# --- The order carries our id -------------------------------------------------

def test_every_entry_order_carries_our_own_id():
    api = _api({"orderId": 1, "avgPrice": "1.19"})
    result = _entry(api)

    order_id = _sent_id(api)
    assert order_id.startswith("pa-e-") and len(order_id) <= 36  # Binance's limit
    assert result["result"] == {"orderId": 1, "avgPrice": "1.19"}
    assert "confirmed_late" not in result
    api.get_order.assert_not_called()  # an answered order is never looked up


def test_each_entry_gets_a_different_id():
    assert len({trading_handler.new_entry_order_id() for _ in range(200)}) == 200


def test_the_id_is_sent_to_binance_as_newClientOrderId():
    api = BinanceAPI("k", "s", base_url="https://fapi.test")
    with patch.object(api, "get_step_size", return_value=None), \
         patch.object(api, "_request_post", return_value={"orderId": 1}) as post:
        api.place_market_order("RENDERUSDT", "BUY", 120, client_order_id="pa-e-abc")
        assert post.call_args.args[1]["newClientOrderId"] == "pa-e-abc"

        api.place_market_order("RENDERUSDT", "SELL", 120, reduce_only=True)  # exits: no id
        assert "newClientOrderId" not in post.call_args.args[1]


# --- The 3 Dec case: timed out, had filled --------------------------------------

def test_a_timed_out_entry_that_filled_is_a_fill():
    api = _api(_TIMEOUT, [(_FILLED, None)])
    result = _entry(api)

    assert result["confirmed_late"] is True
    assert result["result"] is _FILLED          # avgPrice + orderId for the fill path
    assert result["quantity"] == 120.0           # what Binance says executed
    assert "timed out" in result["late_error"].lower()
    # Looked up under the very id the order was sent with.
    assert api.get_order.call_args.args[1] == _sent_id(api)


def test_an_order_indexed_late_is_still_found():
    """Right after a timeout the order may not be queryable yet: "no such order"
    is only believed when it is still the answer at the end."""
    missing = (None, ORDER_DOES_NOT_EXIST)
    api = _api(_TIMEOUT, [missing, missing, (_FILLED, None)])
    result = _entry(api)

    assert result["confirmed_late"] is True
    assert api.get_order.call_count == 3


def test_a_partial_fill_is_a_fill_of_what_executed():
    expired = {"orderId": 9, "status": "EXPIRED", "executedQty": "60", "avgPrice": "1.19"}
    result = _entry(_api(_TIMEOUT, [(expired, None)]))

    assert result["confirmed_late"] is True
    assert result["quantity"] == 60.0


def test_an_order_still_working_is_asked_about_again():
    working = {"orderId": 9, "status": "NEW", "executedQty": "0"}
    api = _api(_TIMEOUT, [(working, None), (_FILLED, None)])
    result = _entry(api)

    assert result["confirmed_late"] is True
    assert api.get_order.call_count == 2


# --- Not placed, and unknown -----------------------------------------------------

def test_no_such_order_at_every_look_is_not_placed():
    missing = (None, ORDER_DOES_NOT_EXIST)
    api = _api(_TIMEOUT, [missing, missing, missing])
    result = _entry(api)

    assert result["result"] is None
    assert result["entry_check"] == trading_handler.ENTRY_NOT_PLACED
    assert "the order was NOT placed" in result["error"]
    assert "timed out" in result["error"]  # Binance's own words stay first
    assert api.get_order.call_count == 3


def test_an_order_that_ended_unfilled_is_not_placed():
    expired = {"orderId": 9, "status": "EXPIRED", "executedQty": "0"}
    api = _api(_TIMEOUT, [(expired, None)])
    result = _entry(api)

    assert result["entry_check"] == trading_handler.ENTRY_NOT_PLACED
    assert api.get_order.call_count == 1  # a finished order will not change


def test_a_failed_look_up_is_unknown_never_not_placed():
    unreadable = (None, None)  # e.g. the look-up timed out too
    result = _entry(_api(_TIMEOUT, [unreadable] * 3))

    assert result["entry_check"] == trading_handler.ENTRY_UNKNOWN
    assert "could not check with the exchange" in result["error"]
    assert "NOT placed" not in result["error"]


def test_the_appended_words_keep_the_signal_log_category():
    """SignalHealth::classify files a failure by words: "balance" / "margin"
    would turn a timeout into "Not enough margin", "api key" into a key fault."""
    for text in trading_handler._CHECK_TEXT.values():
        lowered = text.lower()
        for word in ("balance", "margin", "insufficient", "api key", "api-key", "permission"):
            assert word not in lowered, (word, text)


# --- What is never looked up -----------------------------------------------------

def test_a_refusal_is_reported_as_before():
    api = _api(_MARGIN_REFUSED)
    result = _entry(api)

    api.get_order.assert_not_called()
    assert "entry_check" not in result
    assert "-2019" in result["error"]


def test_a_rate_limit_backoff_is_never_looked_up():
    """Nothing was sent: there is no order to find."""
    api = _api(_BACKOFF)
    result = _entry(api)

    api.get_order.assert_not_called()
    assert result["rate_limited"] is True


def test_a_venue_without_look_up_keeps_the_old_behaviour():
    assert BinanceAdapter.ORDER_LOOKUP is True
    assert MexcAdapter.ORDER_LOOKUP is False
    assert BybitAdapter.ORDER_LOOKUP is False

    class _NoLookup:
        exchange = "mexc"
        ORDER_LOOKUP = False

        def place_market_entry(self, ticker, side, coins, client_order_id=None):
            return dict(_TIMEOUT)

        def not_listed(self, ticker):
            return None

        def find_order(self, *args):
            raise AssertionError("must not look up")

    with patch.object(trading_handler, "ensure_position_mode", return_value=None):
        result = trading_handler.handle_entry(_NoLookup(), "LTCUSDT", "BUY", 1.0, 100.0)
    assert "entry_check" not in result
    assert result["error"] == trading_handler._failure_dict(_TIMEOUT, "LTCUSDT")["error"]


# --- Binance's two kinds of "None" -----------------------------------------------

def test_get_order_tells_no_such_order_from_a_failed_read():
    api = BinanceAPI("k", "s", base_url="https://fapi.test")

    response = MagicMock(status_code=400, text='{"code":-2013,"msg":"Order does not exist."}', headers={})
    response.raise_for_status.side_effect = requests.HTTPError("bad", response=response)
    with patch("binance_abcd.binance_api.get_session") as session:
        session.return_value.get.return_value = response
        assert api.get_order("RENDERUSDT", "pa-e-abc") is None
    assert api.last_read_code == ORDER_DOES_NOT_EXIST

    with patch("binance_abcd.binance_api.get_session") as session:
        session.return_value.get.return_value = response
        assert BinanceAdapter(api).find_order("RENDERUSDT", "pa-e-abc") == {"found": False}

    with patch("binance_abcd.binance_api.get_session") as session:
        session.return_value.get.side_effect = requests.Timeout("Read timed out")
        assert BinanceAdapter(api).find_order("RENDERUSDT", "pa-e-abc") is None
    assert api.last_read_code is None


def test_find_order_reads_the_order_in_the_core_vocabulary():
    api = MagicMock(name="BinanceAPI")
    api.get_order.return_value = _FILLED
    found = BinanceAdapter(api).find_order("renderusdt", "pa-e-abc")

    api.get_order.assert_called_once_with("RENDERUSDT", "pa-e-abc")
    assert found == {"found": True, "status": "FILLED", "executed_qty": 120.0, "order": _FILLED}


# --- Through the fan-out -----------------------------------------------------------

def _run(fake_accounts, fake_assets, entry):
    def _fake_api(api_key, secret_key, base_url=None):
        instance = MagicMock(name=f"BinanceAPI({api_key})")
        instance.api_key = api_key
        instance.base_url = base_url
        return instance

    with (
        patch.object(webhook, "fetch_accounts", return_value=fake_accounts),
        patch.object(webhook, "get_asset", side_effect=lambda t, *a, **k: fake_assets.get(t.upper())),
        patch.object(exchanges, "BinanceAPI", side_effect=_fake_api),
        patch.object(webhook, "handle_entry", side_effect=entry),
        patch.object(webhook.engine_client, "get_json", return_value={"success": True, "positions": []}),
        patch.object(webhook.engine_client, "post_json", return_value={"success": True}) as post_json,
        patch.object(webhook.engine_client, "delete_json", return_value={"success": True}),
    ):
        summary = webhook._process_trade_job("BUY", "BTCUSDT", 100.0, None, "strat")
    return summary, post_json


def test_a_late_confirmed_entry_is_recorded_as_a_fill(fake_accounts, fake_assets):
    def entry(api, symbol, side, quantity, price):
        result = {"result": {"orderId": 5, "avgPrice": "101.5"}, "symbol": symbol,
                  "quantity": quantity, "price": price}
        if api.api_key == "live-key-1":
            result |= {"confirmed_late": True, "late_error": "Read timed out. (read timeout=15.0)"}
        return result

    summary, post_json = _run(fake_accounts, fake_assets, entry)

    assert summary["filled"] == 3 and summary["failed"] == 0
    late = next(r for r in summary["details"] if r["account"] == "Live One")
    assert late["status"] == "filled"
    assert late["confirmed_late"] is True
    assert late["fill_price"] == 101.5
    others = [r for r in summary["details"] if r["account"] != "Live One"]
    assert not any("confirmed_late" in r for r in others)
    # The entry's tag (the balance it was sized on) is written like any fill —
    # the bookkeeping the 3 Dec entry missed.
    tagged = [c.args[1]["api_key"] for c in post_json.call_args_list if c.args[0] == "open-strategies"]
    assert "live-key-1" in tagged


def test_a_partial_late_fill_records_what_executed(fake_accounts, fake_assets):
    def entry(api, symbol, side, quantity, price):
        if api.api_key == "live-key-1":
            return {"result": {"orderId": 5, "avgPrice": "101"}, "symbol": symbol,
                    "quantity": quantity / 2, "price": price, "confirmed_late": True, "late_error": "timed out"}
        return {"result": {"orderId": 5}, "symbol": symbol, "quantity": quantity, "price": price}

    summary, _ = _run(fake_accounts, fake_assets, entry)
    late = next(r for r in summary["details"] if r["account"] == "Live One")
    assert late["quantity"] == pytest.approx(late["sizing"]["quantity"] / 2)
    assert late["sizing"]["quantity_filled"] == late["quantity"]


def test_an_unconfirmed_entry_says_what_the_look_up_found(fake_accounts, fake_assets):
    def entry(api, symbol, side, quantity, price):
        if api.api_key == "live-key-1":
            return {"result": None, "symbol": symbol, "transient": True, "rate_limited": False,
                    "entry_check": "unknown",
                    "error": "Read timed out — could not check with the exchange whether it went through: "
                             "look at this account on the exchange"}
        return {"result": {"orderId": 5}, "symbol": symbol, "quantity": quantity, "price": price}

    summary, _ = _run(fake_accounts, fake_assets, entry)
    failed = next(r for r in summary["details"] if r["account"] == "Live One")
    assert failed["status"] == "failed"
    assert failed["entry_check"] == "unknown"
    assert failed["retryable"] is False  # an entry is never replayed blind


def test_the_admin_alert_no_longer_claims_not_placed(monkeypatch):
    sent: list[str] = []
    monkeypatch.setattr(notify, "_send_admin", sent.append)
    notify.notify_account_failures(
        "BUY", "RENDERUSDT",
        [("BOT ALEX G", "Read timed out — could not check with the exchange whether it went through", "binance")],
    )
    text = sent[0]
    assert "ENTRY FAILED" in text
    assert "order not placed" not in text and "ENTRY REJECTED" not in text
    assert "could not check with the exchange" in text


def test_a_private_feed_line_says_a_fill_was_confirmed_late():
    line = notify._test_result_line("Dima", {"status": "filled", "quantity": 120, "confirmed_late": True})
    assert "filled 120" in line and "confirmed after a slow reply" in line
