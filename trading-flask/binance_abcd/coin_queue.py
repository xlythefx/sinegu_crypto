"""One signal at a time per coin, in the order they arrived (2026-12-13).

Until then every signal ran the moment a worker was free, so two signals on
the same coin could run side by side:
- Two entries both read the same open size before either had filled, so both
  passed the stack cap together (and each then wrote "old size + mine" as the
  position, one entry short).
- A close arriving a moment after an entry could read the position before
  the entry had filled, and leave the new entry open.

Now a signal waits for the one ahead of it on the same coin to finish: plan,
every account's order, and the position written back. Other coins never wait.
The coin is the key whatever the feed or venue — main and sub-master signals
on the same coin in the same second are rare, and the cost is one job's time.

A signal waits at most hooks.COIN_QUEUE_WAIT_SECONDS. Past that it runs
anyway, out of turn, with a warning: an order late by a minute is worse than
two signals overlapping, which is what happened before this file existed.
"""

from __future__ import annotations

import logging
import threading
import time
from collections import deque
from contextlib import contextmanager
from typing import Iterator

log = logging.getLogger(__name__)

_cond = threading.Condition()
_lines: dict[str, deque] = {}
_stats = {"waited": 0, "out_of_turn": 0, "longest_wait_ms": 0.0}


@contextmanager
def turn(coin: str, timeout: float) -> Iterator[float]:
    """Hold the coin's turn for the duration of the block. Yields how many
    milliseconds this signal waited for it (0.0 when it was first in line).
    timeout <= 0 = no queue at all."""
    if timeout <= 0:
        yield 0.0
        return
    key = coin.upper()
    me = object()
    started = time.perf_counter()
    in_line = True
    with _cond:
        line = _lines.setdefault(key, deque())
        line.append(me)
        if line[0] is not me:
            _stats["waited"] += 1
            if not _cond.wait_for(lambda: line[0] is me, timeout=timeout):
                # Out of turn: leave the line, so whoever is behind keeps
                # waiting for the signal that is still running, not for us.
                line.remove(me)
                in_line = False
                _stats["out_of_turn"] += 1
    waited_ms = (time.perf_counter() - started) * 1000
    with _cond:
        _stats["longest_wait_ms"] = max(_stats["longest_wait_ms"], waited_ms)
    if not in_line:
        log.warning("%s: waited %.0f ms for the signal ahead — running anyway", key, waited_ms)
    elif waited_ms >= 1:
        log.info("%s: waited %.0f ms for the signal ahead on this coin", key, waited_ms)
    try:
        yield waited_ms
    finally:
        if in_line:
            with _cond:
                if line and line[0] is me:
                    line.popleft()
                elif me in line:
                    line.remove(me)
                if not line and _lines.get(key) is line:
                    del _lines[key]
                _cond.notify_all()


def status() -> dict:
    """For /health: coins with signals waiting, and the counters."""
    with _cond:
        waiting = {coin: len(line) - 1 for coin, line in _lines.items() if len(line) > 1}
        return {**_stats, "longest_wait_ms": round(_stats["longest_wait_ms"], 1), "waiting": waiting}


def reset() -> None:
    """Tests only."""
    with _cond:
        _lines.clear()
        _stats.update(waited=0, out_of_turn=0, longest_wait_ms=0.0)
