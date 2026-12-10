"""A coin can be on for some signal feeds only (owner, 2026-12-10: DEXE and
SANTOS for the sub-master only). The on/off switch is one per coin per venue,
so until then switching a coin off for the master and customers also stopped
the sub-master's own signals on it.

Entries only: an exit never consults the asset row, so a position opened
before the setting changed can always close.
"""

from __future__ import annotations

from unittest.mock import MagicMock, patch

import binance_abcd.assets_api as assets_api
import binance_abcd.exchanges as exchanges
import binance_abcd.notify as notify
import binance_abcd.routes.webhook as webhook


def _account(key: str, name: str, *, feed: str = "main", master: bool = False) -> dict:
    return {
        "api_key": key, "secret_key": f"{key}-secret", "name": name, "uni_id": f"uni-{key}",
        "balance": 900.0, "initial_deposit": 1000.0, "total_deposit": 1000.0,
        "currency_type": "USDT", "demo": False, "enabled": True, "is_master": master, "feed": feed,
    }


MASTER = _account("main", "master", master=True)
ALEX = _account("alex", "BOT ALEX G")
DIMA = _account("dima", "Dima Sub", feed="submaster")
ACCOUNTS = [MASTER, ALEX, DIMA]

SUB_ONLY = {"ticker": "DEXEUSDT", "base_size": 54.0, "max_size": 162.0, "max_increments": 3.0,
            "side": "ALL", "feeds": frozenset({"submaster"})}


def _run(asset: dict | None, *, action: str = "SELL", feed: str | None = "main", positions=None):
    side = "LONG" if action in ("BUY", "EXIT_LONG") else "SHORT"
    check = {"success": True, "positions": positions or [
        {"api_key": a["api_key"], "position_side": side, "position_amt": 0, "entry_price": 1.0} for a in ACCOUNTS
    ]}
    mocks = {}
    with (
        patch.object(webhook, "fetch_accounts", return_value=ACCOUNTS),
        patch.object(webhook, "get_asset", return_value=asset),
        patch.object(exchanges, "BinanceAPI", MagicMock()),
        patch.object(webhook, "handle_entry",
                     side_effect=lambda api, s, sd, q, p: {"result": {"orderId": 1}, "symbol": s,
                                                           "quantity": q, "price": p}) as mocks["entry"],
        patch.object(webhook, "_bump"),
        patch.object(webhook.engine_client, "get_json", return_value=check),
        patch.object(webhook.engine_client, "post_json", return_value={"success": True}),
        patch.object(webhook, "_post_trade_log") as mocks["trade_log"],
        patch.object(webhook, "_main_account_full", return_value=None),
        patch.object(webhook.daily_alerts, "first_today", return_value=True),
        patch.object(notify, "notify_entry"),
        patch.object(notify, "open_exit_batch", return_value=None),
        patch.object(notify, "notify_max_increments"),
        patch.object(notify, "notify_rejected") as mocks["rejected"],
        patch.object(notify, "notify_test_feed"),
        patch.object(notify, "notify_test_feed_rejected") as mocks["private_rejected"],
        patch.object(webhook.stuck_exits, "report"),
    ):
        summary = webhook._process_trade_job(action, "DEXEUSDT", 0.9, None, "VWMA-Reversion", feed=feed)
    return summary, mocks


# --- The asset list -----------------------------------------------------------

def test_the_asset_list_reads_which_feeds_a_coin_is_on_for():
    payload = {"success": True, "assets": [
        {"ticker": "DEXEUSDT", "base_size": 54, "max_increments": 162, "enabled": True, "feeds": ["submaster"]},
        {"ticker": "LTCUSDT", "base_size": 1, "max_increments": 3, "enabled": True, "feeds": None},
        {"ticker": "OLDUSDT", "base_size": 1, "max_increments": 3, "enabled": True},
        {"ticker": "ODDUSDT", "base_size": 1, "max_increments": 3, "enabled": True, "feeds": ["Main", "nobody"]},
        {"ticker": "JUNKUSDT", "base_size": 1, "max_increments": 3, "enabled": True, "feeds": ["nobody"]},
    ]}
    with patch.object(assets_api.engine_client, "get_json", return_value=payload):
        assets_api.invalidate_assets_cache()
        assets = assets_api.fetch_assets(force=True)

    assert assets["DEXEUSDT"]["feeds"] == frozenset({"submaster"})
    # Null, or an API too old to send the key: every feed, exactly as before.
    assert assets["LTCUSDT"]["feeds"] is None
    assert assets["OLDUSDT"]["feeds"] is None
    assert assets_api.feed_allowed(assets["OLDUSDT"], "main")
    # Names are matched loosely; unknown ones are dropped, and a list holding
    # none we know FAILS CLOSED (no feed), never open to every feed.
    assert assets["ODDUSDT"]["feeds"] == frozenset({"main"})
    assert assets["JUNKUSDT"]["feeds"] == frozenset()
    assert not assets_api.feed_allowed(assets["JUNKUSDT"], "main")
    assert not assets_api.feed_allowed(assets["JUNKUSDT"], "submaster")


# --- Entries ------------------------------------------------------------------

def test_a_sub_master_only_coin_refuses_the_main_feeds_entry():
    summary, mocks = _run(SUB_ONLY, feed="main")

    mocks["entry"].assert_not_called()
    assert summary["filled"] == 0
    row = mocks["trade_log"].call_args.args[0]
    assert row["details"] == [] or all(d.get("status") != "filled" for d in row["details"])
    reason = mocks["rejected"].call_args.args[2]
    assert reason == "asset_feed_off"
    hints = mocks["rejected"].call_args.kwargs["hints"]
    assert any("the sub-master only" in h for h in hints)
    # Told once a day, like a coin switched off: a switch doing its job.
    assert mocks["rejected"].call_args.kwargs["daily"] is True


def test_a_sub_master_only_coin_trades_the_sub_masters_own_entry():
    summary, mocks = _run(SUB_ONLY, feed="submaster")

    assert mocks["entry"].call_count == 1
    assert summary["filled"] == 1
    assert {d["account"] for d in summary["details"]} == {"Dima Sub"}
    mocks["rejected"].assert_not_called()
    mocks["private_rejected"].assert_not_called()


def test_a_coin_with_no_feed_list_trades_every_feed_as_before():
    every = {**SUB_ONLY, "feeds": None}
    summary, mocks = _run(every, feed="main")
    assert {d["account"] for d in summary["details"]} == {"master", "BOT ALEX G"}
    assert summary["filled"] == 2


def test_the_main_feeds_exit_still_closes_on_a_sub_master_only_coin():
    """A customer who opened DEXE before it went sub-master only must be able
    to close it: exits never meet the feed list."""
    held = [
        {"api_key": "main", "position_side": "SHORT", "position_amt": -54, "entry_price": 1.0},
        {"api_key": "alex", "position_side": "SHORT", "position_amt": -54, "entry_price": 1.0},
    ]
    with patch.object(webhook, "_run_account",
                      side_effect=lambda account, *a, **k: {"status": "filled", "account": account["name"],
                                                            "uni_id": account["uni_id"],
                                                            "exchange": "binance"}) as run:
        summary, mocks = _run(SUB_ONLY, action="EXIT_SHORT", feed="main", positions=held)
    mocks["rejected"].assert_not_called()
    assert run.call_count == 2


def test_the_hint_names_every_feed_the_coin_is_on_for():
    hint = notify.reject_hint("asset_feed_off", "SANTOSUSDT", "Binance", {"feeds": ["main", "test"]})
    assert "the master &amp; customers and testers only" in hint
    assert "Who trades it" in hint
