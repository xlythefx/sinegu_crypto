"""Scheduled daily/weekly/monthly recaps (binance_abcd.reports + notify_report).

Since 2026-12-01 every recap is on UTC days, covers the day(s) ENDING ON THE
DAY BEFORE it fires (00:15 UTC posts yesterday, complete), and its Return is
the days ADDED — the one computation every screen uses.

No network: the track record fetch is monkeypatched and Telegram is captured.
"""

from __future__ import annotations

import json
import threading
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

import pytest

from binance_abcd import hooks, notify, reports

UTC = timezone.utc
MANILA = ZoneInfo("Asia/Manila")


def _now(text: str) -> datetime:
    return datetime.fromisoformat(text).replace(tzinfo=UTC)


@pytest.fixture()
def sent(monkeypatch):
    """Capture what reaches the channel instead of posting it."""
    messages: list[str] = []
    monkeypatch.setattr(notify, "_send", lambda text, chat_id=None: messages.append(text))
    return messages


@pytest.fixture()
def schedules():
    """The production schedules: daily 00:15, Saturday 00:15, the 1st 00:15 (UTC)."""
    return [
        reports.parse_schedule("daily", "00:15"),
        reports.parse_schedule("weekly", "sat 00:15"),
        reports.parse_schedule("monthly", "1 00:15"),
    ]


# --- Schedule parsing --------------------------------------------------------

def test_parses_the_configured_schedules(schedules):
    daily, weekly, monthly = schedules
    assert (daily.kind, daily.hour, daily.minute) == ("daily", 0, 15)
    assert (weekly.weekday, weekly.hour) == (5, 0)  # 5 = Saturday
    assert monthly.monthday == 1


def test_empty_value_disables_a_report():
    assert reports.parse_schedule("daily", "") is None
    assert reports.parse_schedule("weekly", "   ") is None


@pytest.mark.parametrize("kind,raw", [
    ("daily", "25:00"),
    ("daily", "fri 11:30"),
    ("weekly", "11:30"),
    ("weekly", "funday 11:30"),
    ("monthly", "31 11:30"),   # would silently never fire in February
    ("monthly", "0 11:30"),
])
def test_malformed_schedules_are_rejected(kind, raw):
    with pytest.raises(ValueError):
        reports.parse_schedule(kind, raw)


def test_a_bad_schedule_is_reported_not_raised(monkeypatch):
    """A typo in a recap time must not stop the engine from trading."""
    monkeypatch.setattr(hooks, "REPORT_DAILY_AT", "00:15")
    monkeypatch.setattr(hooks, "REPORT_WEEKLY_AT", "someday 00:15")
    monkeypatch.setattr(hooks, "REPORT_MONTHLY_AT", "")
    schedules, errors = reports.load_schedules()
    assert [s.kind for s in schedules] == ["daily"]
    assert len(errors) == 1 and "weekly" in errors[0]


# --- Firing times ------------------------------------------------------------

def test_last_fire_picks_todays_time_once_it_has_passed(schedules):
    daily = schedules[0]
    assert reports.last_fire(daily, _now("2026-09-07T00:14")).date().isoformat() == "2026-09-06"
    assert reports.last_fire(daily, _now("2026-09-07T00:15")).date().isoformat() == "2026-09-07"


def test_weekly_fires_on_saturday_only(schedules):
    weekly = schedules[1]
    # 2026-09-07 is a Monday; the last Saturday before it is 2026-09-05.
    assert reports.last_fire(weekly, _now("2026-09-07T12:00")).date().isoformat() == "2026-09-05"
    assert reports.next_fire(weekly, _now("2026-09-07T12:00")).date().isoformat() == "2026-09-12"


def test_monthly_fires_on_the_first(schedules):
    monthly = schedules[2]
    assert reports.last_fire(monthly, _now("2026-10-05T09:00")).date().isoformat() == "2026-10-01"
    assert reports.next_fire(monthly, _now("2026-10-05T09:00")).date().isoformat() == "2026-11-01"


def test_monthly_last_still_resolves_per_month_length():
    monthly = reports.parse_schedule("monthly", "last 00:15")
    assert reports.last_fire(monthly, _now("2026-10-05T09:00")).date().isoformat() == "2026-09-30"
    # February, and a leap year: 29 days, found without a hardcoded table.
    assert reports.last_fire(monthly, _now("2028-03-01T09:00")).date().isoformat() == "2028-02-29"


