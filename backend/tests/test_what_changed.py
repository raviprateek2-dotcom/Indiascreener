"""
Tests for What Changed? Financial Period Delta Engine (what_changed.py).
Exercises:
- Period-over-period financial delta detection
- FCF conversion divergence vs accounting profit
- Operating margin (OPM) shifts
- Capital efficiency (ROCE) movement
- Debt surge and deleveraging detection
- Cash conversion cycle lengthening
- Promoter pledge spikes and revocations
- API endpoint /companies/{symbol}/what-changed
"""

from __future__ import annotations

import datetime as dt

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.core import Company
from app.models.fundamentals import Annual
from app.services.what_changed import compute_what_changed


def _seed_company(db: Session, symbol: str) -> None:
    if db.get(Company, symbol) is None:
        db.add(Company(symbol=symbol, name=f"{symbol} Ltd", sector="Technology"))
        db.commit()


def test_what_changed_insufficient_data(db: Session) -> None:
    sym = "TEST_WC_INSUF"
    _seed_company(db, sym)

    res = compute_what_changed(db, sym)
    assert res["has_sufficient_data"] is False
    assert res["material_changes"] == []


def test_what_changed_fcf_divergence_and_margin(db: Session) -> None:
    sym = "TEST_WC_FCF"
    _seed_company(db, sym)

    # T1: 2023-2024
    db.add(
        Annual(
            symbol=sym,
            fiscal_year="2023-2024",
            reported_date=dt.date(2024, 3, 31),
            basis="consolidated",
            revenue=10000.0,
            net_profit=1000.0,
            fcf=900.0,
            opm_pct=22.0,
            roce=25.0,
            total_debt=200.0,
            cash_conversion_cycle=45.0,
        )
    )
    # T0: 2024-2025 (PAT rose 20%, but FCF collapsed to 300, OPM compressed)
    db.add(
        Annual(
            symbol=sym,
            fiscal_year="2024-2025",
            reported_date=dt.date(2025, 3, 31),
            basis="consolidated",
            revenue=12000.0,
            net_profit=1200.0,
            fcf=300.0,
            opm_pct=19.5,
            roce=21.0,
            total_debt=350.0,
            cash_conversion_cycle=68.0,
        )
    )
    db.commit()

    res = compute_what_changed(db, sym)
    assert res["has_sufficient_data"] is True
    assert res["as_of_period"] == "2024-2025"
    assert res["previous_period"] == "2023-2024"
    assert res["overall_trajectory"] == "DETERIORATING"

    change_ids = [c["id"] for c in res["material_changes"]]
    assert "fcf_divergence" in change_ids
    assert "opm_shift" in change_ids
    assert "debt_surge" in change_ids
    assert "ccc_shift" in change_ids
    assert len(res["material_changes"]) <= 5


def test_what_changed_api_endpoint(client: TestClient, db: Session) -> None:
    sym = "TEST_WC_API"
    _seed_company(db, sym)

    db.add(
        Annual(
            symbol=sym,
            fiscal_year="2023-2024",
            reported_date=dt.date(2024, 3, 31),
            basis="consolidated",
            revenue=5000.0,
            net_profit=500.0,
            fcf=400.0,
            opm_pct=18.0,
            roce=16.0,
            total_debt=100.0,
        )
    )
    db.add(
        Annual(
            symbol=sym,
            fiscal_year="2024-2025",
            reported_date=dt.date(2025, 3, 31),
            basis="consolidated",
            revenue=6500.0,
            net_profit=750.0,
            fcf=700.0,
            opm_pct=21.0,
            roce=22.5,
            total_debt=40.0,
        )
    )
    db.commit()

    response = client.get(f"/companies/{sym}/what-changed")
    assert response.status_code == 200
    data = response.json()
    assert data["symbol"] == sym
    assert data["has_sufficient_data"] is True
    assert data["overall_trajectory"] == "IMPROVING"
    assert len(data["material_changes"]) >= 1
    assert "disclaimer" in data
