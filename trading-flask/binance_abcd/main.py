"""BINANCE_ABCD engine entry point — `python -m binance_abcd.main`.

One process runs everything: the Flask app (served by waitress — a production
WSGI server that works identically on the Windows dev box and the Ubuntu VPS;
gunicorn is Linux-only and Flask's dev server is not production grade) plus
the pollers as daemon threads (RUN_POLLERS gates them for dev).
"""

from __future__ import annotations

import logging
import signal
import threading
import time

from flask import Flask, jsonify

from binance_abcd import coin_queue, hooks, notify, restart_safety, state_file
from binance_abcd.accounts_api import accounts_cache_age, fetch_accounts
from binance_abcd.assets_api import assets_cache_age, fetch_assets
from binance_abcd.cache_warmer import start_cache_warmer, warmer_status
from binance_abcd.binance_api import (
    mark_position_mode_verified,
    rate_limited_until,
    set_rate_limit_alert_hook,
)
from binance_abcd.exchange_api import mode_key, want_hedge
from binance_abcd.exchanges import client_for, enabled as enabled_exchanges, exchange_of, label, tradeable
from binance_abcd.monthly_invoices import monthly_invoices_status, start_monthly_invoices
from binance_abcd.reports import reports_status, start_reporter
from binance_abcd.retry_queue import queue_depth, start_retry_queue
from binance_abcd.routes.admin import admin_bp
from binance_abcd.routes.webhook import (
    metrics_snapshot,
    rerun_after_restart,
    restore_recent_signals,
    webhook_bp,
    webhook_catalogue,
)
from binance_abcd.warm_pool import start_connection_warmer, warm_status

log = logging.getLogger(__name__)

_shutdown = threading.Event()
_pollers_running: list[str] = []


def create_app() -> Flask:
    app = Flask(__name__)
    # No CORS, on purpose: nothing in a browser ever calls the engine.
    # TradingView posts server-to-server, nginx proxies only the webhook
    # paths, and the API reaches /admin/* over loopback. A wildcard CORS
    # header would only invite a page somewhere to try.
    app.register_blueprint(webhook_bp)
    app.register_blueprint(admin_bp)

    @app.route("/health")
    def health():
        return jsonify({
            "status": "ok",
            "service": hooks.SERVICE_NAME,
            "accounts_cache_age": accounts_cache_age(),
            "assets_cache_age": assets_cache_age(),
            "exchanges": {
                ex: {"accounts_cache_age": accounts_cache_age(ex), "assets_cache_age": assets_cache_age(ex)}
                for ex in enabled_exchanges()
            },
            "metrics": metrics_snapshot(),
            "retry_queue_depth": queue_depth(),
            "rate_limited_until": rate_limited_until() or None,
            "pollers": list(_pollers_running),
            "reports": reports_status(),
            "monthly_invoices": monthly_invoices_status(),
            # Ready connections to Binance (warm_pool): target and answered per host.
            "warm_connections": warm_status(),
            # Account + coin lists reloaded in the background (cache_warmer).
            "list_refresh": warmer_status(),
            # One signal at a time per coin (coin_queue): coins with a signal
            # waiting, how many waited, how many ran out of turn.
            "coin_queue": coin_queue.status(),
            # Signals accepted and not finished; jobs running (restart_safety).
            "in_flight": restart_safety.status(),
            # The test feed (hooks.FEEDS) and every path this engine answers,
            # for the admin Webhooks page. Paths and an on/off flag only —
            # never a secret.
            "test_feed": {"enabled": hooks.test_feed_enabled()},
            "submaster_feed": {"enabled": hooks.submaster_feed_enabled()},
            "webhooks": webhook_catalogue(),
        })

    return app


def _mask(key: str) -> str:
    return f"{key[:6]}...{key[-4:]}" if len(key) > 12 else "***"