# --- Windows -----------------------------------------------------------------

def test_windows_end_on_the_day_that_just_ended(schedules):
    """00:15 UTC on the 8th posts the 7th, complete: the daily is the 7th, the
    weekly the seven days ending on it, the monthly its month to date."""
    daily, weekly, monthly = schedules
    fire = _now("2026-09-08T00:15")
    assert reports.period_window(daily, fire, UTC) == ("2026-09-07", "2026-09-07")
    assert reports.period_window(weekly, fire, UTC) == ("2026-09-01", "2026-09-07")
    assert reports.period_window(monthly, fire, UTC) == ("2026-09-01", "2026-09-07")


def test_the_monthly_on_the_first_covers_the_whole_previous_month(schedules):
    monthly = schedules[2]
    assert reports.period_window(monthly, _now("2026-10-01T00:15"), UTC) == ("2026-09-01", "2026-09-30")
    assert reports.period_window(monthly, _now("2026-12-01T00:15"), UTC) == ("2026-11-01", "2026-11-30")


def test_saturdays_weekly_is_saturday_to_friday(schedules):
    weekly = schedules[1]
    # Saturday 2026-09-12 → Saturday 5th to Friday 11th.
    assert reports.period_window(weekly, _now("2026-09-12T00:15"), UTC) == ("2026-09-05", "2026-09-11")


def test_the_window_is_cut_in_the_series_calendar_not_the_schedule_one(schedules):
    """The firing instant is one moment; which DATE it is depends on the
    calendar the series is in. 20:00 UTC on the 7th is the 8th in Manila."""
    daily = schedules[0]
    assert reports.period_window(daily, _now("2026-09-07T20:00"), UTC) == ("2026-09-06", "2026-09-06")
    assert reports.period_window(daily, _now("2026-09-07T20:00"), MANILA) == ("2026-09-07", "2026-09-07")


def test_series_timezone_comes_from_the_payload_and_falls_back_to_utc():
    assert str(reports.series_timezone({"timezone": "Asia/Manila"})) == "Asia/Manila"
    assert str(reports.series_timezone({"timezone": "UTC"})) == "UTC"
    assert reports.series_timezone({}) is timezone.utc                      # older API
    assert reports.series_timezone({"timezone": "Mars/Olympus_Mons"}) is timezone.utc


# --- Summarising the series ---------------------------------------------------

# Each day's `assets` add up to its `pct` and `trades`, exactly as the endpoint
# builds them. The days are shaped to exercise the podium: a three-way green
# day, a four-asset day with a loser in fourth, a red day where a loser ranks
# above a winner's absence, and a two-asset day with one loss.
SERIES = [
    {"date": "2026-09-03", "pct": 5.0, "cumulative": 5.0, "trades": 4, "assets": [
        {"symbol": "BTCUSDT", "pct": 3.0, "trades": 2},
        {"symbol": "ETHUSDT", "pct": 1.5, "trades": 1},
        {"symbol": "SOLUSDT", "pct": 0.5, "trades": 1},
    ]},
    {"date": "2026-09-04", "pct": 10.0, "cumulative": 15.0, "trades": 6, "assets": [
        {"symbol": "LTCUSDT", "pct": 7.5, "trades": 3},
        {"symbol": "BTCUSDT", "pct": 2.5, "trades": 1},
        {"symbol": "ETHUSDT", "pct": 0.3, "trades": 1},
        {"symbol": "SOLUSDT", "pct": -0.3, "trades": 1},
    ]},
    {"date": "2026-09-05", "pct": -2.0, "cumulative": 13.0, "trades": 3, "assets": [
        {"symbol": "ETHUSDT", "pct": 0.5, "trades": 1},
        {"symbol": "LTCUSDT", "pct": -2.5, "trades": 2},
    ]},
    {"date": "2026-09-06", "pct": 1.0, "cumulative": 14.0, "trades": 2, "assets": [
        {"symbol": "LTCUSDT", "pct": 1.6, "trades": 1},
        {"symbol": "ETHUSDT", "pct": -0.6, "trades": 1},
    ]},
]


