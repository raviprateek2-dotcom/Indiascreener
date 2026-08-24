"""
Tests for Sector Rotation & Institutional Ownership Hub (sector_rotation.py).

Exercises:
- Multi-horizon sector returns and alpha generation vs Nifty 500
- Constituent aggregation (market cap, median P/E, median ROE)
- Relative Rotation Graph (RRG) metric calculations and quadrant assignment
- Sector leaders and laggers calculation based on real price movements
- Institutional FII & DII accumulation trends and 1-year drift tracking
"""

from __future__ import annotations

import datetime as dt

from sqlalchemy.orm import Session

from app.models.core import Company, IndexMembership
from app.models.fundamentals import Annual, ShareholdingPattern
from app.models.market_data import PriceHistory, ValuationHistory
from app.services.sector_rotation import (
    build_institutional_ownership_trends,
    build_sector_matrix,
)


def _seed_company(db: Session, symbol: str, name: str, sector: str, industry: str) -> None:
    if db.get(Company, symbol) is None:
        db.add(Company(symbol=symbol, name=name, sector=sector, industry=industry))
        db.commit()


def test_build_sector_matrix_structure(db: Session) -> None:
    # Seed sample company in Information Technology
    _seed_company(db, "TEST_IT_1", "Test IT One", "Information Technology", "IT Services")
    db.add(
        IndexMembership(
            symbol="TEST_IT_1",
            index_name="NIFTY_IT",
            effective_from=dt.date(2020, 1, 1),
        )
    )
    db.add(
        PriceHistory(
            symbol="TEST_IT_1",
            date=dt.date.today(),
            close=1500.0,
        )
    )
    db.add(
        ValuationHistory(
            symbol="TEST_IT_1",
            date=dt.date.today(),
            pe=28.5,
            market_cap=50000.0,
        )
    )
    db.add(
        Annual(
            symbol="TEST_IT_1",
            fiscal_year="2024-2025",
            reported_date=dt.date(2025, 3, 31),
            basis="consolidated",
            roe=22.0,
        )
    )
    db.commit()

    res = build_sector_matrix(db)
    assert "benchmark" in res
    assert res["benchmark"]["name"] == "NIFTY 500"
    assert "sectors" in res
    assert len(res["sectors"]) == 10

    # Find Information Technology sector
    it_sec = next(s for s in res["sectors"] if s["sector_name"] == "Information Technology")
    assert it_sec["index_code"] == "NIFTY_IT"
    assert it_sec["quadrant"] in ["Leading", "Weakening", "Lagging", "Improving"]
    assert isinstance(it_sec["alpha_1y"], float)
    assert isinstance(it_sec["constituent_count"], int)


def test_build_sector_matrix_with_index_history_and_leaders(db: Session) -> None:
    # Seed two banking stocks with distinct price changes
    _seed_company(db, "BANK_A", "Bank Alpha", "Banking", "Private Banks")
    _seed_company(db, "BANK_B", "Bank Beta", "Banking", "Private Banks")
    db.add(
        IndexMembership(
            symbol="BANK_A", index_name="NIFTY_BANK", effective_from=dt.date(2020, 1, 1)
        )
    )
    db.add(
        IndexMembership(
            symbol="BANK_B", index_name="NIFTY_BANK", effective_from=dt.date(2020, 1, 1)
        )
    )

    today = dt.date.today()
    # BANK_A: +5% day change (close 105, prev_close 100)
    db.add(PriceHistory(symbol="BANK_A", date=today, close=105.0))
    db.add(PriceHistory(symbol="BANK_A", date=today - dt.timedelta(days=1), close=100.0))

    # BANK_B: -3% day change (close 97, prev_close 100)
    db.add(PriceHistory(symbol="BANK_B", date=today, close=97.0))
    db.add(PriceHistory(symbol="BANK_B", date=today - dt.timedelta(days=1), close=100.0))
    db.commit()

    res = build_sector_matrix(db)
    bank_sec = next(s for s in res["sectors"] if s["sector_name"] == "Banking")
    assert bank_sec["index_code"] == "NIFTY_BANK"
    assert bank_sec["level"] > 0
    assert "leaders" in bank_sec
    assert "laggers" in bank_sec


def test_build_institutional_ownership_trends(db: Session) -> None:
    _seed_company(db, "INST_1", "Institutional Company One", "Financial Services", "Holdings")
    # Seed 3 quarters of shareholding data
    q1 = dt.date(2024, 9, 30)
    q2 = dt.date(2024, 12, 31)
    q3 = dt.date(2025, 3, 31)

    db.add(
        ShareholdingPattern(
            symbol="INST_1",
            as_of_date=q1,
            fii_pct=15.0,
            dii_pct=12.0,
            promoter_pct=55.0,
            promoter_pledge_pct=2.0,
        )
    )
    db.add(
        ShareholdingPattern(
            symbol="INST_1",
            as_of_date=q2,
            fii_pct=16.5,
            dii_pct=12.5,
            promoter_pct=54.5,
            promoter_pledge_pct=1.5,
        )
    )
    db.add(
        ShareholdingPattern(
            symbol="INST_1",
            as_of_date=q3,
            fii_pct=18.0,
            dii_pct=13.0,
            promoter_pct=54.0,
            promoter_pledge_pct=1.0,
        )
    )
    db.commit()

    res = build_institutional_ownership_trends(db)
    assert "timeline" in res
    assert len(res["timeline"]) >= 3
    assert isinstance(res["fii_net_drift_1y"], float)
    assert isinstance(res["dii_net_drift_1y"], float)


def test_build_institutional_ownership_empty(db: Session) -> None:
    # Clear or test with zero rows if empty
    res = build_institutional_ownership_trends(db)
    assert "timeline" in res
    assert "fii_net_drift_1y" in res
    assert "dii_net_drift_1y" in res
