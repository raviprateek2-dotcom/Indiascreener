"""
Tests for the QVGM Factor Rankings composite (factor_rankings.py).

Until Cycle 7 (see CHANGE_LEDGER.md), compute_company_qvgm read four field
names off the screener snapshot row that don't exist there (`pb`, `opm`,
`sales_growth_3y`, `profit_growth_3y`, `return_1y`) -- dict.get() on a
missing key returns None, and _percentile(None, ...) silently returns the
neutral default of 50, so this never raised. It just made Value, Growth,
and Momentum computed from partly-or-entirely fake, always-50 inputs on
every single company's page, with no error to notice.

Runs against the real Postgres test fixture and the real build_snapshot
pipeline (same convention as test_screener_snapshot.py), not a mocked
row dict -- the whole point being verified is that this file's field
names actually match what the snapshot really produces, which a
hand-written mock could get wrong in exactly the same way the original
bug did and never catch it.
"""

from __future__ import annotations

import datetime as dt

from sqlalchemy.orm import Session

from app.models.core import Company, IndexMembership
from app.models.fundamentals import Annual
from app.models.market_data import PriceHistory, TechnicalIndicators, ValuationHistory
from app.services.factor_rankings import compute_company_qvgm

SYM_HI = "ZQFACTORHI"
SYM_LO = "ZQFACTORLO"
SECTOR = "ZQ Factor Test Sector"


def _seed_annual_years(
    db: Session, symbol: str, revenues: list[float], profits: list[float]
) -> None:
    """4 fiscal years, oldest first -- enough for the 3Y CAGR fields
    (_cagr_at needs strictly more than 3 years of history). reported_date
    is set explicitly (Indian FY convention, March 31 close) because
    annual_history orders by that column, not the fiscal_year string --
    real ingestion always populates it, and a row without one sorts
    arbitrarily among ties rather than chronologically."""
    years = [
        ("2021-2022", dt.date(2022, 3, 31)),
        ("2022-2023", dt.date(2023, 3, 31)),
        ("2023-2024", dt.date(2024, 3, 31)),
        ("2024-2025", dt.date(2025, 3, 31)),
    ]
    for (year, reported), revenue, profit in zip(years, revenues, profits, strict=True):
        db.add(
            Annual(
                symbol=symbol,
                fiscal_year=year,
                reported_date=reported,
                basis="consolidated",
                revenue=revenue,
                net_profit=profit,
                roe=45.0 if symbol == SYM_HI else 6.0,
                roce=50.0 if symbol == SYM_HI else 5.0,
                debt_to_equity=0.1 if symbol == SYM_HI else 3.5,
                opm_pct=35.0 if symbol == SYM_HI else 2.0,
            )
        )
    db.commit()


def _seed_two_companies(db: Session) -> None:
    db.add_all(
        [
            Company(symbol=SYM_HI, name="ZQ Factor High Quality Co", sector=SECTOR),
            Company(symbol=SYM_LO, name="ZQ Factor Low Quality Co", sector=SECTOR),
        ]
    )
    db.add_all(
        [
            IndexMembership(
                symbol=SYM_HI, index_name="NIFTY1000", effective_from=dt.date(2020, 1, 1)
            ),
            IndexMembership(
                symbol=SYM_LO, index_name="NIFTY1000", effective_from=dt.date(2020, 1, 1)
            ),
        ]
    )
    db.commit()

    # HI: strong, accelerating revenue/profit -- real growth. LO:
    # shrinking revenue and collapsing profit -- real decline. Both
    # deliberately far more extreme than any real company in the
    # universe so their growth percentiles land at the extremes
    # regardless of what the other ~1000 real companies look like.
    _seed_annual_years(db, SYM_HI, revenues=[1000, 2000, 4000, 9000], profits=[100, 250, 550, 1300])
    _seed_annual_years(db, SYM_LO, revenues=[1000, 700, 400, 150], profits=[100, 20, -50, -200])

    db.add_all(
        [
            ValuationHistory(
                symbol=SYM_HI, date=dt.date(2026, 8, 1), pe=6.0, ptb=0.8, market_cap=50_000
            ),
            ValuationHistory(
                symbol=SYM_LO, date=dt.date(2026, 8, 1), pe=180.0, ptb=25.0, market_cap=50_000
            ),
            TechnicalIndicators(
                symbol=SYM_HI, date=dt.date(2026, 8, 1), rsi_14=75.0, sma_50=120.0, sma_200=100.0
            ),
            TechnicalIndicators(
                symbol=SYM_LO, date=dt.date(2026, 8, 1), rsi_14=15.0, sma_50=80.0, sma_200=100.0
            ),
            PriceHistory(symbol=SYM_HI, date=dt.date(2026, 8, 1), close=100.0, volume=100_000),
            PriceHistory(symbol=SYM_LO, date=dt.date(2026, 8, 1), close=100.0, volume=100_000),
        ]
    )
    db.commit()


