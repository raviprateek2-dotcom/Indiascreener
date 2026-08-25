"""
Tests for Portfolio Doctor 360 Health & Risk Diagnostic (portfolio_doctor.py).

diagnose_portfolio was completely broken until Cycle 6 (see CHANGE_LEDGER.md):
an import of a module that doesn't exist (`app.models.company`), a call to a
method that doesn't exist on the portfolio service (`get_holdings` instead of
`compute_holdings`), a nonexistent ValuationHistory attribute (`pe_ratio`
instead of `pe`), and a None-vs-missing-key bug on the Piotroski score that
crashed on any holding with under two years of annual data. Every one of
those was invisible at 0% test coverage. These tests exercise the real
diagnostic against real Postgres rows (same convention as
test_portfolio_analytics.py) rather than mocking forensic_scores, so a
regression in how the two services fit together shows up here too.
"""

from __future__ import annotations

import datetime as dt
import uuid

from sqlalchemy.orm import Session

from app.models.core import Company
from app.models.fundamentals import Annual
from app.models.market_data import PriceHistory, ValuationHistory
from app.models.portfolio import Transaction
from app.models.users import Account
from app.services.portfolio_doctor import diagnose_portfolio


def _make_user(db: Session, email: str) -> Account:
    user = Account(
        id=uuid.uuid4(),
        email=email,
        password_hash="fakehash",
        is_active=True,
        created_at=dt.datetime.now(dt.UTC),
    )
    db.add(user)
    db.commit()
    return user


def _seed_company(db: Session, symbol: str, sector: str = "Information Technology") -> None:
    if db.get(Company, symbol) is None:
        db.add(Company(symbol=symbol, name=f"{symbol} Corp", sector=sector))
        db.commit()


def _seed_price(db: Session, symbol: str, close: float) -> None:
    db.add(PriceHistory(symbol=symbol, date=dt.date.today(), close=close))
    db.commit()


def _seed_pe(db: Session, symbol: str, pe: float) -> None:
    db.add(ValuationHistory(symbol=symbol, date=dt.date.today(), pe=pe))
    db.commit()


def _seed_roe(db: Session, symbol: str, roe: float, fiscal_year: str = "2024-2025") -> None:
    db.add(Annual(symbol=symbol, fiscal_year=fiscal_year, basis="consolidated", roe=roe))
    db.commit()


def _seed_transaction(
    db: Session, user_id: uuid.UUID, symbol: str, quantity: float, price: float
) -> None:
    db.add(
        Transaction(
            id=uuid.uuid4(),
            user_id=user_id,
            symbol=symbol,
            transaction_type="buy",
            quantity=quantity,
            price=price,
            transaction_date=dt.date.today() - dt.timedelta(days=90),
        )
    )
    db.commit()


def _seed_annual_healthy(db: Session, symbol: str, fiscal_year: str) -> None:
    """A financially strong year: every Piotroski criterion should pass,
    and Altman inputs land comfortably in the Safe Zone."""
    db.add(
        Annual(
            symbol=symbol,
            fiscal_year=fiscal_year,
            basis="consolidated",
            revenue=1000.0,
            net_profit=150.0,
            operating_cash_flow=180.0,
            roa=0.20,
            total_assets=1000.0,
            total_debt=100.0,
            current_ratio=2.5,
            shares_outstanding=100.0,
            opm_pct=22.0,
            asset_turnover=1.2,
            operating_profit=150.0,
            total_equity=800.0,
            total_liabilities=200.0,
            retained_earnings=600.0,
            total_current_assets=500.0,
            total_current_liabilities=150.0,
        )
    )
    db.commit()