def test_period_return_is_the_days_added():
    """10 − 2 + 1 = +9% — the figure the calendar and Monthly earnings show for
    the same days (it was chained until 2026-12-01: +8.878%)."""
    summary = reports.summarize(SERIES, "2026-09-04", "2026-09-06")
    assert summary["return_pct"] == pytest.approx(9.0)
    assert summary["trading_days"] == 3
    assert summary["winning_days"] == 2
    assert summary["losing_days"] == 1
    assert summary["trades"] == 11
    assert summary["best_pct"] == 10.0
    assert summary["worst_pct"] == -2.0


def test_a_days_assets_are_ranked_best_first_and_add_up_to_its_return():
    summary = reports.summarize(SERIES, "2026-09-04", "2026-09-04")
    assert [a["symbol"] for a in summary["assets"]] == ["LTCUSDT", "BTCUSDT", "ETHUSDT", "SOLUSDT"]
    assert sum(a["pct"] for a in summary["assets"]) == pytest.approx(summary["return_pct"])
    assert sum(a["trades"] for a in summary["assets"]) == summary["trades"]


def test_a_multi_day_window_sums_each_symbols_shares_to_the_return():
    """LTC is 7.5 − 2.5 + 1.6 over the three days; with the days added, the
    shares add up to the period's return too."""
    summary = reports.summarize(SERIES, "2026-09-04", "2026-09-06")
    ranked = {a["symbol"]: a for a in summary["assets"]}
    assert [a["symbol"] for a in summary["assets"]] == ["LTCUSDT", "BTCUSDT", "ETHUSDT", "SOLUSDT"]
    assert ranked["LTCUSDT"]["pct"] == pytest.approx(6.6)
    assert ranked["LTCUSDT"]["trades"] == 6
    assert ranked["ETHUSDT"]["pct"] == pytest.approx(0.2)  # 0.3 + 0.5 − 0.6
    assert sum(a["pct"] for a in summary["assets"]) == pytest.approx(summary["return_pct"])


def test_a_payload_without_assets_still_summarizes():
    """An engine newer than the API posts the recap without the ranking."""
    legacy = [{k: v for k, v in p.items() if k != "assets"} for p in SERIES]
    summary = reports.summarize(legacy, "2026-09-04", "2026-09-04")
    assert summary["assets"] == []
    assert summary["return_pct"] == pytest.approx(10.0)


def test_an_empty_window_is_none_not_zero():
    summary = reports.summarize(SERIES, "2026-09-10", "2026-09-10")
    assert summary["return_pct"] is None
    assert summary["trading_days"] == 0
    assert summary["trades"] == 0
    assert summary["assets"] == []


def test_unparseable_points_are_skipped_not_crashed():
    series = SERIES + [{"date": "2026-09-07", "pct": None, "cumulative": None}, "junk"]
    summary = reports.summarize(series, "2026-09-03", "2026-09-07")
    assert summary["trading_days"] == 4


# --- Message ------------------------------------------------------------------

def test_daily_message_carries_only_percentages_and_trade_counts(sent):
    notify.notify_report("daily", reports.summarize(SERIES, "2026-09-06", "2026-09-06"))
    (text,) = sent
    assert "Daily Report — 6 Sep 2026" in text
    # 2 dp, like the calendar and every screen.
    assert "Return: <b>+1.00%</b>" in text
    assert "Trades closed: 2" in text
    # A single day has no spread to report, and never a count of accounts.
    assert "Best day" not in text
    assert "Trading days" not in text
    # No running total of any kind — dropped 2026-09-14. The recap is the period
    # it names and nothing else.
    assert "All-time" not in text
    assert "Return on capital" not in text


def test_daily_message_ranks_every_asset_with_medals_for_the_podium(sent):
    notify.notify_report("daily", reports.summarize(SERIES, "2026-09-04", "2026-09-04"))
    (text,) = sent
    assert "<b>Assets traded</b>" in text
    assert "🥇 LTCUSDT +7.50% · 3 trades" in text
    assert "🥈 BTCUSDT +2.50% · 1 trade" in text
    assert "🥉 ETHUSDT +0.30% · 1 trade" in text
    # Fourth place is still listed — it is a ranking of everything traded — but
    # off the podium it is plainly numbered.
    assert "4. SOLUSDT -0.30% · 1 trade" in text