def startup_checks() -> tuple[dict[str, int], dict[str, int]]:
    """Print accounts/assets, sync position mode per account (seeds the
    verified cache so the trade path never re-checks). Returns the per-venue
    (accounts, assets) counts, keyed by label, for the Telegram startup ping."""
    accounts = fetch_accounts(force=True)
    log.info("accounts enabled for trading: %d (%s)", len(accounts), ", ".join(enabled_exchanges()))
    account_counts: dict[str, int] = {label(ex): 0 for ex in enabled_exchanges()}
    for account in accounts:
        untradeable = tradeable(account)
        if not untradeable:
            account_counts[label(exchange_of(account))] += 1
        log.info(
            "  %-8s %-24s %s balance=%-10s %s",
            label(exchange_of(account)),
            account.get("name"),
            _mask(account.get("api_key", "")),
            account.get("balance"),
            f"SKIPPED ({untradeable})" if untradeable else ("DEMO/testnet" if account.get("demo") else "LIVE"),
        )

    if hooks.SYNC_POSITION_MODE_ON_STARTUP:
        for account in accounts:
            if tradeable(account):
                continue
            api = client_for(account)
            ok, err = api.ensure_position_mode_matches(want_hedge())
            if ok:
                mark_position_mode_verified(mode_key(api))
            else:
                log.warning("position mode NOT aligned for %s: %s", account.get("name"), err)

    asset_counts: dict[str, int] = {}
    for ex in enabled_exchanges():
        assets = fetch_assets(force=True, exchange=ex)
        asset_counts[label(ex)] = len(assets)
        log.info("[%s] assets enabled: %s", ex, ", ".join(sorted(assets)) or "(none)")
    return account_counts, asset_counts


def _poller_loop(name: str, fetch_fn, interval: float, start_delay: float = 0.0) -> None:
    """Run fetch_fn every interval; log failure transitions and recoveries.

    `start_delay` staggers the first tick so the pollers don't all fire on the
    same second. They share one IP's Binance weight budget, and intervals of
    300/300/600 realign on every multiple — spreading the starts turns one tall
    burst into a few short ones without changing how often anything runs.
    """
    failing = False
    _pollers_running.append(name)
    if start_delay > 0 and _shutdown.wait(start_delay):
        _pollers_running.remove(name)
        return
    while not _shutdown.is_set():
        try:
            fetch_fn()
            if failing:
                log.info("[%s] recovered", name)
                failing = False
        except Exception as exc:  # noqa: BLE001 - a poller must never die
            if not failing:
                log.exception("[%s] failing", name)
                notify.notify_error(f"poller '{name}' failing", str(exc))
                failing = True
        if _shutdown.wait(interval):
            break
    try:
        _pollers_running.remove(name)
    except ValueError:
        pass


def start_pollers() -> None:
    from binance_abcd.fetch_balances import fetch_and_save as balances
    from binance_abcd.fetch_past_positions import fetch_and_save as past_positions
    from binance_abcd.fetch_positions import fetch_and_save as positions
    from binance_abcd.fetch_transfers import fetch_and_save as transfers

    jobs = [
        ("balances", balances, hooks.BALANCES_FETCH_INTERVAL),
        ("positions", positions, hooks.POSITIONS_FETCH_INTERVAL),
        ("transfers", transfers, hooks.TRANSFERS_FETCH_INTERVAL),
        ("past-positions", past_positions, hooks.PAST_POSITIONS_FETCH_INTERVAL),
    ]
    if "mexc" in enabled_exchanges():
        # MEXC's closes + fee receipts come from its own order/deal history —
        # a separate loop, started only when the venue is switched on.
        from binance_abcd.fetch_mexc_history import fetch_and_save as mexc_history

        jobs.append(("mexc-history", mexc_history, hooks.MEXC_HISTORY_FETCH_INTERVAL))
    if "bybit" in enabled_exchanges():
        # Same shape as MEXC's: Bybit's closes and fee receipts come from its
        # own closed-pnl + execution history, not from the Binance income loop.
        from binance_abcd.fetch_bybit_history import fetch_and_save as bybit_history

        jobs.append(("bybit-history", bybit_history, hooks.BYBIT_HISTORY_FETCH_INTERVAL))
    for index, (name, fn, interval) in enumerate(jobs):
        threading.Thread(
            target=_poller_loop,
            args=(name, fn, interval, index * hooks.POLLER_START_STAGGER_SECONDS),
            name=f"poller-{name}",
            daemon=True,
        ).start()
    log.info("pollers started: %s", ", ".join(name for name, _, _ in jobs))


