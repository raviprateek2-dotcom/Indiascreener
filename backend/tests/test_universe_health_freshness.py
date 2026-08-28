"""Step 3 (ultra-stability): freshness is computed, not hardcoded.

These are pure-function tests for the expected-trading-day + staleness logic;
they need no DB and prove the signal is correct across weekends and a date
rollover (the class of bug behind the old literal TARGET_DATE = "2026-08-27").
"""

from __future__ import annotations

import datetime as dt

from app.services.universe_health import (
    _last_trading_day,
    _shift_business_days,
    is_daily_vertical_stale,
)


def test_last_trading_day_on_weekday_is_same_day():
    # Fri 2026-08-28
    assert _last_trading_day(dt.date(2026, 8, 28)) == dt.date(2026, 8, 28)


def test_last_trading_day_on_weekend_rolls_back_to_friday():
    # Sat 2026-08-29 and Sun 2026-08-30 both expect Fri 2026-08-28
    assert _last_trading_day(dt.date(2026, 8, 29)) == dt.date(2026, 8, 28)
    assert _last_trading_day(dt.date(2026, 8, 30)) == dt.date(2026, 8, 28)


def test_shift_business_days_skips_weekend():
    # 1 business day before Mon 2026-08-31 is Fri 2026-08-28
    assert _shift_business_days(dt.date(2026, 8, 31), 1) == dt.date(2026, 8, 28)


def test_fresh_when_latest_equals_expected():
    today = dt.date(2026, 8, 28)  # Friday
    assert is_daily_vertical_stale("2026-08-28", "price", today) is False


def test_one_day_behind_is_within_tolerance():
    # tolerance = 1 business day: Thu data on Fri is still fresh
    today = dt.date(2026, 8, 28)  # Friday
    assert is_daily_vertical_stale("2026-08-27", "price", today) is False


def test_two_days_behind_is_stale():
    today = dt.date(2026, 8, 28)  # Friday; floor = Thu 08-27
    assert is_daily_vertical_stale("2026-08-26", "price", today) is True


def test_missing_is_stale():
    today = dt.date(2026, 8, 28)
    assert is_daily_vertical_stale(None, "price", today) is True
    assert is_daily_vertical_stale("NONE", "price", today) is True


def test_weekend_check_uses_last_friday_not_saturday():
    # On Sat, current-through-Friday data must NOT read as stale (the old
    # hardcoded-literal bug would have mismarked this on every rollover).
    saturday = dt.date(2026, 8, 29)
    assert is_daily_vertical_stale("2026-08-28", "price", saturday) is False
    assert is_daily_vertical_stale("2026-08-27", "price", saturday) is False
