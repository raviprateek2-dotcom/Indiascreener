"""Pure-function tests for the completeness classifiers (ultra-stability Step 4).

These pin the recency contracts and the two DB-format quirks the live data
exposed: annual fiscal_year appears as both 'FY26' and '2025-2026', and
quarter labels don't string-sort chronologically ('Q4FY26' vs 'Q1FY27').
"""

from __future__ import annotations

import datetime as dt

from app.services.data_completeness import (
    _annual_fy_year,
    _quarter_end_date,
    classify_annual,
    classify_daily,
    classify_periodic_date,
    classify_quarterly,
)

TODAY = dt.date(2026, 8, 28)  # Friday


# --- annual fiscal-year parsing (both DB formats) ---------------------------
def test_annual_fy_year_fy_format():
    assert _annual_fy_year("FY26") == 2026


def test_annual_fy_year_range_format():
    assert _annual_fy_year("2025-2026") == 2026


def test_annual_fy_year_bad():
    assert _annual_fy_year(None) is None
    assert _annual_fy_year("garbage") is None


# --- quarter end-date + chronological ordering ------------------------------
def test_quarter_end_dates():
    assert _quarter_end_date("Q4FY26") == dt.date(2026, 3, 31)
    assert _quarter_end_date("Q1FY27") == dt.date(2026, 6, 30)


def test_q1fy27_is_later_than_q4fy26():
    # the exact case string-max gets wrong
    assert _quarter_end_date("Q1FY27") > _quarter_end_date("Q4FY26")


# --- daily classifier -------------------------------------------------------
def test_daily_ok():
    assert classify_daily("2026-08-28", "price", False, TODAY) == "ok"


def test_daily_source_unavailable_wins_over_missing():
    assert classify_daily(None, "price", True, TODAY) == "source_unavailable"


def test_daily_missing():
    assert classify_daily("NONE", "price", False, TODAY) == "missing"


def test_daily_stale():
    assert classify_daily("2026-08-20", "price", False, TODAY) == "stale"


# --- annual classifier ------------------------------------------------------
def test_annual_ok_current_year():
    assert classify_annual("FY26", False, TODAY) == "ok"
    assert classify_annual("2025-2026", False, TODAY) == "ok"


def test_annual_missing():
    assert classify_annual(None, False, TODAY) == "missing"


def test_annual_source_unavailable():
    assert classify_annual(None, True, TODAY) == "source_unavailable"


# --- quarterly / shareholding periodic --------------------------------------
def test_quarterly_ok_recent():
    assert classify_quarterly("Q1FY27", False, TODAY) == "ok"


def test_quarterly_stale_old():
    # Q1FY25 ended 2024-06-30, far beyond the 210-day tolerance
    assert classify_quarterly("Q1FY25", False, TODAY) == "stale"


def test_shareholding_ok_and_stale():
    assert classify_periodic_date(dt.date(2026, 6, 30), "shareholding", False, TODAY) == "ok"
    assert classify_periodic_date(dt.date(2025, 6, 30), "shareholding", False, TODAY) == "stale"
    assert classify_periodic_date(None, "shareholding", False, TODAY) == "missing"
