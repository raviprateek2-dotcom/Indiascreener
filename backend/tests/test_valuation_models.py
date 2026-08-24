"""
Tests for Intrinsic Valuation & Scenario Modeling Engine (valuation_models.py).

Exercises:
- 2-Stage Discounted Cash Flow (DCF) model and 5x5 WACC vs Growth sensitivity grid
- Reverse DCF implied growth rate engine
- Benjamin Graham Number and Peter Lynch Fair Value calculations
- Statistical P/E valuation corridors (+/- 1-sigma, 2-sigma channels)
- Multi-timeframe historical valuation medians and percentile ranking
"""

from __future__ import annotations

import datetime as dt

from sqlalchemy.orm import Session

from app.models.core import Company
from app.models.fundamentals import Annual
from app.models.market_data import PriceHistory, ValuationHistory
from app.services.valuation_models import (
    compute_dcf_model,
    compute_graham_and_peter_lynch,
    compute_reverse_dcf,
    compute_valuation_bands,
)


def _seed_company(db: Session, symbol: str) -> None:
    if db.get(Company, symbol) is None:
        db.add(Company(symbol=symbol, name=f"{symbol} Corporation", sector="Technology"))
        db.commit()


def test_compute_dcf_model_and_sensitivity_matrix(db: Session) -> None:
    sym = "DCF_TEST_1"
    _seed_company(db, sym)

    # Seed 4 years of annual financial history
    for i, fy in enumerate(["2021-2022", "2022-2023", "2023-2024", "2024-2025"]):
        db.add(
            Annual(
                symbol=sym,
                fiscal_year=fy,
                reported_date=dt.date(2022 + i, 3, 31),
                basis="consolidated",
                revenue=10000.0 * (1.15**i),
                net_profit=1500.0 * (1.18**i),
                operating_cash_flow=1600.0 * (1.18**i),
                capital_expenditures=400.0 * (1.10**i),
                fcf=1200.0 * (1.20**i),
                shares_outstanding=100.0,
                total_equity=8000.0,
                total_debt=500.0,
                cash=1000.0,
            )
        )
    db.add(PriceHistory(symbol=sym, date=dt.date.today(), close=250.0))
    db.commit()

    res = compute_dcf_model(db, sym, wacc=0.11, terminal_growth=0.04)
    assert "fair_value_per_share" in res
    assert res["fair_value_per_share"] > 0
    assert "projections" in res
    assert len(res["projections"]) == 5
    assert "sensitivity_matrix" in res
    assert "rows" in res["sensitivity_matrix"]
    assert len(res["sensitivity_matrix"]["rows"]) == 5
    assert len(res["sensitivity_matrix"]["rows"][0]["values"]) == 5


def test_compute_reverse_dcf_implied_growth(db: Session) -> None:
    sym = "REV_DCF_1"
    _seed_company(db, sym)

    db.add(
        Annual(
            symbol=sym,
            fiscal_year="2024-2025",
            reported_date=dt.date(2025, 3, 31),
            basis="consolidated",
            revenue=5000.0,
            fcf=800.0,
            shares_outstanding=50.0,
            total_debt=200.0,
            cash=400.0,
        )
    )
    db.add(PriceHistory(symbol=sym, date=dt.date.today(), close=180.0))
    db.commit()

    res = compute_reverse_dcf(db, sym)
    assert res["symbol"] == sym
    assert "implied_fcf_cagr_5y" in res
    assert "verdict" in res
    assert isinstance(res["growth_premium_pct"], float)


def test_compute_graham_and_peter_lynch(db: Session) -> None:
    sym = "GRAHAM_1"
    _seed_company(db, sym)

    for i, fy in enumerate(["2021-2022", "2022-2023", "2023-2024", "2024-2025"]):
        db.add(
            Annual(
                symbol=sym,
                fiscal_year=fy,
                reported_date=dt.date(2022 + i, 3, 31),
                basis="consolidated",
                eps=10.0 * (1.12**i),
                total_equity=5000.0 * (1.10**i),
                shares_outstanding=100.0,
            )
        )
    db.add(PriceHistory(symbol=sym, date=dt.date.today(), close=120.0))
    db.commit()

    res = compute_graham_and_peter_lynch(db, sym)
    assert res["symbol"] == sym
    assert res["graham_number"] > 0
    assert res["peter_lynch_fair_value"] > 0
    assert "graham_discount_pct" in res
    assert "peter_lynch_discount_pct" in res


def test_compute_valuation_bands_multi_timeframe(db: Session) -> None:
    sym = "BANDS_1"
    _seed_company(db, sym)

    today = dt.date.today()
    # Seed 30 matching date rows for PriceHistory and ValuationHistory
    for i in range(30):
        d = today - dt.timedelta(days=i)
        db.add(PriceHistory(symbol=sym, date=d, close=1000.0 + (i * 5)))
        db.add(ValuationHistory(symbol=sym, date=d, pe=25.0 + (i * 0.5)))
    db.commit()

    res = compute_valuation_bands(db, sym)
    assert res["symbol"] == sym
    assert "median_pe" in res
    assert "pe_1y_median" in res
    assert "pe_3y_median" in res
    assert "pe_5y_median" in res
    assert "percentile_rank" in res
    assert 0.0 <= res["percentile_rank"] <= 100.0
    assert "valuation_status" in res
    assert len(res["series"]) > 0
    assert "pe_plus_1sd" in res["series"][0]
    assert "pe_minus_1sd" in res["series"][0]
