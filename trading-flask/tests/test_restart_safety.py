"""Signals survive a restart (2026-12-13, restart_safety).

A stop waits for the signals already accepted; whatever a crash cut off is
found in the journal at the next start (an exit younger than the replay
window runs again, privately; an entry is never repeated, only reported);
the retry queue and the duplicate-signal memory are saved in out/ and read
back."""

from __future__ import annotations

import json
import threading
import time
from unittest.mock import MagicMock, patch

import pytest

import binance_abcd.hooks as hooks
import binance_abcd.notify as notify
import binance_abcd.restart_safety as restart_safety
import binance_abcd.retry_queue as retry_queue
import binance_abcd.state_file as state_file
import binance_abcd.routes.webhook as webhook

SECRET = "test-webhook-secret"
BUY = {"secret": SECRET, "action": "BUY", "symbol": "LTCUSDT", "price": "80.5", "strategy": "VWMA-Reversion"}


def _journal_on_disk() -> list:
    state_file.flush()
    return state_file.load(restart_safety.JOURNAL_FILE, [])


# --- state_file -------------------------------------------------------------------

def test_a_state_file_round_trips_and_never_raises(tmp_path):
    path = tmp_path / "x.json"
    assert state_file.load(path, []) == []  # missing = default
    state_file.save(path, [{"a": 1}])
    assert state_file.load(path, []) == [{"a": 1}]
    assert state_file.load(path, {}) == {}  # wrong type = default
    path.write_text("{half a file", encoding="utf-8")
    assert state_file.load(path, []) == []  # unreadable = default
    assert not list(tmp_path.glob(".x-*"))  # no temp file left behind


def test_save_later_writes_the_newest_state_off_the_callers_thread(tmp_path):
    path = tmp_path / "later.json"
    state = {"n": 1}
    state_file.save_later(path, lambda: dict(state))
    state["n"] = 2  # changed before the write: the write carries the newest
    state_file.flush()
    assert state_file.load(path, {}) == {"n": 2}


def test_a_broken_snapshot_does_not_stop_the_other_files(tmp_path):
    good = tmp_path / "good.json"
    state_file.save_later(tmp_path / "bad.json", lambda: 1 / 0)
    state_file.save_later(good, lambda: [1])
    state_file.flush()
    assert state_file.load(good, []) == [1]


# --- The journal ------------------------------------------------------------------

def test_an_accepted_signal_is_in_the_journal_until_its_job_ends():
    job_id = restart_safety.begin({"action": "BUY", "ticker": "LTCUSDT"})
    on_disk = _journal_on_disk()
    assert [e["id"] for e in on_disk] == [job_id]
    assert on_disk[0]["action"] == "BUY" and on_disk[0]["accepted_at"] > 0
    restart_safety.end(job_id)
    assert _journal_on_disk() == []
    restart_safety.end(None)  # a job with no journal entry (retry, manual close)
    restart_safety.end("unknown")


def test_the_webhook_journals_the_signal_and_hands_its_id_to_the_job(client):
    with patch.object(webhook._DISPATCH_EXECUTOR, "submit") as submit:
        response = client.post("/binance_abcd_webhook", json=BUY)
    assert response.get_json()["accepted"] is True
    on_disk = _journal_on_disk()
    assert len(on_disk) == 1
    entry = on_disk[0]
    assert (entry["action"], entry["ticker"], entry["exchanges"], entry["feed"]) == ("BUY", "LTCUSDT", ["binance"], "main")
    assert submit.call_args.kwargs["journal_id"] == entry["id"]


def test_a_signal_arriving_while_the_engine_stops_is_refused_not_lost(client):
    """The dispatch pool refuses new work once shutdown began: answer 503 (the
    sender sees a failure) and leave nothing in the journal."""
    with patch.object(webhook._DISPATCH_EXECUTOR, "submit", side_effect=RuntimeError("shutdown")):
        response = client.post("/binance_abcd_webhook", json=BUY)
    assert response.status_code == 503
    assert _journal_on_disk() == []


