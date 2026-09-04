"""
Tests for Executive Investment Snapshot & Evidence Service (investment_snapshot.py).
Exercises:
- 7 Canonical Score Dimensions (Financial Quality, Business Quality, Forensic Risk,
  Valuation, Balance Sheet, Capital Allocation, Momentum).
- BFSI / Banking Model adaptation (CAMEL, RoA, CRAR vs Corporate ROCE, D/E, Altman Z).
- 3-Year historical score trajectory (direction of travel: Improving, Stable, Deteriorating).
- Sector peer relative percentile ranking.
- Full 6-step Evidence audit trail generation.
- API endpoint /companies/{symbol}/snapshot-scores.
"""

from __future__ import annotations

import datetime as dt

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.core import Company
from app.models.fundamentals import Annual, ShareholdingPattern
from app.services.investment_snapshot import compute_investment_snapshot


def _seed_company(
    db: Session,
    symbol: str,
    name: str = "Test Corp",
    sector: str = "Technology",
    industry: str = "IT Services",
) -> None:
    if db.get(Company, symbol) is None:
        db.add(Company(symbol=symbol, name=name, sector=sector, industry=industry))
        db.commit()


def test_investment_snapshot_insufficient_data(db: Session) -> None:
    sym = "TEST_SNAP_INSUF"
    _seed_company(db, sym)

    res = compute_investment_snapshot(db, sym)
    assert res["has_sufficient_data"] is False
    assert "No audited annual fundamentals found" in res["reason"]


def test_investment_snapshot_corporate(db: Session) -> None:
    sym = "TEST_SNAP_CORP"
    _seed_company(db, sym, name="Tech Leader Ltd", sector="Technology", industry="IT Services")

    # Seed 3 years of financials for 3Y trajectory
    # FY23 (T-2)
    db.add(
        Annual(
            symbol=sym,
            fiscal_year="2022-2023",
            reported_date=dt.date(2023, 3, 31),
            basis="consolidated",
            revenue=8000.0,
            net_profit=1200.0,
            operating_cash_flow=1300.0,
            fcf=1000.0,
            roce=24.0,
            roe=22.0,
            opm_pct=21.0,
            debt_to_equity=0.05,
            interest_coverage=25.0,
            current_ratio=2.1,
            total_debt=50.0,
            cash=800.0,
            total_assets=6000.0,
            total_equity=4500.0,
            shares_outstanding=100.0,
        )
    )
    # FY24 (T-1)
    db.add(
        Annual(
            symbol=sym,
            fiscal_year="2023-2024",
            reported_date=dt.date(2024, 3, 31),
            basis="consolidated",
            revenue=9500.0,
            net_profit=1500.0,
            operating_cash_flow=1650.0,
            fcf=1300.0,
            roce=26.0,
            roe=24.0,
            opm_pct=22.5,
            debt_to_equity=0.04,
            interest_coverage=30.0,
            current_ratio=2.3,
            total_debt=40.0,
            cash=1100.0,
            total_assets=7200.0,
            total_equity=5500.0,
            shares_outstanding=100.0,
        )
    )
    # FY25 (T0)
    db.add(
        Annual(
            symbol=sym,
            fiscal_year="2024-2025",
            reported_date=dt.date(2025, 3, 31),
            basis="consolidated",
            revenue=11500.0,
            net_profit=1900.0,
            operating_cash_flow=2100.0,
            fcf=1700.0,
            roce=28.5,
            roe=26.0,
            opm_pct=23.5,
            debt_to_equity=0.02,
            interest_coverage=45.0,
            current_ratio=2.5,
            total_debt=30.0,
            cash=1600.0,
            total_assets=8500.0,
            total_equity=6800.0,
            shares_outstanding=100.0,
        )
    )
    # Clean shareholding with 0 pledge
    db.add(
        ShareholdingPattern(
            symbol=sym,
            as_of_date=dt.date(2025, 3, 31),
            promoter_pct=72.0,
            promoter_pledge_pct=0.0,
            fii_pct=15.0,
            dii_pct=8.0,
            public_pct=5.0,
        )
    )
    db.commit()

    res = compute_investment_snapshot(db, sym)
    assert res["has_sufficient_data"] is True
    assert res["is_financial"] is False
    assert res["synthesis_tone"] == "POSITIVE"

    scores = res["scores"]
    assert "financial_quality" in scores
    assert "business_quality" in scores
    assert "forensic_risk" in scores
    assert "valuation" in scores
    assert "balance_sheet" in scores
    assert "capital_allocation" in scores
    assert "momentum" in scores

    # High quality compounder verification
    assert scores["financial_quality"]["score"] >= 7.5
    assert scores["financial_quality"]["verdict"] == "Strong"
    assert scores["business_quality"]["score"] >= 7.5
    assert scores["business_quality"]["verdict"] == "Wide Moat Compounder"
    assert scores["forensic_risk"]["verdict"] == "LOW"
    assert scores["balance_sheet"]["verdict"] == "STRONG"
    assert scores["capital_allocation"]["verdict"] == "GOOD"
    assert scores["momentum"]["verdict"] == "IMPROVING"

    # Evidence audit trail verification
    fq_ev = scores["financial_quality"]["evidence"]
    assert "methodology" in fq_ev
    assert "formula" in fq_ev
    assert len(fq_ev["variables"]) >= 3
    assert fq_ev["document_vault_ref"] == "ANNUAL_REPORT"

    # Trajectory verification
    assert "trajectory" in res
    assert res["trajectory"]["financial_quality"]["direction"] in ("IMPROVING", "STABLE")
    assert len(res["history"]) == 3


def test_investment_snapshot_banking_bfsi(db: Session) -> None:
    sym = "TEST_SNAP_BANK"
    _seed_company(
        db,
        sym,
        name="Premier Bank Ltd",
        sector="Financial Services",
        industry="Private Sector Bank",
    )

    db.add(
        Annual(
            symbol=sym,
            fiscal_year="2024-2025",
            reported_date=dt.date(2025, 3, 31),
            basis="consolidated",
            revenue=45000.0,
            net_profit=8500.0,
            operating_cash_flow=9000.0,
            roce=16.5,
            roe=17.2,
            roa=2.05,  # Elite RoA
            total_assets=450000.0,
            total_equity=52000.0,
        )
    )
    db.commit()

    res = compute_investment_snapshot(db, sym)
    assert res["has_sufficient_data"] is True
    assert res["is_financial"] is True

    scores = res["scores"]
    assert scores["financial_quality"]["score"] >= 7.5
    assert scores["financial_quality"]["verdict"] == "Strong"
    assert "RoA" in scores["financial_quality"]["evidence"]["formula"]
    assert scores["forensic_risk"]["verdict"] == "LOW"
    assert "CAMEL" in scores["forensic_risk"]["evidence"]["methodology"]


def test_investment_snapshot_api_endpoint(client: TestClient, db: Session) -> None:
    sym = "TEST_SNAP_API"
    _seed_company(db, sym)

    db.add(
        Annual(
            symbol=sym,
            fiscal_year="2024-2025",
            reported_date=dt.date(2025, 3, 31),
            basis="consolidated",
            revenue=1000.0,
            net_profit=150.0,
            roce=18.0,
            roe=16.0,
        )
    )
    db.commit()

    resp = client.get(f"/companies/{sym}/snapshot-scores")
    assert resp.status_code == 200
    data = resp.json()
    assert data["symbol"] == sym
    assert "scores" in data
    assert "trajectory" in data
    assert "percentiles" in data
    assert "disclaimer" in data
