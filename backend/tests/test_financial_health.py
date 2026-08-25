"""
Tests for Financial Health & Pros/Cons Diagnostic Engine (financial_health.py).

Exercises deterministic accounting synthesis across:
- ROE & 3-year average ROE
- Solvency, D/E ratios, and deleveraging
- Sales and profit CAGR over 3-year horizons
- Operating cash flow to net profit conversion
- Shareholding pattern (promoter holding, pledge, institutional backing)
- Valuation multiples (P/E context)
"""

from __future__ import annotations

import datetime as dt

from sqlalchemy.orm import Session

from app.models.core import Company
from app.models.fundamentals import Annual, ShareholdingPattern
from app.models.market_data import ValuationHistory
from app.services.financial_health import generate_financial_health_summary


def _seed_company(db: Session, symbol: str) -> None:
    if db.get(Company, symbol) is None:
        db.add(Company(symbol=symbol, name=f"{symbol} Ltd", sector="Industrials"))
        db.commit()


def test_financial_health_unknown_company(db: Session) -> None:
    result = generate_financial_health_summary(db, "NONEXISTENT_XYZ")
    assert result["symbol"] == "NONEXISTENT_XYZ"
    assert result["pros"] == []
    assert result["cons"] == []


def test_financial_health_high_roe_and_debt_free(db: Session) -> None:
    sym = "HEALTH_PRO_1"
    _seed_company(db, sym)

    # Seed 3 years of financials
    for i, fy in enumerate(["2022-2023", "2023-2024", "2024-2025"]):
        db.add(
            Annual(
                symbol=sym,
                fiscal_year=fy,
                reported_date=dt.date(2023 + i, 3, 31),
                basis="consolidated",
                roe=24.5,
                revenue=1000.0 * (1.2**i),
                net_profit=150.0 * (1.25**i),
                operating_cash_flow=160.0 * (1.25**i),
                total_debt=0.0,
                total_equity=800.0,
                debt_to_equity=0.0,
            )
        )
    db.commit()

    res = generate_financial_health_summary(db, sym)
    assert any("Return on Equity (ROE) of 24.5%" in p for p in res["pros"])
    assert any("virtually debt-free with a Debt-to-Equity ratio of 0.00x" in p for p in res["pros"])
    assert any("Strong cash generation" in p for p in res["pros"])
    assert any("Net profit has grown at an impressive" in p for p in res["pros"])


def test_financial_health_high_debt_and_poor_cfo_conversion(db: Session) -> None:
    sym = "HEALTH_CON_1"
    _seed_company(db, sym)

    # Seed 2 years of financials with high debt and poor cash flow
    db.add(
        Annual(
            symbol=sym,
            fiscal_year="2023-2024",
            reported_date=dt.date(2024, 3, 31),
            basis="consolidated",
            roe=8.0,
            revenue=500.0,
            net_profit=50.0,
            operating_cash_flow=10.0,
            total_debt=1200.0,
            total_equity=400.0,
            debt_to_equity=3.0,
        )
    )
    db.add(
        Annual(
            symbol=sym,
            fiscal_year="2024-2025",
            reported_date=dt.date(2025, 3, 31),
            basis="consolidated",
            roe=7.5,
            revenue=510.0,
            net_profit=45.0,
            operating_cash_flow=15.0,
            total_debt=1350.0,
            total_equity=420.0,
            debt_to_equity=3.21,
        )
    )
    db.commit()

    res = generate_financial_health_summary(db, sym)
    assert any("elevated financial leverage with Debt-to-Equity of 3.21x" in c for c in res["cons"])
    assert any("Return on Equity (ROE) is currently modest at 7.5%" in c for c in res["cons"])
    assert any("Cash conversion lag" in c for c in res["cons"])


def test_financial_health_deleveraging_pro(db: Session) -> None:
    sym = "HEALTH_DELEVER"
    _seed_company(db, sym)

    db.add(
        Annual(
            symbol=sym,
            fiscal_year="2023-2024",
            reported_date=dt.date(2024, 3, 31),
            basis="consolidated",
            total_debt=1000.0,
            total_equity=1000.0,
            debt_to_equity=1.0,
        )
    )
    db.add(
        Annual(
            symbol=sym,
            fiscal_year="2024-2025",
            reported_date=dt.date(2025, 3, 31),
            basis="consolidated",
            total_debt=700.0,  # 30% reduction
            total_equity=1100.0,
            debt_to_equity=0.64,
        )
    )
    db.commit()

    res = generate_financial_health_summary(db, sym)
    assert any("reduced borrowings by 30.0%" in p for p in res["pros"])


