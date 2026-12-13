"""What the engine runs with, for Admin → Bot Engine → Settings (2026-12-13).

Read-only: a list of the settings this process loaded at start (hooks.py,
from its .env), grouped the way an admin thinks about them. Until now the
only way to know whether the box trades MEXC, what the minimum deposit is or
how long a retry waits was to log in to the server.

**Never a secret.** Tokens, webhook URLs and chat ids appear only as
`set: true/false` (unit "set"). The env key NAME is given so a developer knows
what to change; the value is never one of the credential keys. A test runs
the payload against every secret in hooks and asserts none appears.

Each item: {key, label, value, unit, env}. Units the page knows: list, bool,
seconds, usd, count, leverage, leverage_list, text, set, rate_map (fractions
per exchange, shown as %).
The website compares a few of them with its own settings (min deposit, fee
rate, report time zone, feeds) and warns where the two disagree.
"""

from __future__ import annotations

from typing import Any

from binance_abcd import hooks


def _item(key: str, label: str, value: Any, unit: str, env: str | None = None) -> dict:
    """`env` names the .env key (default: the key upper-cased); "" = set in
    the code, not the .env."""
    return {
        "key": key, "label": label, "value": value, "unit": unit,
        "env": None if env == "" else f"BINANCE_ABCD_{env or key.upper()}",
    }


def _set(key: str, label: str, value: str, env: str | None = None) -> dict:
    """A credential: whether it is set, never what it is."""
    return _item(key, label, bool(value), "set", env)