def test_growth_score_differentiates_real_growth_from_real_decline(db: Session):
    """Regression test for the `sales_growth_3y`/`profit_growth_3y` field-
    name bug: before the fix, every company's growth_score was exactly
    50, because the field the code read never existed on the snapshot
    row. Two companies with opposite real growth trajectories must now
    get meaningfully different scores, not both land on 50."""
    _seed_two_companies(db)

    hi = compute_company_qvgm(db, SYM_HI)
    lo = compute_company_qvgm(db, SYM_LO)

    assert hi["growth"] > lo["growth"]
    assert hi["growth"] != 50 or lo["growth"] != 50


def test_value_score_favors_the_cheaper_lower_multiple_company(db: Session):
    """Regression test for the `pb`/`ptb` field-name bug -- P/B is 40% of
    the value score, and before the fix that 40% was always a neutral 50
    for every company."""
    _seed_two_companies(db)

    hi = compute_company_qvgm(db, SYM_HI)  # PE 6, P/B 0.8 -- cheap
    lo = compute_company_qvgm(db, SYM_LO)  # PE 180, P/B 25 -- expensive

    assert hi["value"] > lo["value"]


def test_quality_score_favors_higher_operating_margin(db: Session):
    """Regression test for the `opm`/`opm_pct` field-name bug."""
    _seed_two_companies(db)

    hi = compute_company_qvgm(db, SYM_HI)  # OPM 35%
    lo = compute_company_qvgm(db, SYM_LO)  # OPM 2%

    assert hi["quality"] > lo["quality"]


def test_momentum_score_favors_the_stock_trending_above_its_long_term_average(db: Session):
    """Regression test for the `return_1y` field, which never existed on
    the snapshot row at all -- sma_ratio is the real substitute."""
    _seed_two_companies(db)

    hi = compute_company_qvgm(db, SYM_HI)  # sma_50 120 > sma_200 100, RSI 75
    lo = compute_company_qvgm(db, SYM_LO)  # sma_50 80 < sma_200 100, RSI 15

    assert hi["momentum"] > lo["momentum"]


def test_composite_and_sector_rank_favor_the_stronger_company(db: Session):
    _seed_two_companies(db)

    hi = compute_company_qvgm(db, SYM_HI)
    lo = compute_company_qvgm(db, SYM_LO)

    assert hi["composite"] > lo["composite"]
    assert hi["rank_in_sector"] < lo["rank_in_sector"]
    assert hi["total_in_sector"] == lo["total_in_sector"] == 2


def test_unknown_symbol_returns_the_neutral_default_not_a_crash(db: Session):
    result = compute_company_qvgm(db, "ZQNOTACOMPANY")

    assert result["quality"] == 50
    assert result["value"] == 50
    assert result["growth"] == 50
    assert result["momentum"] == 50
    assert result["composite"] == 50
    assert result["rank_in_sector"] is None
