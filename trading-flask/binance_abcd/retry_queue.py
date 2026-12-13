"""In-process retry queue for failed account fan-outs.

A job that fails retryably on some accounts enqueues a RetryJob carrying only
those accounts, as {exchange: [uni_ids]}; a single timekeeper thread
re-dispatches it through _process_trade_job(..., targets=..., is_retry=True)
after RETRY_INTERVAL_SECONDS, up to RETRY_MAX_ATTEMPTS. Deduped per
(action, ticker, targets) so a burst of identical failures queues once.
Saved to out/retry_queue.json on every change (2026-12-13 — until then a
restart dropped every pending retry, an exit that had not closed included).
At start, a job younger than hooks.RESTART_REPLAY_SECONDS carries on where it
was; an older one ends like an abandoned retry: the red MANUAL ACTION alert,
because the moment it was for has passed.

Targets are keyed by EXCHANGE, not by user alone: a user with an account on
Binance and one on MEXC whose MEXC entry timed out must be replayed on MEXC
only — replaying by uni_id would place a second Binance entry for a signal
that already filled there.

The queue OWNS the ending: whichever way a job stops — attempts exhausted, or a
run that comes back rejected rather than retryable — it raises the red
MANUAL ACTION alert. Nothing else can, because nothing else knows the retries
are over, and a job that quietly dropped out of the queue used to leave a
position open with only a log line to show for it.
"""

from __future__ import annotations

import logging
import threading
import time
from dataclasses import asdict, dataclass, field
from typing import Iterable, Optional

from binance_abcd import hooks, notify, state_file, stuck_exits
from binance_abcd.exchanges import enabled as enabled_exchanges
from binance_abcd.exchanges import label
from binance_abcd.hooks import MAIN_FEED, RETRY_ENABLED, RETRY_INTERVAL_SECONDS, RETRY_MAX_ATTEMPTS, PRIVATE_FEEDS, TEST_FEED

log = logging.getLogger(__name__)

STATE_FILE = hooks.OUT_DIR / "retry_queue.json"
# How soon a job restored at start runs (its old due time may be long past).
RESTORE_DELAY_SECONDS = 5.0


def _normalize_targets(targets: dict[str, Iterable[str]] | None) -> dict[str, list[str]]:
    """{exchange: sorted unique uni_ids}, empty lists dropped."""
    out: dict[str, list[str]] = {}
    for exchange, ids in (targets or {}).items():
        clean = sorted({str(i) for i in ids if i})
        if clean:
            out[str(exchange)] = clean
    return out


def _describe(targets: dict[str, list[str]]) -> list[str]:
    """uni_ids for the abandon alert — venue-suffixed only when more than one
    venue is enabled, so a Binance-only box reads exactly as before."""
    if len(enabled_exchanges()) <= 1:
        return [uni_id for ids in targets.values() for uni_id in ids]
    return [f"{uni_id} ({label(exchange)})" for exchange, ids in targets.items() for uni_id in ids]


@dataclass
class RetryJob:
    action: str
    ticker: str
    price: Optional[float]
    leverage: Optional[int]
    strategy: Optional[str]
    targets: dict[str, list[str]]  # exchange -> uni_ids still owed a retry
    attempts: int = 0
    # True when the live run published nothing (every account failed), so a
    # retry that closes the position still owes the channel its exit message.
    # Cleared the moment any run fills, so one signal is never announced twice.
    announce: bool = False
    # The signal feed the live run came in on (hooks.FEEDS), so a test-feed
    # retry stays private and stays on tester accounts. None = every feed
    # (a manual close, which names its accounts).
    feed: Optional[str] = MAIN_FEED
    due_at: float = field(default_factory=lambda: time.time() + RETRY_INTERVAL_SECONDS)
    # When the live run failed — what a restart measures the job's age from.
    created_at: float = field(default_factory=time.time)

    @property
    def key(self) -> tuple:
        return (
            self.action,
            self.ticker,
            tuple(sorted((exchange, tuple(ids)) for exchange, ids in self.targets.items())),
            self.feed,
        )

    @property
    def uni_ids(self) -> list[str]:
        """Every user in the job, across venues (logging / counts)."""
        return [uni_id for ids in self.targets.values() for uni_id in ids]