def test_medals_follow_rank_even_on_a_loss(sent):
    """The podium is who did best, not who made money: a losing second place is
    still 🥈, with the signed percent saying how it went."""
    notify.notify_report("daily", reports.summarize(SERIES, "2026-09-06", "2026-09-06"))
    (text,) = sent
    assert "🥇 LTCUSDT +1.60% · 1 trade" in text
    assert "🥈 ETHUSDT -0.60% · 1 trade" in text


def test_a_red_day_still_has_its_podium(sent):
    red = [{"date": "2026-09-08", "pct": -1.0, "cumulative": 13.0, "trades": 2, "assets": [
        {"symbol": "LTCUSDT", "pct": -0.4, "trades": 1},
        {"symbol": "BTCUSDT", "pct": -0.6, "trades": 1},
    ]}]
    notify.notify_report("daily", reports.summarize(red, "2026-09-08", "2026-09-08"))
    (text,) = sent
    assert "🥇 LTCUSDT -0.40% · 1 trade" in text
    assert "🥈 BTCUSDT -0.60% · 1 trade" in text


def test_weekly_message_adds_the_day_breakdown(sent):
    notify.notify_report("weekly", reports.summarize(SERIES, "2026-08-31", "2026-09-06"))
    (text,) = sent
    assert "Weekly Report — 31 Aug - 6 Sep 2026" in text
    assert "Return: <b>+14.00%</b>" in text   # 5 + 10 − 2 + 1
    assert "Trading days: 4 (3 up / 1 down)" in text
    assert "Best day: +10.00% · Worst day: -2.00%" in text
    assert "Trades closed: 15" in text
    # The ranking stays on the daily (the owner's layout).
    assert "Assets traded" not in text


def test_monthly_message_names_the_month(sent):
    notify.notify_report("monthly", reports.summarize(SERIES, "2026-09-01", "2026-09-30"))
    (text,) = sent
    assert "Monthly Report — 1 - 30 Sep 2026" in text


def test_a_quiet_period_says_so_rather_than_publishing_zero(sent):
    notify.notify_report("daily", reports.summarize(SERIES, "2026-09-10", "2026-09-10"))
    (text,) = sent
    assert "No trades closed." in text
    assert "Return:" not in text


def test_no_report_ever_names_an_account_or_an_amount(sent):
    """The structural guarantee: the summary comes from /api/public/track-record,
    so there is no private field available to print even by mistake."""
    for kind in ("daily", "weekly", "monthly"):
        notify.notify_report(kind, reports.summarize(SERIES, "2026-09-03", "2026-09-06"))
    blob = "\n".join(sent)
    # A ticker ends in USDT (LTCUSDT) and is public on every entry already; an
    # AMOUNT is a number followed by the unit, which is what the space catches.
    for forbidden in (" USDT", "$", "account", "uni_id", "balance"):
        assert forbidden not in blob


# --- Runner -------------------------------------------------------------------

@pytest.fixture()
def track_record(monkeypatch):
    """Serve a canned track record per exchange; a test can swap either entry
    (None = the fetch failed) or the whole payload."""
    series = SERIES + [{"date": "2026-09-07", "pct": 0.5, "trades": 1,
                        "assets": [{"symbol": "LTCUSDT", "pct": 0.5, "trades": 1}]}]
    payload = {"success": True, "available": True, "timezone": "UTC", "series": series}
    box = {"payload": payload, "by_exchange": {}}
    monkeypatch.setattr(hooks, "EXCHANGES", ("binance",))
    monkeypatch.setattr(
        reports, "fetch_track_record",
        lambda exchange=None: box["by_exchange"].get(exchange, box["payload"]),
    )
    return box


def _state():
    return json.loads(reports.STATE_FILE.read_text("utf-8"))


def test_first_run_seeds_silently(schedules, track_record, sent):
    """A deploy must not immediately fire a daily, a weekly and a monthly."""
    reports.run_once(schedules, UTC, _now("2026-09-07T12:00"))
    assert sent == []
    assert _state() == {
        "daily": {"binance": "2026-09-07"},
        "weekly": {"binance": "2026-09-05"},
        "monthly": {"binance": "2026-09-01"},
    }