def _seed_annual_weak_prior_year(db: Session, symbol: str, fiscal_year: str) -> None:
    """The year *before* the distressed one -- a merely middling baseline
    so the current year's Piotroski criteria (which compare t0 vs t1) show
    a real decline rather than a tie on identical figures."""
    db.add(
        Annual(
            symbol=symbol,
            fiscal_year=fiscal_year,
            basis="consolidated",
            revenue=1000.0,
            net_profit=80.0,
            operating_cash_flow=100.0,
            roa=0.10,
            total_assets=1000.0,
            total_debt=200.0,
            current_ratio=1.8,
            shares_outstanding=100.0,
            opm_pct=15.0,
            asset_turnover=0.9,
        )
    )
    db.commit()


def _seed_annual_weak(db: Session, symbol: str, fiscal_year: str) -> None:
    """The current, deteriorated year: worse than the prior year on every
    Piotroski axis, and Altman inputs that land in the Distress Zone."""
    db.add(
        Annual(
            symbol=symbol,
            fiscal_year=fiscal_year,
            basis="consolidated",
            revenue=1000.0,
            net_profit=-50.0,
            operating_cash_flow=-30.0,
            roa=-0.05,
            total_assets=1000.0,
            total_debt=700.0,
            current_ratio=0.8,
            shares_outstanding=130.0,
            opm_pct=2.0,
            asset_turnover=0.5,
            operating_profit=-50.0,
            total_equity=50.0,
            total_liabilities=950.0,
            retained_earnings=-200.0,
            total_current_assets=100.0,
            total_current_liabilities=300.0,
        )
    )
    db.commit()


# --- No holdings ---


def test_no_holdings_returns_the_default_no_holdings_response(db: Session):
    user = _make_user(db, "zqdoctor-empty@example.com")

    result = diagnose_portfolio(db, user.id)

    assert result["has_holdings"] is False
    assert result["health_score"] == 100
    assert result["rating"] == "No Holdings"
    assert result["risk_flags"] == []
    assert result["prescriptions"] == []


# --- Import/method/attribute regression (Cycle 6) ---


def test_diagnose_portfolio_runs_without_crashing_on_real_holdings(db: Session):
    """Regression test for the three import/attribute bugs that made this
    function raise on every call before Cycle 6: a nonexistent
    app.models.company import, portfolio_service.get_holdings (should be
    compute_holdings), and ValuationHistory.pe_ratio (should be .pe)."""
    user = _make_user(db, "zqdoctor-smoke@example.com")
    _seed_company(db, "ZQDOC1")
    _seed_price(db, "ZQDOC1", 100.0)
    _seed_pe(db, "ZQDOC1", 22.5)
    _seed_transaction(db, user.id, "ZQDOC1", quantity=10, price=90.0)

    result = diagnose_portfolio(db, user.id)

    assert result["has_holdings"] is True
    assert result["metrics_summary"]["weighted_pe"] == 22.5


# --- weighted_roe was hardcoded to 19.4 for every user; now real ---


def test_weighted_roe_is_computed_from_real_holdings_not_hardcoded(db: Session):
    user = _make_user(db, "zqdoctor-roe@example.com")
    _seed_company(db, "ZQDOC2")
    _seed_price(db, "ZQDOC2", 100.0)
    _seed_roe(db, "ZQDOC2", 42.0)
    _seed_transaction(db, user.id, "ZQDOC2", quantity=10, price=90.0)

    result = diagnose_portfolio(db, user.id)

    assert result["metrics_summary"]["weighted_roe"] == 42.0


def test_weighted_roe_is_zero_not_a_fabricated_number_when_no_roe_data_exists(db: Session):
    user = _make_user(db, "zqdoctor-noroe@example.com")
    _seed_company(db, "ZQDOC3")
    _seed_price(db, "ZQDOC3", 100.0)
    _seed_transaction(db, user.id, "ZQDOC3", quantity=10, price=90.0)

    result = diagnose_portfolio(db, user.id)

    assert result["metrics_summary"]["weighted_roe"] == 0.0


# --- Insufficient annual data (the None-vs-missing-key regression) ---