def test_the_job_clears_its_journal_entry_even_when_it_crashes(monkeypatch):
    job_id = restart_safety.begin({"action": "BUY", "ticker": "LTCUSDT"})

    def crash(*args, **kwargs):
        assert restart_safety.busy() == 1 and restart_safety.status()["jobs_running"] == 1
        raise RuntimeError("boom")

    monkeypatch.setattr(webhook, "_trade_job", crash)
    with pytest.raises(RuntimeError):
        webhook._process_trade_job("BUY", "LTCUSDT", None, None, None, journal_id=job_id)
    status = restart_safety.status()
    assert (status["accepted_not_finished"], status["jobs_running"]) == (0, 0)
    assert _journal_on_disk() == []


# --- The drain at a stop ----------------------------------------------------------

def test_a_stop_waits_for_the_signals_still_running():
    assert restart_safety.wait_idle(0) is True  # nothing running
    job_id = restart_safety.begin({"action": "BUY", "ticker": "LTCUSDT"})
    assert restart_safety.busy() == 1
    assert restart_safety.wait_idle(0.05) is False  # still running at the deadline

    threading.Timer(0.1, restart_safety.end, args=(job_id,)).start()
    started = time.monotonic()
    assert restart_safety.wait_idle(5) is True
    assert time.monotonic() - started < 2


def test_a_retry_running_also_holds_the_stop():
    restart_safety.job_started()
    assert restart_safety.busy() == 1 and restart_safety.wait_idle(0.05) is False
    restart_safety.job_finished()
    assert restart_safety.wait_idle(0.05) is True


# --- What a restart finds ---------------------------------------------------------

def test_leftovers_are_read_once_and_cleared():
    restart_safety.begin({"action": "EXIT_LONG", "ticker": "LTCUSDT"})
    state_file.flush()
    restart_safety.reset()  # the process died: memory gone, the file stays
    state_file.save(restart_safety.JOURNAL_FILE,
                    state_file.load(restart_safety.JOURNAL_FILE, []) + ["junk", {"action": "BUY"}])

    leftovers = restart_safety.take_leftovers()
    assert [(e["action"], e["ticker"]) for e in leftovers] == [("EXIT_LONG", "LTCUSDT")]
    assert restart_safety.take_leftovers() == []  # never reported twice


def _entry(action, minutes_ago, now, **extra):
    return {"id": f"{action}-{minutes_ago}", "action": action, "ticker": "LTCUSDT", "exchanges": ["binance"],
            "feed": "main", "accepted_at": now - minutes_ago * 60} | extra


def test_a_young_exit_runs_again_and_everything_else_is_reported(monkeypatch):
    monkeypatch.setattr(hooks, "RESTART_REPLAY_SECONDS", 600.0)
    now = 1_765_600_000.0
    young_exit = _entry("EXIT_LONG", 2, now)
    old_exit = _entry("EXIT_SHORT", 30, now)
    entry = _entry("BUY", 1, now)
    rerun = MagicMock()

    with patch.object(notify, "notify_restart_leftovers") as told:
        result = restart_safety.recover([young_exit, old_exit, entry], rerun, now=now)

    rerun.assert_called_once_with(young_exit)
    assert result == {"rerun": [young_exit], "reported": [old_exit, entry]}
    told.assert_called_once_with([young_exit], [old_exit, entry])


def test_an_exit_that_cannot_be_dispatched_is_reported_instead(monkeypatch):
    now = 1_765_600_000.0
    young_exit = _entry("EXIT_LONG", 1, now)
    with patch.object(notify, "notify_restart_leftovers") as told:
        result = restart_safety.recover([young_exit], MagicMock(side_effect=RuntimeError("pool gone")), now=now)
    assert result == {"rerun": [], "reported": [young_exit]}
    told.assert_called_once()


def test_nothing_left_over_says_nothing():
    with patch.object(notify, "notify_restart_leftovers") as told:
        assert restart_safety.recover([], MagicMock()) == {"rerun": [], "reported": []}
    told.assert_not_called()


def test_the_restart_note_goes_to_the_admin_chat_only(monkeypatch):
    monkeypatch.setattr(hooks, "TELEGRAM_ADMIN_CHAT_ID", "-100admin")
    monkeypatch.setattr(hooks, "TELEGRAM_CHAT_ID", "-100public")
    now = time.time()
    sent = []
    monkeypatch.setattr(notify, "_send", lambda text, chat=None, *a, **kw: sent.append((text, chat)))
    notify.notify_restart_leftovers([_entry("EXIT_LONG", 1, now)],
                                    [_entry("BUY", 1, now, feed="submaster")])
    assert len(sent) == 1
    text, chat = sent[0]
    assert chat == "-100admin"
    assert "EXIT_LONG LTCUSDT · Binance" in text
    assert "BUY LTCUSDT · Binance" in text and "sub-master feed" in text
    assert "never repeated" in text