def test_the_next_due_period_posts_yesterday_once(schedules, track_record, sent):
    reports.run_once(schedules, UTC, _now("2026-09-07T12:00"))   # seed
    reports.run_once(schedules, UTC, _now("2026-09-08T00:16"))   # daily due
    assert len(sent) == 1
    assert "Daily Report — 7 Sep 2026" in sent[0] and "+0.50%" in sent[0]

    reports.run_once(schedules, UTC, _now("2026-09-08T00:17"))   # same period
    assert len(sent) == 1


def test_a_missed_report_is_caught_up_inside_the_window(schedules, track_record, sent, monkeypatch):
    monkeypatch.setattr(hooks, "REPORT_CATCHUP_HOURS", 12.0)
    reports.run_once(schedules, UTC, _now("2026-09-07T12:00"))
    reports.run_once(schedules, UTC, _now("2026-09-08T08:45"))  # 8.5h late
    assert len(sent) == 1


def test_a_stale_report_is_dropped_not_posted_late(schedules, track_record, sent, monkeypatch):
    monkeypatch.setattr(hooks, "REPORT_CATCHUP_HOURS", 12.0)
    reports.run_once(schedules, UTC, _now("2026-09-07T12:00"))
    reports.run_once(schedules, UTC, _now("2026-09-09T00:10"))  # >12h past 09-08 00:15
    assert sent == []
    # ...and it is marked done, so it never posts later either. 09-09's own 00:15
    # has not passed yet at 00:10, so the period marked is 09-08's.
    assert _state()["daily"]["binance"] == "2026-09-08"


def test_an_unavailable_track_record_defers_rather_than_marking_done(schedules, track_record, sent):
    """A failed read is not 'nothing happened' — same rule as the pollers."""
    reports.run_once(schedules, UTC, _now("2026-09-07T12:00"))
    available = track_record["payload"]
    track_record["payload"] = None  # backend down
    reports.run_once(schedules, UTC, _now("2026-09-08T00:16"))
    assert sent == []
    assert _state()["daily"]["binance"] == "2026-09-07"

    track_record["payload"] = available  # backend back
    reports.run_once(schedules, UTC, _now("2026-09-08T00:20"))
    assert len(sent) == 1


def test_nothing_published_yet_is_skipped_quietly(schedules, track_record, sent):
    reports.run_once(schedules, UTC, _now("2026-09-07T12:00"))
    track_record["payload"] = {"success": True, "available": False, "series": []}
    reports.run_once(schedules, UTC, _now("2026-09-08T00:16"))
    assert sent == []
    assert _state()["daily"]["binance"] == "2026-09-08"


# --- One recap per exchange -----------------------------------------------------

def test_each_enabled_exchange_gets_its_own_recap(schedules, track_record, sent, monkeypatch):
    """The channel labels every entry `· Binance` / `· MEXC`; the recap reads
    the same way — one message per venue, each from that venue's own slice."""
    monkeypatch.setattr(hooks, "EXCHANGES", ("binance", "mexc"))
    mexc_series = [{"date": "2026-09-07", "pct": 2.0, "trades": 1,
                    "assets": [{"symbol": "ETH_USDT", "pct": 2.0, "trades": 1}]}]
    track_record["by_exchange"] = {
        "binance": {"available": True, "timezone": "UTC",
                    "series": [{"date": "2026-09-07", "pct": 1.0, "trades": 2, "assets": []}]},
        "mexc": {"available": True, "timezone": "UTC", "series": mexc_series},
    }
    reports.run_once(schedules, UTC, _now("2026-09-07T12:00"))   # seed
    reports.run_once(schedules, UTC, _now("2026-09-08T00:16"))   # daily due
    assert len(sent) == 2
    binance, mexc = sent
    assert "Daily Report — 7 Sep 2026 · Binance" in binance and "+1.00%" in binance
    assert "Daily Report — 7 Sep 2026 · MEXC" in mexc and "+2.00%" in mexc and "ETH_USDT" in mexc
    assert _state()["daily"] == {"binance": "2026-09-08", "mexc": "2026-09-08"}


def test_an_exchange_without_a_record_posts_nothing(schedules, track_record, sent, monkeypatch):
    """The master has no MEXC account yet: no "No trades closed" for it — a
    recap for a venue nobody trades is noise — and it is marked done."""
    monkeypatch.setattr(hooks, "EXCHANGES", ("binance", "mexc"))
    track_record["by_exchange"] = {"mexc": {"available": False, "series": []}}
    reports.run_once(schedules, UTC, _now("2026-09-07T12:00"))
    reports.run_once(schedules, UTC, _now("2026-09-08T00:16"))
    assert len(sent) == 1 and "· Binance" in sent[0]
    assert _state()["daily"]["mexc"] == "2026-09-08"


