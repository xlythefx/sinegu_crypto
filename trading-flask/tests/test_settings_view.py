"""GET /admin/settings (2026-12-13): what the engine runs with, for the
read-only Settings card on Admin → Bot Engine. Credentials are set / not set,
never a value — the payload is checked against every secret in hooks."""

from __future__ import annotations

import json

from binance_abcd import hooks
from binance_abcd.settings_view import settings

SECRET = "test-webhook-secret"


def _items():
    return {i["key"]: i for g in settings()["groups"] for i in g["items"]}


def test_the_route_needs_the_admin_key(client):
    assert client.get("/admin/settings").status_code == 403
    assert client.get("/admin/settings", headers={"X-Admin-Secret": "wrong"}).status_code == 403
    response = client.get("/admin/settings", headers={"X-Admin-Secret": SECRET})
    assert response.status_code == 200
    body = response.get_json()
    assert body["success"] is True
    assert body["started_at"]
    assert {g["id"] for g in body["groups"]} >= {"venues", "trading", "speed", "retries", "messages", "keys"}


def test_values_come_from_what_the_process_loaded(monkeypatch):
    monkeypatch.setattr(hooks, "MIN_DEPOSIT", 750.0)
    monkeypatch.setattr(hooks, "EXCHANGES", ("binance", "mexc"))
    monkeypatch.setattr(hooks, "RETRY_ENABLED", False)
    items = _items()
    assert items["min_deposit"] == {
        "key": "min_deposit", "label": items["min_deposit"]["label"], "value": 750.0, "unit": "usd",
        "env": "BINANCE_ABCD_MIN_DEPOSIT",
    }
    assert items["exchanges"]["value"] == ["binance", "mexc"]
    assert items["retry_enabled"]["value"] is False
    # A constant in the code names no .env key.
    assert items["taker_fee_rates"]["env"] is None
    assert items["taker_fee_rates"]["value"]["binance"] == hooks.TAKER_FEE_RATES["binance"]


def test_no_secret_value_ever_appears(monkeypatch):
    secrets = {
        "WEBHOOK_SECRET": "whsec-main-123456",
        "TEST_WEBHOOK_SECRET": "whsec-test-123456",
        "SUBMASTER_WEBHOOK_SECRET": "whsec-sub-123456",
        "ADMIN_SECRET": "admin-own-123456",
        "ENGINE_SECRET": "engine-123456",
        "TELEGRAM_BOT_TOKEN": "123456:bot-token-abcdef",
        "TELEGRAM_CHAT_ID": "-1003995568293",
        "TELEGRAM_ADMIN_CHAT_ID": "-100555666777",
        "DISCORD_WEBHOOK_URL": "https://discord.com/api/webhooks/1/token-abc",
        "DISCORD_WINS_WEBHOOK_URL": "https://discord.com/api/webhooks/2/token-def",
    }
    for name, value in secrets.items():
        monkeypatch.setattr(hooks, name, value)
    text = json.dumps(settings())
    for value in secrets.values():
        assert value not in text
    items = _items()
    assert items["telegram_bot_token"]["value"] is True
    assert items["telegram_admin_chat_id"]["unit"] == "set"


def test_a_missing_credential_reads_not_set(monkeypatch):
    monkeypatch.setattr(hooks, "TELEGRAM_ADMIN_CHAT_ID", "")
    monkeypatch.setattr(hooks, "ADMIN_SECRET_IS_FALLBACK", True)
    items = _items()
    assert items["telegram_admin_chat_id"]["value"] is False
    assert items["admin_secret_own"]["value"] is False