def test_the_restart_note_is_dropped_rather_than_made_public(monkeypatch):
    monkeypatch.setattr(hooks, "TELEGRAM_ADMIN_CHAT_ID", "")
    monkeypatch.setattr(hooks, "TELEGRAM_CHAT_ID", "-100public")
    sent = []
    monkeypatch.setattr(notify, "_send", lambda *a, **kw: sent.append(a))
    notify.notify_restart_leftovers([], [_entry("BUY", 1, time.time())])
    assert sent == []


def test_a_rerun_is_a_private_exit_and_an_entry_is_refused():
    with patch.object(webhook._DISPATCH_EXECUTOR, "submit") as submit:
        webhook.rerun_after_restart({"action": "EXIT_SHORT", "ticker": "LTCUSDT", "price": 80.1,
                                     "exchanges": ["binance"], "feed": "submaster",
                                     "target_uni_ids": ["u1", "u2"], "accepted_at": time.time() - 120})
        with pytest.raises(ValueError):
            webhook.rerun_after_restart({"action": "BUY", "ticker": "LTCUSDT"})
    submit.assert_called_once()
    args, kwargs = submit.call_args.args, submit.call_args.kwargs
    assert args[0] is webhook._process_trade_job
    assert args[1:3] == ("EXIT_SHORT", "LTCUSDT") and args[6] == {"u1", "u2"}
    journal_id = kwargs.pop("journal_id")
    assert kwargs == {"announce": False, "exchanges": ["binance"], "feed": "submaster"}
    assert [e["id"] for e in _journal_on_disk()] == [journal_id]


def test_a_rerun_cut_off_again_keeps_its_first_time_and_then_ages_out(monkeypatch):
    """A second crash in the middle of a re-run is found at the next start
    too, measured from the ORIGINAL signal, so it cannot loop for ever."""
    monkeypatch.setattr(hooks, "RESTART_REPLAY_SECONDS", 600.0)
    first_seen = time.time() - 120
    with patch.object(webhook._DISPATCH_EXECUTOR, "submit"):
        webhook.rerun_after_restart({"action": "EXIT_LONG", "ticker": "LTCUSDT", "exchanges": ["binance"],
                                     "feed": "main", "accepted_at": first_seen})
    state_file.flush()
    restart_safety.reset()  # crashed again before the re-run finished

    [left] = restart_safety.take_leftovers()
    assert left["accepted_at"] == pytest.approx(first_seen)
    rerun = MagicMock()
    with patch.object(notify, "notify_restart_leftovers"):
        result = restart_safety.recover([left], rerun, now=first_seen + 900)  # past the window now
    rerun.assert_not_called()
    assert result["reported"] == [left]


def test_a_rerun_the_pool_refuses_leaves_no_journal_entry():
    with patch.object(webhook._DISPATCH_EXECUTOR, "submit", side_effect=RuntimeError("shutdown")):
        with pytest.raises(RuntimeError):
            webhook.rerun_after_restart({"action": "EXIT_LONG", "ticker": "LTCUSDT", "accepted_at": time.time()})
    assert _journal_on_disk() == []


def test_health_says_when_the_engine_started_and_what_the_restart_found():
    status = restart_safety.status()
    assert status["started_at"].endswith("Z") and status["last_restart"] is None

    now = time.time()
    with patch.object(notify, "notify_restart_leftovers"):
        restart_safety.recover([_entry("EXIT_LONG", 1, now), _entry("BUY", 1, now)], MagicMock(), now=now)
    last = restart_safety.status()["last_restart"]
    assert last["rerun"] == [restart_safety.describe(_entry("EXIT_LONG", 1, now))]
    assert len(last["reported"]) == 1 and last["reported"][0].startswith("BUY LTCUSDT")


# --- The retry queue is saved -----------------------------------------------------