def test_one_exchange_failing_to_fetch_retries_alone(schedules, track_record, sent, monkeypatch):
    monkeypatch.setattr(hooks, "EXCHANGES", ("binance", "mexc"))
    track_record["by_exchange"] = {"mexc": None}   # MEXC slice unreadable
    reports.run_once(schedules, UTC, _now("2026-09-07T12:00"))
    reports.run_once(schedules, UTC, _now("2026-09-08T00:16"))
    assert len(sent) == 1 and "· Binance" in sent[0]
    assert _state()["daily"] == {"binance": "2026-09-08", "mexc": "2026-09-07"}

    track_record["by_exchange"] = {}   # back
    reports.run_once(schedules, UTC, _now("2026-09-08T00:20"))
    assert len(sent) == 2 and "· MEXC" in sent[1]   # Binance is NOT re-posted


def test_a_legacy_state_file_counts_for_every_exchange(schedules, track_record, sent, monkeypatch):
    """The pre-per-exchange file held one date per kind. Upgrading must neither
    re-post the period it names nor drop it."""
    monkeypatch.setattr(hooks, "EXCHANGES", ("binance", "mexc"))
    reports.STATE_FILE.write_text(
        json.dumps({"daily": "2026-09-08", "weekly": "2026-09-05", "monthly": "2026-09-01"}), "utf-8",
    )
    reports.run_once(schedules, UTC, _now("2026-09-08T00:16"))
    assert sent == []   # already posted, for both

    reports.run_once(schedules, UTC, _now("2026-09-09T00:16"))
    assert len(sent) == 2
    assert _state()["daily"] == {"binance": "2026-09-09", "mexc": "2026-09-09"}


def test_reporter_is_off_when_disabled(monkeypatch):
    monkeypatch.setattr(hooks, "REPORT_ENABLED", False)
    assert reports.start_reporter(threading.Event()) is None


def test_reporter_survives_an_unknown_timezone(monkeypatch, sent):
    monkeypatch.setattr(hooks, "REPORT_TIMEZONE", "Mars/Olympus_Mons")
    alerts: list[tuple] = []
    monkeypatch.setattr(notify, "notify_error", lambda ctx, detail: alerts.append((ctx, detail)))
    assert reports.start_reporter(threading.Event()) is None
    assert alerts and "Mars/Olympus_Mons" in alerts[0][1]


def test_a_corrupt_state_file_is_treated_as_a_fresh_seed(schedules, track_record, sent):
    reports.STATE_FILE.write_text("{not json", encoding="utf-8")
    reports.run_once(schedules, UTC, _now("2026-09-08T00:16"))
    # The file EXISTS, so this is not a first run — it posts rather than seeding.
    assert len(sent) == 1
    assert _state()["daily"]["binance"] == "2026-09-08"


# --- Preview (test message) -----------------------------------------------------

@pytest.fixture()
def routed(monkeypatch):
    """Capture every send WITH its destination, so a test can tell the admin
    chat from the public channel."""
    messages: list[tuple[str, str]] = []
    monkeypatch.setattr(hooks, "TELEGRAM_CHAT_ID", "public-chat")
    monkeypatch.setattr(hooks, "TELEGRAM_ADMIN_CHAT_ID", "admin-chat")
    monkeypatch.setattr(
        notify, "_send",
        lambda text, chat_id=None: messages.append((chat_id or hooks.TELEGRAM_CHAT_ID, text)),
    )
    monkeypatch.setattr(notify.discord_notify, "post", lambda *a, **k: messages.append(("discord", a[0])))
    return messages


@pytest.fixture()
def utc_reports(monkeypatch):
    monkeypatch.setattr(hooks, "REPORT_TIMEZONE", "UTC")
    monkeypatch.setattr(hooks, "REPORT_DAILY_AT", "00:15")


