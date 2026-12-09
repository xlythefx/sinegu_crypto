"""fee_receipts.unsent / remember / load_sent — the list of receipts the
backend already accepted, which stops the MEXC and Bybit pollers re-POSTing
the same charge every tick on a quiet account (seen on prod 2026-12-09)."""

from __future__ import annotations

import json

from binance_abcd.fee_receipts import (
    FEE_OVERLAP_MS,
    load_sent,
    receipt_key,
    remember,
    save_sent,
    unsent,
)

MARK = 1_800_000_000_000


def _r(ref, *, kind="fill", symbol="LTCUSDT", at=MARK):
    return {"kind": kind, "symbol": symbol, "ref": ref, "charged_at": at}


def test_the_key_tells_kind_symbol_and_ref_apart():
    keys = {receipt_key(_r(1)), receipt_key(_r(1, kind="funding")),
            receipt_key(_r(1, symbol="BTCUSDT")), receipt_key(_r(2))}
    assert len(keys) == 4
    # A numeric ref read back from JSON is the same key.
    assert receipt_key(_r(7)) == receipt_key(_r("7"))
    assert receipt_key(_r(1, symbol="ltcusdt")) == receipt_key(_r(1))


def test_unsent_drops_only_what_was_accepted():
    accepted = {receipt_key(_r(1)): MARK}
    assert unsent([_r(1), _r(2)], accepted) == [_r(2)]
    assert unsent([_r(1)], {}) == [_r(1)]


def test_a_coin_with_a_new_close_sends_its_receipts_again():
    """The backend rebases a close only when a fees POST names its pair."""
    accepted = {receipt_key(_r(1)): MARK, receipt_key(_r(2, symbol="BTCUSDT")): MARK}
    out = unsent([_r(1), _r(2, symbol="BTCUSDT")], accepted, resend_symbols={"ltcusdt"})
    assert out == [_r(1)]


def test_remember_keeps_only_what_the_next_overlap_can_return():
    old = {receipt_key(_r(1, at=MARK - FEE_OVERLAP_MS - 1)): MARK - FEE_OVERLAP_MS - 1}
    kept = remember(old, [_r(2, at=MARK - 1000), _r(3, at=MARK)], MARK)
    assert set(kept) == {receipt_key(_r(2)), receipt_key(_r(3))}
    # Exactly on the floor is already outside (the builders keep `at > floor`).
    assert remember({}, [_r(4, at=MARK - FEE_OVERLAP_MS)], MARK) == {}


def test_remember_skips_a_row_with_no_time():
    assert remember({}, [{"kind": "fill", "symbol": "X", "ref": 1}], MARK) == {}


def test_the_file_round_trips_and_a_bad_one_reads_as_empty(tmp_path):
    path = tmp_path / "sent.json"
    save_sent(path, {"key1": {receipt_key(_r(1)): MARK}})
    assert load_sent(path) == {"key1": {receipt_key(_r(1)): MARK}}

    assert load_sent(tmp_path / "missing.json") == {}
    path.write_text("{not json")
    assert load_sent(path) == {}
    path.write_text(json.dumps(["a list"]))
    assert load_sent(path) == {}
    path.write_text(json.dumps({"key1": "not a dict", "key2": {"k": "x"}, "key3": {"k": 5}}))
    assert load_sent(path) == {"key3": {"k": 5}}
