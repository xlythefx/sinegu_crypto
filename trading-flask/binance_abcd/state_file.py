"""Small JSON state files in ``out/`` that must survive a restart (2026-12-13).

Shared by the duplicate-signal memory, the retry queue and the in-flight
signal journal. Three rules:
- A write is atomic (temp file + os.replace), so a crash mid-write leaves the
  previous file, never half of one.
- Nothing here raises. An unreadable file reads as `default`, an unwritable
  one is logged: losing restart memory must never stop a signal.
- The signal path never waits for the disk: save_later() hands the write to
  one background thread, which writes the LATEST state of each file (a burst
  of changes is one write). flush() writes what is pending now — at a stop,
  and in tests.
"""

from __future__ import annotations

import json
import logging
import os
import tempfile
import threading
from pathlib import Path
from typing import Any, Callable

log = logging.getLogger(__name__)

_pending: dict[Path, Callable[[], Any]] = {}
_pending_lock = threading.Lock()
_wake = threading.Event()
_writer: threading.Thread | None = None
# One flush at a time: a stop's flush() must wait for a write the background
# thread already took off the list, or the process could exit before it lands.
_write_lock = threading.Lock()


def save_later(path: Path, snapshot: Callable[[], Any]) -> None:
    """Write `snapshot()` to `path` soon, off the caller's thread. The
    snapshot is taken at write time, so only the newest state is written."""
    global _writer
    with _pending_lock:
        _pending[Path(path)] = snapshot
        if _writer is None or not _writer.is_alive():
            _writer = threading.Thread(target=_write_loop, name="state-writer", daemon=True)
            _writer.start()
    _wake.set()


def flush() -> None:
    """Write everything pending, now, on this thread (after any write the
    background thread has in hand)."""
    with _write_lock:
        with _pending_lock:
            items = list(_pending.items())
            _pending.clear()
        for path, snapshot in items:
            try:
                data = snapshot()
            except Exception:  # noqa: BLE001 - a broken snapshot must not stop the others
                log.exception("could not snapshot state for %s", path)
                continue
            save(path, data)


def _write_loop() -> None:
    while True:
        _wake.wait()
        _wake.clear()
        flush()


def load(path: Path, default: Any) -> Any:
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
    except FileNotFoundError:
        return default
    except (OSError, ValueError):
        log.warning("state file %s unreadable — starting empty", path)
        return default
    return data if isinstance(data, type(default)) else default


def save(path: Path, data: Any) -> None:
    directory = os.path.dirname(os.path.abspath(path))
    tmp = None
    try:
        os.makedirs(directory, exist_ok=True)
        fd, tmp = tempfile.mkstemp(dir=directory, prefix=f".{Path(path).stem}-", suffix=".json")
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(data, f, default=str)
        os.replace(tmp, path)
        tmp = None
    except OSError:
        log.exception("could not write state file %s", path)
    finally:
        if tmp is not None:
            try:
                os.unlink(tmp)
            except OSError:
                pass