_LOCK = threading.Lock()
_QUEUE: list[RetryJob] = []
_ACTIVE_KEYS: set[tuple] = set()
# Every job not yet over — waiting in _QUEUE or running right now. What is
# saved to STATE_FILE, so a job mid-run at a restart is not lost either.
_LIVE: list[RetryJob] = []
_started = False


def _save_locked() -> None:
    """Have the live jobs written to disk (by the background writer — the
    snapshot is taken then, under _LOCK). The caller holds _LOCK."""
    state_file.save_later(STATE_FILE, _snapshot)


def _snapshot() -> list[dict]:
    with _LOCK:
        return [asdict(job) for job in _LIVE]


def _forget_locked(job: RetryJob) -> None:
    """The job is over: drop it from the live list and save. Caller holds _LOCK."""
    try:
        _LIVE.remove(job)
    except ValueError:
        pass
    _save_locked()


def enqueue_retry(
    action: str,
    ticker: str,
    price: Optional[float],
    leverage: Optional[int],
    strategy: Optional[str],
    targets: dict[str, Iterable[str]],
    announce: bool = False,
    feed: Optional[str] = MAIN_FEED,
) -> bool:
    """Queue a retry for the given {exchange: uni_ids}. False when disabled,
    empty, or a duplicate of an active job."""
    clean = _normalize_targets(targets)
    if not RETRY_ENABLED or not clean:
        return False
    job = RetryJob(action, ticker, price, leverage, strategy, clean, announce=announce, feed=feed)
    with _LOCK:
        if job.key in _ACTIVE_KEYS:
            return False
        _ACTIVE_KEYS.add(job.key)
        _QUEUE.append(job)
        _LIVE.append(job)
        _save_locked()
    log.info("retry queued: %s %s for %d account(s) on %s",
             action, ticker, len(job.uni_ids), ",".join(clean))
    return True


def queue_depth() -> int:
    with _LOCK:
        return len(_QUEUE)


def _announce_abandoned(job: RetryJob, why: Optional[str] = None) -> None:
    # The engine is done trying: NOW it is manual action, and the alert has
    # to say so out loud rather than in the journal.
    notify.notify_retry_abandoned(job.action, job.ticker, _describe(job.targets), job.attempts,
                                  test_feed=job.feed in PRIVATE_FEEDS, feed=job.feed, why=why)
    if job.feed != TEST_FEED:
        stuck_exits.report(job.action, job.ticker, [
            {"exchange": exchange, "uni_id": uni_id}
            for exchange, ids in job.targets.items() for uni_id in ids
        ], why="abandoned", attempts=job.attempts)


def _requeue(job: RetryJob) -> None:
    job.attempts += 1
    if job.attempts >= RETRY_MAX_ATTEMPTS:
        log.warning(
            "retry abandoned after %d attempts: %s %s (%s)",
            job.attempts, job.action, job.ticker, ",".join(job.uni_ids),
        )
        _announce_abandoned(job)
        with _LOCK:
            _ACTIVE_KEYS.discard(job.key)
            _forget_locked(job)
        return
    job.due_at = time.time() + RETRY_INTERVAL_SECONDS
    with _LOCK:
        _QUEUE.append(job)
        _save_locked()


