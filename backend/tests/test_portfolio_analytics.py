"""
Tests for Portfolio Risk & Factor Analytics Engine (portfolio_analytics.py).

Uses the `db` fixture from conftest.py (savepointed real Postgres) and
synthetic ZQ-prefixed symbols that ingestion never generates, so these
tests never collide with live data.
"""

from __future__ import annotations

import datetime as dt
import uuid

from sqlalchemy.orm import Session

from app.models.core import Company
from app.models.market_data import DividendRecord, PriceHistory, ValuationHistory
from app.models.portfolio import Transaction
from app.models.users import Account
from app.services.portfolio_analytics import (
    RISK_FREE_RATE_ANNUAL,
    compute_portfolio_analytics,
)


def _make_user(db: Session, email: str = "zqtest@example.com") -> Account:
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


def _seed_company(db: Session, symbol: str, sector: str = "IT", market_cap: float = 50000.0):
    if db.get(Company, symbol) is None:
        db.add(Company(symbol=symbol, name=f"{symbol} Corp", sector=sector))
        db.commit()
    db.add(
        ValuationHistory(
            symbol=symbol,
            date=dt.date.today(),
            market_cap=market_cap,
        )
    )
    db.commit()


def _seed_prices(db: Session, symbol: str, num_days: int = 30, base_price: float = 100.0):
    """Generate ascending daily prices starting from today - num_days."""
    today = dt.date.today()
    for i in range(num_days):
        d = today - dt.timedelta(days=num_days - i)
        price = base_price + i * 0.5
        db.add(PriceHistory(symbol=symbol, date=d, close=price))
    db.commit()


def _seed_transaction(
    db: Session,
    user_id: uuid.UUID,
    symbol: str,
    quantity: float = 100.0,
    price: float = 100.0,
    txn_type: str = "buy",
):
    db.add(
        Transaction(
            id=uuid.uuid4(),
            user_id=user_id,
            symbol=symbol,
            transaction_type=txn_type,
            quantity=quantity,
            price=price,
            transaction_date=dt.date.today() - dt.timedelta(days=60),
        )
    )
    db.commit()


# --- Happy Path ---


def test_analytics_with_holdings_returns_full_payload(db: Session):
    """A portfolio with sufficient price history gets risk metrics, Monte Carlo,
    dividend calendar, and concentration data."""
    user = _make_user(db, "zqanalytics@example.com")
    _seed_company(db, "ZQALPHA", sector="Information Technology", market_cap=80000.0)
    _seed_prices(db, "ZQALPHA", num_days=60, base_price=500.0)
    _seed_transaction(db, user.id, "ZQALPHA", quantity=50, price=500.0)

    result = compute_portfolio_analytics(db, user.id)

    assert result["has_holdings"] is True
    assert result["total_market_value"] > 0

    rm = result["risk_metrics"]
    assert rm is not None
    assert "sharpe_ratio" in rm
    assert "sortino_ratio" in rm
    assert "daily_var_95_pct" in rm
    assert "max_drawdown_pct" in rm
    assert "beta" in rm
    assert rm["risk_free_rate_pct"] == round(RISK_FREE_RATE_ANNUAL * 100, 2)

    mc = result["monte_carlo"]
    assert mc is not None
    assert mc["simulations_count"] == 1000
    assert mc["horizon_days"] == 252
    assert mc["percentiles"]["p5_bear"] < mc["percentiles"]["p95_bull"]
    assert len(mc["sample_trajectories"]) == 5

    conc = result["concentration"]
    assert conc is not None
    assert conc["top3_weight_pct"] > 0
    assert len(conc["sector_weights"]) > 0
    assert len(conc["cap_tier_weights"]) > 0


def test_analytics_monte_carlo_is_deterministic(db: Session):
    """Two calls to the same portfolio produce identical Monte Carlo results,
    verifying the local RNG seed works."""
    user = _make_user(db, "zqdeterministic@example.com")
    _seed_company(db, "ZQDET")
    _seed_prices(db, "ZQDET", num_days=60, base_price=200.0)
    _seed_transaction(db, user.id, "ZQDET", quantity=100, price=200.0)

    r1 = compute_portfolio_analytics(db, user.id)
    r2 = compute_portfolio_analytics(db, user.id)

    assert r1["monte_carlo"]["percentiles"] == r2["monte_carlo"]["percentiles"]
    assert r1["monte_carlo"]["sample_trajectories"] == r2["monte_carlo"]["sample_trajectories"]


# --- Edge Cases ---


def test_analytics_empty_portfolio_returns_no_holdings(db: Session):
    """A user with no transactions gets has_holdings=False and null sections."""
    user = _make_user(db, "zqempty@example.com")

    result = compute_portfolio_analytics(db, user.id)

    assert result["has_holdings"] is False
    assert result["total_market_value"] == 0.0
    assert result["risk_metrics"] is None
    assert result["monte_carlo"] is None
    assert result["dividend_calendar"] is None
    assert result["concentration"] is None