def main() -> None:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)-7s [%(threadName)s] %(message)s",
    )
    def _on_rate_limit(message: str) -> None:
        log.critical("RATE LIMIT ALERT: %s", message)
        notify.notify_error("Binance rate limit / ban", message)

    set_rate_limit_alert_hook(_on_rate_limit)

    log.info(
        "starting %s on %s:%s (exchanges %s; webhooks %s)",
        hooks.SERVICE_NAME, hooks.BIND_HOST, hooks.FLASK_PORT, ",".join(enabled_exchanges()),
        ", ".join(f"{ex}={hooks.WEBHOOK_PATHS[ex]}" for ex in enabled_exchanges()),
    )
    if hooks.test_feed_enabled():
        log.info("test feed ON: %s",
                 ", ".join(f"{ex}={hooks.TEST_WEBHOOK_PATHS[ex]}" for ex in enabled_exchanges()))
    elif hooks.TEST_WEBHOOK_SECRET_IS_MAIN:
        # Refused, not merely discouraged: one token for both feeds would let
        # a TradingView alert reach tester accounts and a test server reach
        # every customer.
        log.warning("BINANCE_ABCD_TEST_WEBHOOK_SECRET equals the main webhook secret — "
                    "test feed OFF; give it its own value")
    else:
        log.info("test feed off (BINANCE_ABCD_TEST_WEBHOOK_SECRET not set)")
    if hooks.submaster_feed_enabled():
        log.info("sub-master feed ON: %s",
                 ", ".join(f"{ex}={hooks.SUBMASTER_WEBHOOK_PATHS[ex]}" for ex in enabled_exchanges()))
    elif hooks.SUBMASTER_WEBHOOK_SECRET_IS_SHARED:
        log.warning("BINANCE_ABCD_SUBMASTER_WEBHOOK_SECRET equals the main or the test secret — "
                    "sub-master feed OFF; give it its own value")
    else:
        log.info("sub-master feed off (BINANCE_ABCD_SUBMASTER_WEBHOOK_SECRET not set)")
    if hooks.ADMIN_SECRET_IS_FALLBACK:
        # Once, at startup: the box works, but the token that fires a signal
        # is also the token that closes every position.
        log.warning(
            "BINANCE_ABCD_ADMIN_SECRET not set — /admin/* accepts the TradingView "
            "webhook secret; set it to separate the two"
        )
    # What the previous process left (restart_safety): read before the first
    # signal can arrive, so a new signal is never mistaken for a leftover.
    leftovers = restart_safety.take_leftovers()
    remembered = restore_recent_signals()
    if remembered:
        log.info("duplicate guard: %d signal(s) from before the restart remembered", remembered)
    account_counts, asset_counts = startup_checks()
    notify.notify_startup(account_counts, asset_counts)
    if leftovers:
        # After the lists are loaded, off the start path.
        threading.Thread(
            target=restart_safety.recover, args=(leftovers, rerun_after_restart),
            name="restart-recover", daemon=True,
        ).start()
    start_retry_queue(_shutdown)
    start_reporter(_shutdown)
    # Every account's order on a signal leaves on an open connection, not only
    # the first two (warm_pool). Serves the webhook path, so not RUN_POLLERS-gated.
    start_connection_warmer(_shutdown)
    # The account and coin lists are reloaded before they expire, so a signal
    # never waits for one (cache_warmer). Serves the webhook path, like the above.
    start_cache_warmer(_shutdown)
    if hooks.RUN_POLLERS:
        start_pollers()
        # Billing rides with the pollers: a dev box that does not poll the
        # exchanges must never invoice anyone.
        start_monthly_invoices(_shutdown)
    else:
        log.info("pollers disabled (BINANCE_ABCD_RUN_POLLERS=false)")

    def _handle_signal(signum, frame):  # noqa: ARG001
        log.info("signal %s — shutting down", signum)
        _shutdown.set()
        # Let the signals already accepted finish (restart_safety): they run
        # on the worker threads, which do not need this one. Whatever is still
        # running at the deadline stays in the journal for the next start.
        busy = restart_safety.busy()
        if busy:
            log.info("waiting up to %.0fs for %d signal(s) still running", hooks.SHUTDOWN_DRAIN_SECONDS, busy)
            if restart_safety.wait_idle(hooks.SHUTDOWN_DRAIN_SECONDS):
                log.info("all signals finished — exiting")
            else:
                log.warning("%d signal(s) still running after %.0fs — exiting anyway; "
                            "the next start reports them", restart_safety.busy(), hooks.SHUTDOWN_DRAIN_SECONDS)
        # The journal, retry queue and duplicate memory are written by a
        # background thread; write what is pending before the process ends.
        state_file.flush()
        raise SystemExit(0)

    signal.signal(signal.SIGINT, _handle_signal)
    try:
        signal.signal(signal.SIGTERM, _handle_signal)
    except (AttributeError, ValueError):
        pass

    from waitress import serve

    serve(create_app(), host=hooks.BIND_HOST, port=hooks.FLASK_PORT, threads=hooks.WAITRESS_THREADS)


if __name__ == "__main__":
    main()
