"""Keep a ready connection to Binance for every account (2026-11-30).

Why: the fan-out submits every account's order at the same moment, the master
first in the list, but all of them share one requests pool (`http_client`),
and that pool only held the connections the pollers' one-at-a-time calls had
opened: two to fapi.binance.com on prod. On a signal the master and the 2nd
account used those; the 3rd account onward first opened their own (TCP, TLS,
the CA bundle). Binance's own fill times for November showed exactly that:
the 2nd account filled within ~0.01 s of the master, the 3rd to 6th
~0.13-0.16 s after it, with exits ~4-6 bps worse.

How: every WARM_INTERVAL_SECONDS, fire N public pings (GET /fapi/v1/ping,
weight 1, no key) at each Binance host a tradeable account uses, all released
together through a barrier so they overlap and each needs a connection of its
own. urllib3 keeps them idle in the pool (pool_maxsize = HTTP_POOL_MAXSIZE)
and the next cycle touches them again well inside any idle timeout. N =
accounts on that host × WARM_PER_ACCOUNT + WARM_EXTRA (two coins can signal
on the same bar), capped below the pool size. The fan-out itself is
unchanged: the master is still submitted first.

Best-effort like every engine side job: a failed ping is logged, never
raised, and nothing is sent while Binance has us in rate-limit backoff.
"""

from __future__ import annotations

import logging
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from typing import Any

from binance_abcd import hooks
from binance_abcd.accounts_api import fetch_accounts
from binance_abcd.binance_api import rate_limited_until
from binance_abcd.exchanges import base_url_for, exchange_of, tradeable
from binance_abcd.http_client import get_session

log = logging.getLogger(__name__)

PING_PATH = "/fapi/v1/ping"
PING_TIMEOUT_SECONDS = 5.0
# Leave room in the pool for the pollers and the fan-out's own new connections.
POOL_HEADROOM = 8

_status_lock = threading.Lock()
_status: dict[str, Any] = {"last_run": None, "skipped": None, "hosts": {}}


def targets(accounts: list[dict]) -> dict[str, int]:
    """Connections to keep open per Binance host, from the accounts that trade
    there. Demo accounts count toward the testnet host; other venues and
    untradeable rows count toward nothing."""
    per_host: dict[str, int] = {}
    for account in accounts:
        if exchange_of(account) != "binance" or tradeable(account):
            continue
        url = base_url_for(account)
        per_host[url] = per_host.get(url, 0) + 1
    cap = max(1, hooks.HTTP_POOL_MAXSIZE - POOL_HEADROOM)
    return {
        url: min(cap, n * max(1, hooks.WARM_PER_ACCOUNT) + max(0, hooks.WARM_EXTRA))
        for url, n in per_host.items()
    }


def warm_host(base_url: str, n: int) -> int:
    """Fire `n` pings at `base_url` at the same moment; how many answered 200.

    The barrier is what makes them overlap: pings started one after another
    would each hand its connection back before the next began and reuse one
    connection n times, which warms nothing."""
    if n <= 0:
        return 0
    session = get_session()
    barrier = threading.Barrier(n)
    url = base_url.rstrip("/") + PING_PATH

    def ping(_: int) -> bool:
        try:
            barrier.wait(timeout=PING_TIMEOUT_SECONDS)
        except threading.BrokenBarrierError:
            pass  # still ping: a late thread warms a connection all the same
        try:
            return session.get(url, timeout=PING_TIMEOUT_SECONDS).status_code == 200
        except Exception:  # noqa: BLE001 - best-effort, a dead ping is just not warm
            return False

    with ThreadPoolExecutor(max_workers=n, thread_name_prefix="warm") as pool:
        return sum(1 for ok in pool.map(ping, range(n)) if ok)


def warm_once() -> dict[str, dict[str, int]]:
    """One cycle over every Binance host in use. Never raises."""
    if rate_limited_until():
        with _status_lock:
            _status["skipped"] = "rate-limit backoff"
        return {}
    hosts: dict[str, dict[str, int]] = {}
    for url, n in targets(fetch_accounts(exchange="binance")).items():
        started = time.monotonic()
        ok = warm_host(url, n)
        hosts[url] = {"target": n, "ok": ok, "ms": round((time.monotonic() - started) * 1000)}
        if ok < n:
            log.info("warm connections: %s answered %d of %d pings", url, ok, n)
    with _status_lock:
        _status.update(last_run=round(time.time(), 3), skipped=None, hosts=hosts)
    return hosts


def warm_status() -> dict[str, Any]:
    """For /health: on/off, the interval, and the last cycle per host."""
    with _status_lock:
        return {
            "enabled": hooks.WARM_CONNECTIONS,
            "interval_s": hooks.WARM_INTERVAL_SECONDS,
            "last_run": _status["last_run"],
            "skipped": _status["skipped"],
            "hosts": {url: dict(v) for url, v in _status["hosts"].items()},
        }


def start_connection_warmer(shutdown: threading.Event) -> None:
    """Daemon thread: warm now, then every WARM_INTERVAL_SECONDS. Independent
    of RUN_POLLERS — it serves the webhook path, which runs either way."""
    if not hooks.WARM_CONNECTIONS:
        log.info("warm connections off (BINANCE_ABCD_WARM_CONNECTIONS=false)")
        return
    interval = max(5.0, hooks.WARM_INTERVAL_SECONDS)

    def loop() -> None:
        while not shutdown.is_set():
            try:
                warm_once()
            except Exception:  # noqa: BLE001 - one bad cycle must not end the thread
                log.exception("warm connections: cycle failed")
            if shutdown.wait(interval):
                return

    threading.Thread(target=loop, name="warm-connections", daemon=True).start()
    log.info("warm connections on: every %.0fs, %d per account + %d", interval,
             hooks.WARM_PER_ACCOUNT, hooks.WARM_EXTRA)
