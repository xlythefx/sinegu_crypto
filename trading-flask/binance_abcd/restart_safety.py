"""Signals survive a restart (2026-12-13).

Before, everything in flight lived in memory only: a deploy, an automatic
update or a crash in the middle of a signal dropped it, and nobody was told.
Three parts, all here or wired from here:

1. **A stop waits for the signals already accepted.** On SIGTERM the engine
   lets every accepted signal (and a retry in progress) finish, up to
   hooks.SHUTDOWN_DRAIN_SECONDS, before it exits (main._handle_signal →
   wait_idle). A normal deploy or update therefore loses nothing.
2. **A journal of accepted signals** (`out/inflight_signals.json`): written
   when the webhook accepts a signal, cleared when its job ends. Whatever is
   still in it at the next start was cut off by a crash, a kill or a drain
   that ran out of time. recover() then:
   - re-runs an unfinished EXIT younger than hooks.RESTART_REPLAY_SECONDS,
     privately (no public post — the first run may already have published).
     Safe because an exit re-reads every position first: an account the
     first run closed reads flat and is skipped.
   - never re-runs an ENTRY. Some accounts may have filled before the cut,
     and a second run would open them twice. It is reported instead.
   - reports everything to the admin chat, with what to check.
3. The retry queue and the duplicate-signal memory are saved in ``out/`` too
   (retry_queue, routes/webhook), so neither forgets across a restart.
"""

from __future__ import annotations

import logging
import threading
import time
import uuid
from datetime import datetime, timezone
from typing import Callable, Optional

from binance_abcd import hooks, state_file

log = logging.getLogger(__name__)

JOURNAL_FILE = hooks.OUT_DIR / "inflight_signals.json"

EXIT_ACTIONS = ("EXIT_LONG", "EXIT_SHORT")

_cond = threading.Condition()
_journal: dict[str, dict] = {}
_running = 0  # trade jobs executing right now (signals, retries, manual closes)
# For /health (Admin → Services): when this process started, and what the
# restart that started it found left over (None = nothing was left).
_STARTED_AT = time.time()
_last_restart: Optional[dict] = None


def begin(signal: dict, accepted_at: Optional[float] = None) -> str:
    """Record an accepted signal; returns its journal id. `accepted_at` keeps
    a re-run's ORIGINAL time (rerun_after_restart), so a close that keeps
    being cut off ages out of the replay window instead of looping."""
    job_id = uuid.uuid4().hex[:16]
    entry = {**signal, "id": job_id, "accepted_at": time.time() if accepted_at is None else float(accepted_at)}
    with _cond:
        _journal[job_id] = entry
    state_file.save_later(JOURNAL_FILE, _snapshot)
    return job_id


def end(job_id: Optional[str]) -> None:
    """The signal's job is over (traded, skipped, rejected or crashed)."""
    if not job_id:
        return
    with _cond:
        removed = _journal.pop(job_id, None) is not None
        _cond.notify_all()
    if removed:
        state_file.save_later(JOURNAL_FILE, _snapshot)


def _snapshot() -> list[dict]:
    with _cond:
        return list(_journal.values())


def job_started() -> None:
    global _running
    with _cond:
        _running += 1


def job_finished() -> None:
    global _running
    with _cond:
        _running = max(0, _running - 1)
        _cond.notify_all()


def busy() -> int:
    """Signals accepted and not finished, plus jobs running that are not in
    the journal (retries, manual closes)."""
    with _cond:
        return max(len(_journal), _running)


def wait_idle(timeout: float) -> bool:
    """Block until nothing is running or queued (True), or `timeout` passes."""
    with _cond:
        return _cond.wait_for(lambda: not _journal and _running == 0, timeout=max(0.0, timeout))


def status() -> dict:
    with _cond:
        return {
            "accepted_not_finished": len(_journal),
            "jobs_running": _running,
            "started_at": _iso(_STARTED_AT),
            "last_restart": dict(_last_restart) if _last_restart else None,
        }


def _iso(ts: float) -> str:
    return datetime.fromtimestamp(ts, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def take_leftovers() -> list[dict]:
    """What the previous process left in the journal — read ONCE at startup,
    before the first signal, and cleared so it is never reported twice."""
    leftovers = state_file.load(JOURNAL_FILE, [])
    if leftovers:
        state_file.save(JOURNAL_FILE, [])
    return [e for e in leftovers if isinstance(e, dict) and e.get("action") and e.get("ticker")]


def recover(leftovers: list[dict], rerun: Callable[[dict], None], now: Optional[float] = None) -> dict:
    """Decide what to do with each leftover signal. `rerun(entry)` dispatches
    one exit again. Returns {rerun: [...], reported: [...]} (also told to
    the admin chat when not empty). Never raises."""
    global _last_restart
    now = time.time() if now is None else now
    rerun_list: list[dict] = []
    reported: list[dict] = []
    for entry in leftovers:
        age = now - float(entry.get("accepted_at") or 0)
        if entry.get("action") in EXIT_ACTIONS and 0 <= age <= hooks.RESTART_REPLAY_SECONDS:
            try:
                rerun(entry)
                rerun_list.append(entry)
                continue
            except Exception:  # noqa: BLE001 - a failed re-run is reported instead
                log.exception("could not re-run %s %s after restart", entry.get("action"), entry.get("ticker"))
        reported.append(entry)
    if rerun_list or reported:
        with _cond:
            _last_restart = {
                "at": _iso(now),
                "rerun": [describe(e) for e in rerun_list],
                "reported": [describe(e) for e in reported],
            }
        log.warning("restart: %d unfinished signal(s) re-run, %d reported", len(rerun_list), len(reported))
        try:
            from binance_abcd import notify

            notify.notify_restart_leftovers(rerun_list, reported)
        except Exception:  # noqa: BLE001
            log.exception("could not report the unfinished signals")
    return {"rerun": rerun_list, "reported": reported}


def describe(entry: dict) -> str:
    """'BUY LTCUSDT · Binance · 14:15:02 UTC' (+ ' · sub-master feed')."""
    from binance_abcd.exchanges import label

    when = datetime.fromtimestamp(float(entry.get("accepted_at") or 0), tz=timezone.utc).strftime("%d %b %H:%M:%S UTC")
    venues = entry.get("exchanges") or []
    parts = [f"{entry.get('action')} {entry.get('ticker')}"]
    if venues:
        parts.append(", ".join(label(v) for v in venues))
    parts.append(when)
    feed = entry.get("feed")
    if feed and feed != hooks.MAIN_FEED:
        parts.append(f"{'sub-master' if feed == hooks.SUBMASTER_FEED else feed} feed")
    return " · ".join(parts)


def reset() -> None:
    """Tests only."""
    global _running, _last_restart
    with _cond:
        _journal.clear()
        _running = 0
        _last_restart = None