def settings() -> dict:
    h = hooks
    groups = [
        {
            "id": "venues",
            "title": "Exchanges and feeds",
            "items": [
                _item("exchanges", "Exchanges the bot trades", list(h.EXCHANGES), "list"),
                _item("test_feed", "Test feed (tester accounts)", h.test_feed_enabled(), "bool",
                      "TEST_WEBHOOK_SECRET"),
                _item("submaster_feed", "Sub-master feed", h.submaster_feed_enabled(), "bool",
                      "SUBMASTER_WEBHOOK_SECRET"),
                _item("position_mode", "Position mode", h.POSITION_MODE, "text"),
                _item("taker_fee_rates", "Exchange fee per side, used for the channel's after-fee %",
                      dict(h.TAKER_FEE_RATES), "rate_map", ""),
            ],
        },
        {
            "id": "trading",
            "title": "Trading rules",
            "items": [
                _item("min_deposit", "Deposit needed before an account may open trades", h.MIN_DEPOSIT, "usd"),
                _item("reference_balance", "Balance that trades one base size", h.REFERENCE_BALANCE, "usd"),
                _item("default_leverage", "Leverage when neither the coin nor the alert sets one",
                      h.DEFAULT_LEVERAGE, "leverage"),
                _item("leverage_fallbacks", "Lower leverage tried when Binance refuses one",
                      list(h.LEVERAGE_FALLBACKS), "leverage_list"),
                _item("coarse_step_tickers", "Coins sized in whole steps", sorted(h.COARSE_STEP_TICKERS), "list"),
                _item("duplicate_signal_seconds", "A repeat of a signal within this is not traded",
                      h.DUPLICATE_SIGNAL_SECONDS, "seconds"),
                _item("arrival_quote", "Note Binance's price when a signal arrives", h.ARRIVAL_QUOTE, "bool"),
            ],
        },
        {
            "id": "speed",
            "title": "Speed",
            "items": [
                _item("dispatch_workers", "Signals handled at once", h.DISPATCH_WORKERS, "count"),
                _item("fanout_workers", "Account orders sent at once", h.FANOUT_WORKERS, "count"),
                _item("warm_connections", "Keep connections to Binance open", h.WARM_CONNECTIONS, "bool"),
                _item("warm_interval_seconds", "…refreshed every", h.WARM_INTERVAL_SECONDS, "seconds"),
                _item("accounts_cache_ttl", "Account list kept for", h.ACCOUNTS_CACHE_TTL, "seconds"),
                _item("cache_refresh_lead", "…reloaded this long before it runs out", h.CACHE_REFRESH_LEAD, "seconds"),
                _item("engine_api_signal_timeout", "Longest wait for the website during a signal",
                      h.ENGINE_API_SIGNAL_TIMEOUT, "seconds"),
                _item("coin_queue_wait_seconds", "Longest wait for the signal ahead on the same coin",
                      h.COIN_QUEUE_WAIT_SECONDS, "seconds"),
                _item("api_timeout", "Longest wait for an exchange answer", h.API_TIMEOUT, "seconds"),
            ],
        },
        {
            "id": "retries",
            "title": "Retries and restarts",
            "items": [
                _item("retry_enabled", "Failed orders are tried again", h.RETRY_ENABLED, "bool"),
                _item("retry_interval_seconds", "…every", h.RETRY_INTERVAL_SECONDS, "seconds"),
                _item("retry_max_attempts", "…at most", h.RETRY_MAX_ATTEMPTS, "count"),
                _item("exit_retry_attempts", "Quick re-tries of an unanswered close", h.EXIT_RETRY_ATTEMPTS, "count"),
                _item("entry_confirm_attempts", "Look-ups of an unanswered entry", h.ENTRY_CONFIRM_ATTEMPTS, "count"),
                _item("shutdown_drain_seconds", "On a stop, signals in progress get up to",
                      h.SHUTDOWN_DRAIN_SECONDS, "seconds"),
                _item("restart_replay_seconds", "After a crash, an unfinished close younger than this runs again",
                      h.RESTART_REPLAY_SECONDS, "seconds"),
            ],
        },
        {
            "id": "pollers",
            "title": "Background reads",
            "items": [
                _item("run_pollers", "Balances, positions and closed trades are read", h.RUN_POLLERS, "bool"),
                _item("balances_fetch_interval", "Balances every", h.BALANCES_FETCH_INTERVAL, "seconds"),
                _item("positions_fetch_interval", "Open positions every", h.POSITIONS_FETCH_INTERVAL, "seconds"),
                _item("past_positions_fetch_interval", "Closed trades and fees every",
                      h.PAST_POSITIONS_FETCH_INTERVAL, "seconds"),
                _item("transfers_fetch_interval", "Deposits and withdrawals every",
                      h.TRANSFERS_FETCH_INTERVAL, "seconds"),
            ],
        },
        {
            "id": "schedules",
            "title": "Recaps and billing",
            "items": [
                _item("report_enabled", "Daily / weekly / monthly recaps", h.REPORT_ENABLED, "bool"),
                _item("report_timezone", "Recap time zone", h.REPORT_TIMEZONE, "text"),
                _item("report_daily_at", "Daily recap at", h.REPORT_DAILY_AT, "text"),
                _item("report_weekly_at", "Weekly recap at", h.REPORT_WEEKLY_AT, "text"),
                _item("report_monthly_at", "Monthly recap at", h.REPORT_MONTHLY_AT, "text"),
                _item("monthly_invoice_enabled", "Monthly invoices", h.MONTHLY_INVOICE_ENABLED, "bool"),
                _item("monthly_invoice_at", "Invoices made at",
                      f"day {h.MONTHLY_INVOICE_DAY}, {h.MONTHLY_INVOICE_AT} {h.MONTHLY_INVOICE_TIMEZONE}", "text",
                      "MONTHLY_INVOICE_AT"),
            ],
        },
        {
            "id": "messages",
            "title": "Messages",
            "items": [
                _item("telegram_enabled", "Telegram", h.TELEGRAM_ENABLED, "bool"),
                _set("telegram_bot_token", "Telegram bot token", h.TELEGRAM_BOT_TOKEN),
                _set("telegram_chat_id", "Public channel", h.TELEGRAM_CHAT_ID),
                _set("telegram_admin_chat_id", "Admin group (ops alerts)", h.TELEGRAM_ADMIN_CHAT_ID),
                _item("discord_enabled", "Discord", h.DISCORD_ENABLED, "bool"),
                _set("discord_webhook_url", "Discord channel", h.DISCORD_WEBHOOK_URL),
                _set("discord_wins_webhook_url", "Discord wins channel", h.DISCORD_WINS_WEBHOOK_URL),
                _item("dev_alerts", "Copy engine errors to the error bot", h.DEV_ALERTS_ENABLED, "bool", "DEV_ALERTS"),
            ],
        },
        {
            "id": "keys",
            "title": "Keys",
            "items": [
                _set("webhook_secret", "TradingView key", h.WEBHOOK_SECRET),
                _set("test_webhook_secret", "Test feed key", h.TEST_WEBHOOK_SECRET),
                _set("submaster_webhook_secret", "Sub-master feed key", h.SUBMASTER_WEBHOOK_SECRET),
                _item("admin_secret_own", "Admin key of its own (not the TradingView key)",
                      not h.ADMIN_SECRET_IS_FALLBACK, "bool", "ADMIN_SECRET"),
                _set("engine_secret", "Key for the website's engine API", h.ENGINE_SECRET),
            ],
        },
    ]
    return {"groups": groups}