def test_financial_health_shareholding_and_valuation(db: Session) -> None:
    sym = "HEALTH_SH_VAL"
    _seed_company(db, sym)

    db.add(
        Annual(
            symbol=sym,
            fiscal_year="2024-2025",
            reported_date=dt.date(2025, 3, 31),
            basis="consolidated",
            roe=15.0,
            total_debt=100.0,
            total_equity=500.0,
            debt_to_equity=0.2,
        )
    )
    # Shareholding with high promoter & high institutional holding, zero pledge
    db.add(
        ShareholdingPattern(
            symbol=sym,
            as_of_date=dt.date(2025, 6, 30),
            promoter_pct=58.5,
            promoter_pledge_pct=0.0,
            fii_pct=18.2,
            dii_pct=12.4,
            public_pct=10.9,
        )
    )
    # High PE valuation
    db.add(
        ValuationHistory(
            symbol=sym,
            date=dt.date.today(),
            pe=78.5,
        )
    )
    db.commit()

    res = generate_financial_health_summary(db, sym)
    assert any("High promoter holding of 58.5% with zero encumbrance" in p for p in res["pros"])
    assert any(
        "High institutional backing: FIIs & DIIs hold a combined 30.6%" in p for p in res["pros"]
    )
    assert any("elevated valuation multiple of 78.5x P/E" in c for c in res["cons"])


def test_financial_health_high_promoter_pledge(db: Session) -> None:
    sym = "HEALTH_PLEDGE"
    _seed_company(db, sym)

    db.add(
        Annual(
            symbol=sym,
            fiscal_year="2024-2025",
            reported_date=dt.date(2025, 3, 31),
            basis="consolidated",
            roe=12.0,
            debt_to_equity=0.8,
        )
    )
    db.add(
        ShareholdingPattern(
            symbol=sym,
            as_of_date=dt.date(2025, 6, 30),
            promoter_pct=45.0,
            promoter_pledge_pct=18.5,
            fii_pct=5.0,
            dii_pct=4.0,
        )
    )
    db.commit()

    res = generate_financial_health_summary(db, sym)
    assert any("Promoter pledge stands at 18.5%" in c for c in res["cons"])


def test_financial_health_critical_promoter_pledge_tier(db: Session) -> None:
    sym = "HEALTH_CRIT_PLEDGE"
    _seed_company(db, sym)

    db.add(
        Annual(
            symbol=sym,
            fiscal_year="2024-2025",
            reported_date=dt.date(2025, 3, 31),
            basis="consolidated",
            roe=12.0,
            debt_to_equity=0.8,
        )
    )
    db.add(
        ShareholdingPattern(
            symbol=sym,
            as_of_date=dt.date(2025, 6, 30),
            promoter_pct=45.0,
            promoter_pledge_pct=28.5,
            fii_pct=5.0,
            dii_pct=4.0,
        )
    )
    db.commit()

    res = generate_financial_health_summary(db, sym)
    assert any(
        "High promoter pledge of 28.5% indicates elevated encumbrance" in c for c in res["cons"]
    )


def test_financial_health_deduplicates_annual_rows(db: Session) -> None:
    sym = "HEALTH_DEDUP"
    _seed_company(db, sym)

    # Seed duplicate legacy and official filings
    db.add(
        Annual(
            symbol=sym,
            fiscal_year="FY24",
            reported_date=dt.date(2024, 3, 31),
            basis="consolidated",
            roe=22.0,
            revenue=1000.0,
            total_debt=10.0,
            total_equity=500.0,
            debt_to_equity=0.02,
        )
    )
    db.add(
        Annual(
            symbol=sym,
            fiscal_year="2023-2024",
            reported_date=dt.date(2024, 3, 31),
            basis="consolidated",
            roe=22.0,
            revenue=1000.0,
            total_debt=10.0,
            total_equity=500.0,
            debt_to_equity=0.02,
        )
    )
    db.commit()

    res = generate_financial_health_summary(db, sym)
    assert any("Return on Equity (ROE) of 22.0%" in p for p in res["pros"])
    assert any("virtually debt-free" in p for p in res["pros"])
