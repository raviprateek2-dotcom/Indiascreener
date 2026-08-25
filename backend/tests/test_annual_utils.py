"""
Unit tests for app.services.annual_utils: canonical deduplication of Annual financial periods.
"""

from __future__ import annotations

import datetime as dt

from app.models.fundamentals import Annual
from app.services.annual_utils import dedup_annual_rows


def _make_annual(
    symbol: str,
    fiscal_year: str,
    reported_date: dt.date | None,
    revenue: float | None = None,
    net_profit: float | None = None,
) -> Annual:
    a = Annual()
    a.symbol = symbol
    a.fiscal_year = fiscal_year
    a.reported_date = reported_date
    a.revenue = revenue
    a.net_profit = net_profit
    return a


def test_dedup_annual_rows_prefers_canonical_yyyy_format() -> None:
    # Given conflicting rows for 2026-03-31: fake FY26 vs real 2025-2026
    fake_fy26 = _make_annual(
        "TCS", "FY26", dt.date(2026, 3, 31), revenue=2355.25, net_profit=385.75
    )
    real_2026 = _make_annual(
        "TCS", "2025-2026", dt.date(2026, 3, 31), revenue=267021.0, net_profit=49210.0
    )

    # Given conflicting rows for 2025-03-31: fake FY25 vs real 2024-2025
    fake_fy25 = _make_annual(
        "TCS", "FY25", dt.date(2025, 3, 31), revenue=2067.84, net_profit=333.68
    )
    real_2025 = _make_annual(
        "TCS", "2024-2025", dt.date(2025, 3, 31), revenue=255324.0, net_profit=48553.0
    )

    # Shuffled input order
    input_rows = [fake_fy26, real_2025, fake_fy25, real_2026]

    deduped = dedup_annual_rows(input_rows)

    assert len(deduped) == 2
    # Chronological order: 2024-2025 first, then 2025-2026
    assert deduped[0].fiscal_year == "2024-2025"
    assert deduped[0].revenue == 255324.0
    assert deduped[1].fiscal_year == "2025-2026"
    assert deduped[1].revenue == 267021.0


def test_dedup_annual_rows_preserves_fy_when_no_canonical_row() -> None:
    # A company with only legacy FY## rows (no YYYY-YYYY rows)
    fy24 = _make_annual("HUDCO", "FY24", dt.date(2024, 3, 31), revenue=12000.0)
    fy25 = _make_annual("HUDCO", "FY25", dt.date(2025, 3, 31), revenue=15000.0)

    deduped = dedup_annual_rows([fy25, fy24])

    assert len(deduped) == 2
    assert [d.fiscal_year for d in deduped] == ["FY24", "FY25"]
    assert deduped[1].revenue == 15000.0


def test_dedup_annual_rows_empty_and_single() -> None:
    assert deduped == [] if (deduped := dedup_annual_rows([])) == [] else False
    single = _make_annual("INFY", "2025-2026", dt.date(2026, 3, 31), revenue=178650.0)
    assert dedup_annual_rows([single]) == [single]
