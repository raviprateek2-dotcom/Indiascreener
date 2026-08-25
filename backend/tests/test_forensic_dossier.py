"""
Unit tests for app.services.forensic_scores: CAMEL banking scorecard and complete forensic dossier.
"""

from __future__ import annotations

import datetime as dt

from sqlalchemy.orm import Session

from app.models.core import Company
from app.models.fundamentals import Annual
from app.services.forensic_scores import (
    compute_camel_banking_score,
    get_full_forensic_dossier,
)


def _seed_company_and_annuals(
    db: Session,
    symbol: str,
    name: str,
    sector: str,
    industry: str,
    annual_data: list[dict],
) -> None:
    db.query(Annual).filter(Annual.symbol == symbol).delete()
    db.query(Company).filter(Company.symbol == symbol).delete()
    comp = Company(symbol=symbol, name=name, sector=sector, industry=industry)
    db.add(comp)
    for row in annual_data:
        a = Annual(
            symbol=symbol,
            fiscal_year=row.get("fiscal_year", "2025-2026"),
            reported_date=row.get("reported_date", dt.date(2026, 3, 31)),
            basis=row.get("basis", "consolidated"),
            revenue=row.get("revenue", 10000.0),
            net_profit=row.get("net_profit", 1500.0),
            operating_profit=row.get("operating_profit", 2500.0),
            total_assets=row.get("total_assets", 20000.0),
            total_equity=row.get("total_equity", 10000.0),
            total_debt=row.get("total_debt", 2000.0),
            operating_cash_flow=row.get("operating_cash_flow", 2200.0),
            roe=row.get("roe", 15.0),
            opm_pct=row.get("opm_pct", 25.0),
            equity_multiplier=row.get("equity_multiplier", 2.0),
            total_current_assets=row.get("total_current_assets", 8000.0),
            total_current_liabilities=row.get("total_current_liabilities", 3000.0),
        )
        db.add(a)
    db.commit()


def test_camel_scorecard_non_bank_returns_none(db: Session) -> None:
    annual = Annual(symbol="NONBANK", roe=15.0, opm_pct=20.0)
    assert compute_camel_banking_score([annual], is_bank_or_nbfc=False) is None


def test_camel_scorecard_for_bank(db: Session) -> None:
    annual = Annual(
        symbol="TESTBANK",
        fiscal_year="2025-2026",
        reported_date=dt.date(2026, 3, 31),
        roe=16.5,
        opm_pct=32.0,
        equity_multiplier=8.0,
        net_profit=5000.0,
    )
    res = compute_camel_banking_score([annual], is_bank_or_nbfc=True)
    assert res is not None
    assert res["title"] == "CAMEL Banking & NBFC Resilience Scorecard"
    assert res["net_profit"] == 5000.0
    assert len(res["pillars"]) == 5
    pillar_names = [p["name"] for p in res["pillars"]]
    assert "Capital Adequacy (CRAR)" in pillar_names
    assert "Asset Quality (Gross NPA)" in pillar_names
    assert "Provision Coverage (PCR)" in pillar_names
    assert "Net Interest Margin (NIM)" in pillar_names
    assert "Cost-to-Income Ratio" in pillar_names


def test_full_forensic_dossier_unknown_company(db: Session) -> None:
    assert get_full_forensic_dossier(db, "NOTEXIST") == {}


def test_full_forensic_dossier_non_financial(db: Session) -> None:
    _seed_company_and_annuals(
        db,
        symbol="INDMANUF",
        name="Industrial Manufacturing Co",
        sector="Industrials",
        industry="Capital Goods",
        annual_data=[
            {
                "fiscal_year": "2024-2025",
                "reported_date": dt.date(2025, 3, 31),
                "revenue": 5000.0,
                "net_profit": 500.0,
                "total_assets": 8000.0,
            },
            {
                "fiscal_year": "2025-2026",
                "reported_date": dt.date(2026, 3, 31),
                "revenue": 6000.0,
                "net_profit": 700.0,
                "total_assets": 9000.0,
            },
        ],
    )

    dossier = get_full_forensic_dossier(db, "INDMANUF")
    assert dossier["symbol"] == "INDMANUF"
    assert dossier["is_financial"] is False
    assert "piotroski_f_score" in dossier
    assert "altman_z_score" in dossier
    assert "beneish_m_score" in dossier
    assert dossier["camel_scorecard"] is None


def test_full_forensic_dossier_banking(db: Session) -> None:
    _seed_company_and_annuals(
        db,
        symbol="REGIONALBNK",
        name="Regional Bank Ltd",
        sector="Financials",
        industry="Private Sector Bank",
        annual_data=[
            {
                "fiscal_year": "2024-2025",
                "reported_date": dt.date(2025, 3, 31),
                "revenue": 8000.0,
                "net_profit": 1200.0,
            },
            {
                "fiscal_year": "2025-2026",
                "reported_date": dt.date(2026, 3, 31),
                "revenue": 10000.0,
                "net_profit": 1600.0,
            },
        ],
    )

    dossier = get_full_forensic_dossier(db, "REGIONALBNK")
    assert dossier["symbol"] == "REGIONALBNK"
    assert dossier["is_financial"] is True
    assert dossier["camel_scorecard"] is not None
