"""Binance's price at the moment a signal arrives (2026-12-13).

Why: Admin → Execution quality measures how far each fill landed from the
price the signal asked for. That gap has two parts: the market moving while
the alert was on its way to us (TradingView, the internet), and the market
moving while our orders went out. The signal's own price (TradingView's
`close`) cannot tell them apart. The book price at the moment the signal
reached us can: the move before arrival is TradingView's, the move after
it is ours.

How: right after the webhook accepts a Binance signal, one public
GET /fapi/v1/ticker/bookTicker (weight 2, no key) on a small pool of its
own. The trade-logs row is posted when the answer is in (it nearly always
is, long before the job ends); a failed or slow read just leaves the row
without a quote. Never on the order path: nothing here is awaited by a
fan-out, and nothing here raises.

Mainnet only: the quote is about the real market, and the page measures
real-money accounts only. Skipped while Binance has us in rate-limit
backoff, like the connection warmer.
"""

from __future__ import annotations

import logging
import math
import time
from concurrent.futures import Future, ThreadPoolExecutor
from typing import Any, Callable, Optional

from binance_abcd import hooks
from binance_abcd.binance_api import rate_limited_until
from binance_abcd.http_client import get_session

log = logging.getLogger(__name__)

BOOK_PATH = "/fapi/v1/ticker/bookTicker"
# A quote that takes longer than this is no longer "at arrival".
TIMEOUT_SECONDS = 2.0

_EXECUTOR = ThreadPoolExecutor(max_workers=4, thread_name_prefix="arrival-quote")


def start(exchange: str, ticker: str, received_perf: float) -> Optional[Future]:
    """Start reading the book for a signal that just arrived; None when no
    quote is taken (switched off, not Binance, rate-limited, shutting down).
    `received_perf` is the webhook's time.perf_counter() at arrival."""
    if not hooks.ARRIVAL_QUOTE or exchange != "binance" or rate_limited_until():
        return None
    try:
        return _EXECUTOR.submit(read, ticker, received_perf)
    except RuntimeError:  # the pool is shut down: the process is stopping
        return None


def read(ticker: str, received_perf: float) -> Optional[dict]:
    """The book's best bid and ask, and when they were read (ms after the
    signal arrived: the middle of the request, which is when Binance read its
    book). None when the answer is missing or makes no sense."""
    sent = time.perf_counter()
    try:
        response = get_session().get(
            hooks.BINANCE_API_BASE + BOOK_PATH, params={"symbol": ticker.upper()}, timeout=TIMEOUT_SECONDS,
        )
        answered = time.perf_counter()
        if response.status_code != 200:
            log.info("arrival quote for %s: HTTP %s", ticker, response.status_code)
            return None
        body = response.json()
        bid = float(body["bidPrice"])
        ask = float(body["askPrice"])
    except Exception as exc:  # noqa: BLE001 - a quote is a nice-to-have
        log.info("arrival quote for %s not read: %s", ticker, type(exc).__name__)
        return None
    if not (math.isfinite(bid) and math.isfinite(ask)) or bid <= 0 or ask <= 0 or ask < bid:
        return None
    return {
        "arrival_bid": bid,
        "arrival_ask": ask,
        "arrival_quote_ms": round(((sent + answered) / 2 - received_perf) * 1000, 1),
    }


def fields_now(quote: Optional[Future]) -> dict:
    """The quote's fields if it is already in, else none — for the local
    JSONL line, which is written without waiting."""
    if quote is None or not quote.done():
        return {}
    return _fields(quote)


def when_ready(quote: Optional[Future], then: Callable[[dict], Any]) -> None:
    """Call `then(fields)` once the quote is in (at once when there is none
    or it is already in). The callback runs on the quote's own thread, so it
    must only hand work on, never do it there."""
    if quote is None:
        then({})
        return
    quote.add_done_callback(lambda f: then(_fields(f)))


def _fields(quote: Future) -> dict:
    try:
        result = quote.result(timeout=0)
    except Exception:  # noqa: BLE001
        return {}
    return result if isinstance(result, dict) else {}