def _run_due_job(job: RetryJob) -> None:
    from binance_abcd.routes.webhook import _process_trade_job  # local import: avoid cycle

    try:
        summary = _process_trade_job(
            job.action, job.ticker, job.price, job.leverage, job.strategy,
            targets={exchange: set(ids) for exchange, ids in job.targets.items()},
            is_retry=True, announce=job.announce, feed=job.feed,
        )
    except Exception:  # noqa: BLE001
        log.exception("retry job crashed: %s %s", job.action, job.ticker)
        _requeue(job)
        return

    details = [r for r in summary.get("details", []) if isinstance(r, dict)]
    still_failing: dict[str, set[str]] = {}
    rejected: dict[str, set[str]] = {}
    for r in details:
        if r.get("status") != "failed" or not r.get("uni_id"):
            continue
        bucket = still_failing if r.get("retryable") else rejected
        bucket.setdefault(r.get("exchange", "binance"), set()).add(r["uni_id"])

    # Failed and no longer worth repeating (the exchange rejected it outright).
    # The live run said nothing about these — it saw a retryable failure — so
    # this is the only chance to report them.
    if rejected:
        notify.notify_retry_abandoned(
            job.action, job.ticker, _describe(_normalize_targets(rejected)), job.attempts + 1,
            test_feed=job.feed in PRIVATE_FEEDS, feed=job.feed,
        )
        if job.feed != TEST_FEED:
            errors = {(r.get("exchange", "binance"), r.get("uni_id")): r for r in details}
            stuck_exits.report(job.action, job.ticker, [
                {"exchange": exchange, "uni_id": uni_id,
                 "name": (errors.get((exchange, uni_id)) or {}).get("account"),
                 "error": (errors.get((exchange, uni_id)) or {}).get("error")}
                for exchange, ids in rejected.items() for uni_id in ids
            ], why="rejected", attempts=job.attempts + 1)

    # Something filled: this run published the signal, so a later attempt must
    # not publish it again.
    if job.announce and any(r.get("status") == "filled" for r in details):
        job.announce = False

    if still_failing:
        # The job's key follows its targets: swap the active key so the
        # narrowed job is what dedupes (and what gets released at the end).
        with _LOCK:
            _ACTIVE_KEYS.discard(job.key)
            job.targets = _normalize_targets(still_failing)
            _ACTIVE_KEYS.add(job.key)
        _requeue(job)
    else:
        with _LOCK:
            _ACTIVE_KEYS.discard(job.key)
            _forget_locked(job)


_FIELDS = tuple(RetryJob.__dataclass_fields__)


def restore(now: Optional[float] = None) -> dict:
    """At start: put back the jobs the previous process left. A job younger
    than hooks.RESTART_REPLAY_SECONDS runs again shortly, with the attempts
    it had; an older one is announced as abandoned (manual action). Never
    raises. Returns the counts."""
    now = time.time() if now is None else now
    restored = expired = 0
    for raw in state_file.load(STATE_FILE, []):
        try:
            job = RetryJob(**{k: raw[k] for k in _FIELDS if isinstance(raw, dict) and k in raw})
        except TypeError:
            continue
        job.targets = _normalize_targets(job.targets)
        if not job.targets:
            continue
        if 0 <= now - float(job.created_at) <= hooks.RESTART_REPLAY_SECONDS:
            job.due_at = now + RESTORE_DELAY_SECONDS
            with _LOCK:
                if job.key in _ACTIVE_KEYS:
                    continue
                _ACTIVE_KEYS.add(job.key)
                _QUEUE.append(job)
                _LIVE.append(job)
            restored += 1
            log.info("retry restored after restart: %s %s for %d account(s)",
                     job.action, job.ticker, len(job.uni_ids))
        else:
            expired += 1
            log.warning("retry too old to restore after restart: %s %s (%s)",
                        job.action, job.ticker, ",".join(job.uni_ids))
            try:
                _announce_abandoned(job, why=(
                    f"the engine restarted and this retry is now "
                    f"{(now - float(job.created_at)) / 60:.0f} min old, too old to run"
                ))
            except Exception:  # noqa: BLE001 - an alert must never stop the start
                log.exception("could not announce the expired retry")
    with _LOCK:
        _save_locked()
    return {"restored": restored, "expired": expired}


def reset() -> None:
    """Tests only."""
    with _LOCK:
        _QUEUE.clear()
        _ACTIVE_KEYS.clear()
        _LIVE.clear()


def _timekeeper(stop_event: threading.Event) -> None:
    while not stop_event.wait(1.0):
        now = time.time()
        due: list[RetryJob] = []
        with _LOCK:
            remaining = []
            for job in _QUEUE:
                (due if job.due_at <= now else remaining).append(job)
            _QUEUE[:] = remaining
        for job in due:
            _run_due_job(job)


def start_retry_queue(stop_event: threading.Event | None = None) -> None:
    global _started
    if _started or not RETRY_ENABLED:
        return
    _started = True
    counts = restore()
    if counts["restored"] or counts["expired"]:
        log.info("retry queue after restart: %d restored, %d too old (announced)",
                 counts["restored"], counts["expired"])
    event = stop_event or threading.Event()
    thread = threading.Thread(target=_timekeeper, args=(event,), name="retry-queue", daemon=True)
    thread.start()
    log.info("retry queue started (interval %ss, max %s attempts)", RETRY_INTERVAL_SECONDS, RETRY_MAX_ATTEMPTS)