def test_analytics_insufficient_price_history_uses_defaults(db: Session):
    """With fewer than 20 daily returns, the engine falls back to default
    risk metrics rather than computing from insufficient data."""
    user = _make_user(db, "zqshort@example.com")
    _seed_company(db, "ZQSHORT")
    _seed_prices(db, "ZQSHORT", num_days=5, base_price=100.0)
    _seed_transaction(db, user.id, "ZQSHORT", quantity=10, price=100.0)

    result = compute_portfolio_analytics(db, user.id)

    assert result["has_holdings"] is True
    rm = result["risk_metrics"]
    assert rm is not None
    assert rm["annualized_return_pct"] == 14.0
    assert rm["annualized_volatility_pct"] == 18.0
    assert rm["beta"] == 1.0


def test_analytics_dividend_calendar_with_dividends(db: Session):
    """Dividend events are correctly projected from DividendRecord data."""
    user = _make_user(db, "zqdiv@example.com")
    _seed_company(db, "ZQDIV")
    _seed_prices(db, "ZQDIV", num_days=30, base_price=300.0)
    _seed_transaction(db, user.id, "ZQDIV", quantity=200, price=300.0)

    db.add(
        DividendRecord(
            symbol="ZQDIV",
            ex_date=dt.date.today() - dt.timedelta(days=30),
            amount_per_share=10.0,
            dividend_type="Final",
        )
    )
    db.commit()

    result = compute_portfolio_analytics(db, user.id)
    div_cal = result["dividend_calendar"]

    assert div_cal is not None
    assert div_cal["projected_annual_dividend"] == 2000.0  # 10 * 200
    assert div_cal["portfolio_dividend_yield_pct"] > 0
    assert len(div_cal["events"]) == 1
    assert div_cal["events"][0]["symbol"] == "ZQDIV"
    assert div_cal["events"][0]["amount_per_share"] == 10.0
    assert div_cal["events"][0]["estimated_payout"] == 2000.0


def test_analytics_dividend_calendar_no_dividends(db: Session):
    """Without dividend records, the calendar returns zero projected income."""
    user = _make_user(db, "zqnodiv@example.com")
    _seed_company(db, "ZQNODIV")
    _seed_prices(db, "ZQNODIV", num_days=30, base_price=100.0)
    _seed_transaction(db, user.id, "ZQNODIV", quantity=50, price=100.0)

    result = compute_portfolio_analytics(db, user.id)
    div_cal = result["dividend_calendar"]

    assert div_cal is not None
    assert div_cal["projected_annual_dividend"] == 0.0
    assert len(div_cal["events"]) == 0


def test_analytics_concentration_single_stock_alert(db: Session):
    """A single-stock portfolio (100% weight) triggers the >25% alert."""
    user = _make_user(db, "zqconc@example.com")
    _seed_company(db, "ZQCONC")
    _seed_prices(db, "ZQCONC", num_days=30, base_price=500.0)
    _seed_transaction(db, user.id, "ZQCONC", quantity=100, price=500.0)

    result = compute_portfolio_analytics(db, user.id)
    conc = result["concentration"]

    assert conc is not None
    assert conc["top3_weight_pct"] == 100.0
    assert any("exceeds 25%" in a for a in conc["alerts"])


def test_analytics_cap_tier_classification(db: Session):
    """Market cap tiers are correctly classified: >=20000 = Large, >=5000 = Mid, else Small."""
    user = _make_user(db, "zqcaptier@example.com")
    _seed_company(db, "ZQLARGE", market_cap=25000.0)
    _seed_company(db, "ZQMID", market_cap=8000.0)
    _seed_company(db, "ZQSMALL", market_cap=2000.0)

    for sym in ["ZQLARGE", "ZQMID", "ZQSMALL"]:
        _seed_prices(db, sym, num_days=30, base_price=100.0)
        _seed_transaction(db, user.id, sym, quantity=100, price=100.0)

    result = compute_portfolio_analytics(db, user.id)
    cap_tiers = {ct["cap_tier"] for ct in result["concentration"]["cap_tier_weights"]}

    assert "Large Cap" in cap_tiers
    assert "Mid Cap" in cap_tiers
    assert "Small Cap" in cap_tiers


def test_analytics_risk_metrics_ranges(db: Session):
    """Risk metric values fall within mathematically plausible ranges."""
    user = _make_user(db, "zqranges@example.com")
    _seed_company(db, "ZQRANGE")
    _seed_prices(db, "ZQRANGE", num_days=60, base_price=100.0)
    _seed_transaction(db, user.id, "ZQRANGE", quantity=100, price=100.0)

    result = compute_portfolio_analytics(db, user.id)
    rm = result["risk_metrics"]

    assert rm is not None
    assert 0 <= rm["max_drawdown_pct"] <= 100
    assert rm["daily_var_95_pct"] >= 0
    assert rm["daily_var_95_amount"] >= 0
    assert rm["annualized_volatility_pct"] >= 0