def _saved_retries() -> list:
    state_file.flush()
    return state_file.load(retry_queue.STATE_FILE, [])


def test_a_pending_retry_is_saved_and_dropped_when_it_ends():
    assert retry_queue.enqueue_retry("EXIT_LONG", "LTCUSDT", 80.0, None, "s", {"binance": {"u1"}})
    saved = _saved_retries()
    assert len(saved) == 1 and saved[0]["targets"] == {"binance": ["u1"]} and saved[0]["created_at"] > 0

    job = retry_queue._QUEUE.pop()
    with patch.object(webhook, "_process_trade_job", return_value={"details": [
        {"status": "filled", "uni_id": "u1", "exchange": "binance"},
    ]}):
        retry_queue._run_due_job(job)
    assert _saved_retries() == []


def test_a_young_retry_carries_on_after_a_restart(monkeypatch):
    monkeypatch.setattr(hooks, "RESTART_REPLAY_SECONDS", 600.0)
    retry_queue.enqueue_retry("EXIT_LONG", "LTCUSDT", 80.0, None, "s", {"binance": {"u1"}}, feed="submaster")
    state_file.flush()
    retry_queue.reset()  # the process died

    now = time.time()
    assert retry_queue.restore(now=now) == {"restored": 1, "expired": 0}
    [job] = retry_queue._QUEUE
    assert (job.action, job.ticker, job.targets, job.feed) == ("EXIT_LONG", "LTCUSDT", {"binance": ["u1"]}, "submaster")
    assert job.due_at == pytest.approx(now + retry_queue.RESTORE_DELAY_SECONDS)
    # Still deduped: the same failure again does not queue a second job.
    assert retry_queue.enqueue_retry("EXIT_LONG", "LTCUSDT", 80.0, None, "s", {"binance": {"u1"}},
                                     feed="submaster") is False


def test_an_old_retry_is_announced_as_manual_action_not_run(monkeypatch):
    monkeypatch.setattr(hooks, "RESTART_REPLAY_SECONDS", 600.0)
    retry_queue.enqueue_retry("EXIT_LONG", "LTCUSDT", 80.0, None, "s", {"binance": {"u1"}})
    state_file.flush()
    retry_queue.reset()

    with patch.object(notify, "notify_retry_abandoned") as abandoned, \
            patch.object(retry_queue.stuck_exits, "report") as stuck:
        counts = retry_queue.restore(now=time.time() + 3600)
    assert counts == {"restored": 0, "expired": 1}
    assert retry_queue._QUEUE == []
    assert "engine restarted" in abandoned.call_args.kwargs["why"]
    stuck.assert_called_once()
    assert _saved_retries() == []


def test_a_damaged_retry_file_starts_empty():
    state_file.save(retry_queue.STATE_FILE, [{"action": "BUY"}, "junk", {"nonsense": 1}])
    assert retry_queue.restore() == {"restored": 0, "expired": 0}


# --- The duplicate memory is saved ------------------------------------------------

@pytest.fixture()
def _guard_on(monkeypatch):
    monkeypatch.setattr(hooks, "DUPLICATE_SIGNAL_SECONDS", 30.0)


def test_a_copy_just_after_a_restart_is_still_a_copy(_guard_on):
    key = webhook._signal_key("main", "binance", "BUY", "LTCUSDT", "VWMA", {"u2", "u1"}, None)
    assert webhook._seen_recently(key) is None
    state_file.flush()
    webhook.reset_recent_signals()  # the process died

    assert webhook.restore_recent_signals() == 1
    assert webhook._seen_recently(key) is not None


def test_a_signal_older_than_the_window_is_not_read_back(_guard_on):
    key = webhook._signal_key("main", "binance", "BUY", "LTCUSDT", "VWMA", None, None)
    webhook._seen_recently(key, now=time.time() - 100)
    state_file.flush()
    webhook.reset_recent_signals()
    assert webhook.restore_recent_signals() == 0
    assert webhook._seen_recently(key) is None


def test_a_damaged_memory_file_starts_empty(_guard_on):
    webhook.RECENT_SIGNALS_FILE.write_text(json.dumps([["short"], [[1, 2, 3, 4, 5, 6, 7], "x"], "junk"]),
                                           encoding="utf-8")
    assert webhook.restore_recent_signals() == 0