def test_holding_with_no_annual_history_does_not_crash_and_is_excluded_from_forensic_average(
    db: Session,
):
    """A holding whose company has zero/one Annual rows gets score=None from
    compute_piotroski_f_score, not a default of 7. Before the Cycle 6 fix,
    `piot <= 3` on that None raised TypeError; now it must run cleanly and
    the symbol must not be treated as either healthy or high-risk."""
    user = _make_user(db, "zqdoctor-nodata@example.com")
    _seed_company(db, "ZQDOC2")
    _seed_price(db, "ZQDOC2", 50.0)
    _seed_transaction(db, user.id, "ZQDOC2", quantity=20, price=45.0)
    # Deliberately no Annual rows at all for ZQDOC2.

    result = diagnose_portfolio(db, user.id)

    assert result["has_holdings"] is True
    # ZQDOC2 legitimately shows up in the (unrelated) concentration flag --
    # it's the only holding. What must NOT happen is a forensic verdict on
    # a symbol with no data to base one on.
    forensic_flags = [
        f for f in result["risk_flags"] if f["id"] in ("weak_piotroski", "altman_distress")
    ]
    assert "ZQDOC2" not in [s for flag in forensic_flags for s in flag["affected_symbols"]]


# --- Concentration risk ---


def test_single_stock_over_35_percent_is_flagged_critical_with_a_trim_prescription(
    db: Session,
):
    user = _make_user(db, "zqdoctor-concentrated@example.com")
    _seed_company(db, "ZQDOC3")
    _seed_price(db, "ZQDOC3", 100.0)
    _seed_transaction(db, user.id, "ZQDOC3", quantity=100, price=90.0)
    # A second, tiny holding so the portfolio isn't literally 100% one stock
    # but ZQDOC3 still dominates well past the 35% critical threshold.
    _seed_company(db, "ZQDOC4", sector="Energy")
    _seed_price(db, "ZQDOC4", 10.0)
    _seed_transaction(db, user.id, "ZQDOC4", quantity=1, price=10.0)

    result = diagnose_portfolio(db, user.id)

    concentration_flags = [
        f for f in result["risk_flags"] if f["id"] == "single_stock_concentration"
    ]
    assert len(concentration_flags) == 1
    assert concentration_flags[0]["severity"] == "CRITICAL"
    assert "ZQDOC3" in concentration_flags[0]["affected_symbols"]

    trim_prescriptions = [p for p in result["prescriptions"] if p["id"] == "trim_single_stock"]
    assert len(trim_prescriptions) == 1
    assert result["metrics_summary"]["max_stock_symbol"] == "ZQDOC3"


# --- Forensic distress ---


def test_weak_forensic_holding_is_flagged_high_risk(db: Session):
    user = _make_user(db, "zqdoctor-weak@example.com")
    _seed_company(db, "ZQDOC5")
    _seed_price(db, "ZQDOC5", 20.0)
    _seed_transaction(db, user.id, "ZQDOC5", quantity=50, price=25.0)
    _seed_annual_weak_prior_year(db, "ZQDOC5", "2024-2025")
    _seed_annual_weak(db, "ZQDOC5", "2025-2026")

    result = diagnose_portfolio(db, user.id)

    weak_flags = [f for f in result["risk_flags"] if f["id"] == "weak_piotroski"]
    assert len(weak_flags) == 1
    assert "ZQDOC5" in weak_flags[0]["affected_symbols"]
    assert result["pillar_scores"]["forensic_quality"] < 50


def test_healthy_holding_does_not_trigger_forensic_risk_flags(db: Session):
    user = _make_user(db, "zqdoctor-healthy@example.com")
    _seed_company(db, "ZQDOC6")
    _seed_price(db, "ZQDOC6", 200.0)
    _seed_transaction(db, user.id, "ZQDOC6", quantity=10, price=180.0)
    _seed_annual_healthy(db, "ZQDOC6", "2024-2025")
    _seed_annual_healthy(db, "ZQDOC6", "2025-2026")

    result = diagnose_portfolio(db, user.id)

    weak_flags = [
        f for f in result["risk_flags"] if f["id"] in ("weak_piotroski", "altman_distress")
    ]
    assert weak_flags == []
