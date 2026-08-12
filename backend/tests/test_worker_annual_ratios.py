"""
_parse_annual_ratio_period -- real captured /historical_stats
(stats=ratios) period labels are "Mon YYYY" (e.g. "Mar 2026"), not an
ISO date, so this can't reuse _annual_fiscal_year_label directly. Only
"Mar" labels are treated as a fiscal year end -- every real sample this
session was March, matching the Apr-Mar Indian FY assumption already
made elsewhere in worker.py; a non-March label would mean a company
with a non-standard fiscal year, unverified against a real response.
"""

from __future__ import annotations

import datetime as dt

from app.worker import _parse_annual_ratio_period


def test_parses_march_label_into_period_end_and_fiscal_year() -> None:
    assert _parse_annual_ratio_period("Mar 2026") == (dt.date(2026, 3, 31), "2025-2026")


def test_leap_year_march_end_date() -> None:
    # 2024 is a leap year, but March always has 31 days regardless --
    # this exists to catch an accidental off-by-one from a naive
    # "days in month" lookup.
    assert _parse_annual_ratio_period("Mar 2024") == (dt.date(2024, 3, 31), "2023-2024")


def test_non_march_label_is_skipped_not_guessed() -> None:
    # No real response has shown a non-March annual period. Rather than
    # assume a calendar-year or Dec-ending convention, this is treated
    # as unrepresentable until a real non-standard-FY company's response
    # is actually captured.
    assert _parse_annual_ratio_period("Jun 2026") is None
    assert _parse_annual_ratio_period("Dec 2025") is None


def test_malformed_label_returns_none() -> None:
    assert _parse_annual_ratio_period("") is None
    assert _parse_annual_ratio_period("2026") is None
    assert _parse_annual_ratio_period("March 2026") is None  # not the 3-letter abbreviation
    assert _parse_annual_ratio_period("Mar twenty26") is None