def test_preview_goes_to_the_admin_chat_only_and_is_the_real_message(routed, track_record, utc_reports):
    """A preview is the recap the public channel WOULD get — same renderer —
    but delivered to the admin chat with a test banner, never to the channel
    or the Discord mirror, and without stamping the state file."""
    texts = reports.preview("daily", _now("2026-09-07T19:00"))   # fired now: covers the 6th

    assert len(texts) == 1
    real = notify.render_report("daily", reports.summarize(SERIES, "2026-09-06", "2026-09-06"), exchange="Binance")
    assert texts[0] == real
    assert "Daily Report — 6 Sep 2026 · Binance" in real

    assert [dest for dest, _ in routed] == ["admin-chat"]
    (_, delivered), = routed
    assert delivered.startswith("🧪 <b>TEST — preview of the daily recap</b>")
    assert delivered.endswith(real)
    assert not reports.STATE_FILE.exists()


def test_preview_on_a_given_day_renders_that_days_recap(routed, track_record, utc_reports):
    """`preview daily 2026-09-05` is the recap OF the 5th (it fires on the 6th)
    — the way to see a real sample on a quiet day."""
    (text,) = reports.preview("daily", on=datetime(2026, 9, 5).date())
    assert "Daily Report — 5 Sep 2026 · Binance" in text
    assert text == notify.render_report("daily", reports.summarize(SERIES, "2026-09-05", "2026-09-05"), exchange="Binance")


def test_preview_skips_an_exchange_with_no_record(routed, track_record, utc_reports):
    track_record["payload"] = {"success": True, "available": False}
    assert reports.preview("daily", _now("2026-09-07T19:00")) == []
    assert routed == []


def test_preview_refuses_a_disabled_or_unknown_kind(monkeypatch):
    monkeypatch.setattr(hooks, "REPORT_WEEKLY_AT", "")
    with pytest.raises(reports.PreviewUnavailable):
        reports.preview("weekly")
    with pytest.raises(reports.PreviewUnavailable):
        reports.preview("hourly")


# --- POST /admin/reports/preview (the Bot Engine page's buttons) ------------------

SECRET = "test-webhook-secret"


def test_preview_endpoint_needs_the_admin_secret(client):
    assert client.post("/admin/reports/preview", json={"kind": "daily"}).status_code == 403


def test_preview_endpoint_renders_sends_and_reports_the_day(client, routed, track_record, utc_reports):
    response = client.post(
        "/admin/reports/preview",
        json={"kind": "daily", "on": "2026-09-05"},
        headers={"X-Admin-Secret": SECRET},
    )
    assert response.status_code == 200
    body = response.get_json()
    assert body["kind"] == "daily" and body["on"] == "2026-09-05"
    (message,) = body["messages"]
    assert message["html"].startswith("📅 <b>Daily Report — 5 Sep 2026 · Binance</b>")
    # The page shows the plain text; no Telegram markup leaks into it.
    assert message["text"].startswith("📅 Daily Report — 5 Sep 2026 · Binance")
    assert "<b>" not in message["text"]
    assert [dest for dest, _ in routed] == ["admin-chat"]


def test_preview_endpoint_resolves_yesterday_in_the_report_timezone(client, routed, track_record, utc_reports, monkeypatch):
    """'yesterday' is decided on the server in REPORT_TIMEZONE (UTC), never by
    the browser's clock — an admin in Manila still gets the UTC day."""

    class _Clock(datetime):
        @classmethod
        def now(cls, tz=None):
            return datetime(2026, 9, 7, 0, 30, tzinfo=UTC).astimezone(tz)  # 08:30 Manila on the 7th

    import binance_abcd.routes.admin as admin_routes
    monkeypatch.setattr(admin_routes, "datetime", _Clock)
    response = client.post(
        "/admin/reports/preview", json={"kind": "daily", "on": "yesterday"}, headers={"X-Admin-Secret": SECRET},
    )
    assert response.status_code == 200
    assert response.get_json()["on"] == "2026-09-06"
    assert "6 Sep 2026" in response.get_json()["messages"][0]["text"]


@pytest.mark.parametrize("body,status", [
    ({"kind": "hourly"}, 422),
    ({"kind": "daily", "on": "not-a-date"}, 400),
])
def test_preview_endpoint_rejects_bad_input(client, track_record, body, status):
    response = client.post("/admin/reports/preview", json=body, headers={"X-Admin-Secret": SECRET})
    assert response.status_code == status
