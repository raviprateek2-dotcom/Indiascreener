"""
Portfolio tracking -- BUILD_PLAN.md Prompt 10.

Three layers, matching the module's own structure:
1. `match_fifo`/`xirr`/`parse_financial_year` are pure functions -- tested
   directly with synthetic Transaction objects, no DB or HTTP needed.
2. `compute_holdings`/`portfolio_xirr`/`capital_gains_report` need a real
   Company row (FK) and sometimes a PriceHistory row -- tested against
   the `db` fixture directly.
3. The HTTP layer (CSRF, isolation, validation) -- tested through `client`,
   same shape as tests/test_isolation.py's cross-user checks.

XIRR's hand-verified case (module docstring in app/services/portfolio.py):
a single ₹10,000 buy held for exactly 365 days, now worth ₹11,000, is a
plain 10% return -- BUILD_PLAN's own verify step asks for exactly this
kind of check, not just "it runs."
"""

from __future__ import annotations

import datetime as dt
import uuid as uuid_module

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.cookies import CSRF_COOKIE, CSRF_HEADER
from app.main import app
from app.models.core import Company
from app.models.market_data import DividendRecord, PriceHistory, ValuationHistory
from app.models.portfolio import Transaction
from app.models.users import Account
from app.services.portfolio import (
    build_allocation_section,
    build_dividend_tracking_section,
    build_portfolio_deltas,
    build_top_movers_section,
    capital_gains_report,
    compute_holdings,
    fiscal_year_label_for_date,
    match_fifo,
    parse_financial_year,
    portfolio_xirr,
    xirr,
)

SYM = "ZQPORT"
SYM_B = "ZQPORTB"


def _txn(
    symbol: str,
    transaction_type: str,
    quantity: float,
    price: float,
    date: dt.date,
    fees: float | None = None,
    user_id: uuid_module.UUID | None = None,
) -> Transaction:
    return Transaction(
        id=uuid_module.uuid4(),
        user_id=user_id or uuid_module.uuid4(),
        symbol=symbol,
        transaction_type=transaction_type,
        quantity=quantity,
        price=price,
        transaction_date=date,
        fees=fees,
    )


# --------------------------------------------------------------------------
# match_fifo -- pure function
# --------------------------------------------------------------------------


def test_fifo_matches_oldest_lot_first() -> None:
    txns = [
        _txn(SYM, "buy", 10, 100.0, dt.date(2025, 1, 1)),
        _txn(SYM, "buy", 10, 150.0, dt.date(2025, 6, 1)),
        _txn(SYM, "sell", 12, 200.0, dt.date(2025, 12, 1)),
    ]
    result = match_fifo(txns)

    # 10 units from the Jan lot (cost 100) + 2 units from the Jun lot (cost 150).
    assert len(result.realized_gains) == 2
    first, second = result.realized_gains
    assert first.quantity == 10
    assert first.buy_price == 100.0
    assert second.quantity == 2
    assert second.buy_price == 150.0

    # 8 units remain open from the second lot.
    assert result.open_lots[SYM][0].quantity == 8
    assert result.open_lots[SYM][0].price == 150.0
    assert not result.unmatched_sells


def test_fifo_classifies_short_vs_long_term() -> None:
    txns = [
        _txn(SYM, "buy", 5, 100.0, dt.date(2024, 1, 1)),
        # Sold exactly 400 days later -- long-term (> 365 days).
        _txn(SYM, "sell", 5, 200.0, dt.date(2025, 2, 4)),
    ]
    result = match_fifo(txns)
    assert result.realized_gains[0].term == "long_term"

    txns_short = [
        _txn(SYM_B, "buy", 5, 100.0, dt.date(2025, 1, 1)),
        _txn(SYM_B, "sell", 5, 200.0, dt.date(2025, 6, 1)),
    ]
    result_short = match_fifo(txns_short)
    assert result_short.realized_gains[0].term == "short_term"


def test_fifo_allocates_fees_per_unit_across_a_split_lot() -> None:
    txns = [
        _txn(SYM, "buy", 10, 100.0, dt.date(2025, 1, 1), fees=10.0),  # fee/unit = 1.0
        _txn(SYM, "sell", 4, 150.0, dt.date(2025, 6, 1), fees=4.0),  # fee/unit = 1.0
    ]
    result = match_fifo(txns)
    gain = result.realized_gains[0]
    # cost basis: 4 * (100 + 1) = 404; proceeds: 4 * (150 - 1) = 596
    assert gain.cost_basis == pytest.approx(404.0)
    assert gain.proceeds == pytest.approx(596.0)
    assert gain.gain == pytest.approx(192.0)


def test_fifo_flags_oversold_instead_of_fabricating_a_lot() -> None:
    txns = [
        _txn(SYM, "buy", 5, 100.0, dt.date(2025, 1, 1)),
        _txn(SYM, "sell", 8, 120.0, dt.date(2025, 6, 1)),
    ]
    result = match_fifo(txns)
    assert len(result.realized_gains) == 1
    assert result.realized_gains[0].quantity == 5
    assert SYM not in result.open_lots
    assert len(result.unmatched_sells) == 1
    assert result.unmatched_sells[0].unmatched_quantity == 3


def test_fifo_same_day_buy_then_sell_uses_insertion_order() -> None:
    # Two transactions on the same date can't be ordered by date alone --
    # Transaction.id (insertion order) must be the tiebreak, or a same-day
    # sell could appear to precede the buy that funds it.
    buy = _txn(SYM, "buy", 5, 100.0, dt.date(2025, 3, 1))
    sell = _txn(SYM, "sell", 5, 120.0, dt.date(2025, 3, 1))
    # Force id ordering the way DB insertion would (buy committed first).
    buy.id, sell.id = uuid_module.UUID(int=1), uuid_module.UUID(int=2)
    result = match_fifo([sell, buy])  # passed out of order on purpose
    assert not result.unmatched_sells
    assert len(result.realized_gains) == 1


# --------------------------------------------------------------------------
# xirr -- pure function, hand-verified
# --------------------------------------------------------------------------


def test_xirr_matches_hand_calculated_lump_sum_return() -> None:
    # -10,000 now, +11,000 in exactly 365 days => 10% annualized.
    flows = [
        (dt.date(2025, 1, 1), -10_000.0),
        (dt.date(2026, 1, 1), 11_000.0),
    ]
    result = xirr(flows)
    assert result is not None
    assert result == pytest.approx(0.10, abs=1e-4)


def test_xirr_returns_none_for_all_same_sign_flows() -> None:
    flows = [(dt.date(2025, 1, 1), 100.0), (dt.date(2025, 6, 1), 100.0)]
    assert xirr(flows) is None


def test_xirr_returns_none_for_fewer_than_two_flows() -> None:
    assert xirr([(dt.date(2025, 1, 1), -100.0)]) is None


# --------------------------------------------------------------------------
# parse_financial_year -- pure function
# --------------------------------------------------------------------------


def test_parse_financial_year_apr_to_mar() -> None:
    bounds = parse_financial_year("2025-2026")
    assert bounds == (dt.date(2025, 4, 1), dt.date(2026, 3, 31))


@pytest.mark.parametrize("label", ["2025-2027", "not-a-year", "2025", "2025-2026-01"])
def test_parse_financial_year_rejects_malformed_input(label: str) -> None:
    assert parse_financial_year(label) is None


# --------------------------------------------------------------------------
# Service layer against a real DB (Company FK, PriceHistory lookup)
# --------------------------------------------------------------------------


@pytest.fixture
def _company(db: Session) -> None:
    if db.get(Company, SYM) is None:
        db.add(Company(symbol=SYM, name="ZQ Portfolio Test Co"))
        db.commit()


@pytest.fixture
def _account(db: Session) -> uuid_module.UUID:
    """A real Account row -- Transaction.user_id has a genuine FK to
    users.accounts.id (per app/models/portfolio.py), so a synthetic
    uuid4() with no backing row fails at the DB with a ForeignKeyViolation
    the moment a test commits a Transaction against it. Created directly
    via the ORM rather than through /auth/signup, since these tests only
    need a valid id to satisfy the FK, not a real authenticated session."""
    account = Account(
        email="portfolio-fixture@example.com",
        password_hash="not-a-real-hash",
        created_at=dt.datetime.now(dt.UTC),
    )
    db.add(account)
    db.commit()
    db.refresh(account)
    return account.id


def test_compute_holdings_prices_open_lots_against_latest_close(
    db: Session, _company: None, _account: uuid_module.UUID
) -> None:
    user_id = _account
    db.add(_txn(SYM, "buy", 10, 100.0, dt.date(2025, 1, 1), user_id=user_id))
    db.add(PriceHistory(symbol=SYM, date=dt.date(2025, 6, 1), close=150.0, volume=1000))
    db.commit()

    payload = compute_holdings(db, user_id)
    assert len(payload["holdings"]) == 1
    holding = payload["holdings"][0]
    assert holding["symbol"] == SYM
    assert holding["quantity"] == 10
    assert holding["avg_cost"] == pytest.approx(100.0)
    assert holding["current_price"] == pytest.approx(150.0)
    assert holding["unrealized_pnl"] == pytest.approx(500.0)
    assert holding["price_available"] is True


def test_compute_holdings_flags_missing_price_without_fabricating_zero(
    db: Session, _company: None, _account: uuid_module.UUID
) -> None:
    user_id = _account
    db.add(_txn(SYM, "buy", 10, 100.0, dt.date(2025, 1, 1), user_id=user_id))
    db.commit()

    payload = compute_holdings(db, user_id)
    holding = payload["holdings"][0]
    assert holding["price_available"] is False
    assert holding["current_price"] is None
    assert holding["unrealized_pnl"] is None  # not 0.0


def test_portfolio_xirr_end_to_end(db: Session, _company: None, _account: uuid_module.UUID) -> None:
    user_id = _account
    db.add(_txn(SYM, "buy", 100, 100.0, dt.date(2025, 1, 1), user_id=user_id))
    db.add(PriceHistory(symbol=SYM, date=dt.date(2025, 6, 1), close=110.0, volume=1000))
    db.commit()

    payload = portfolio_xirr(db, user_id, as_of=dt.date(2026, 1, 1))
    assert payload["xirr"] is not None
    assert payload["xirr"] == pytest.approx(0.10, abs=1e-3)
    assert payload["unpriced_symbols"] == []


def test_capital_gains_report_scopes_to_the_requested_fy(
    db: Session, _company: None, _account: uuid_module.UUID
) -> None:
    user_id = _account
    db.add(_txn(SYM, "buy", 10, 100.0, dt.date(2024, 1, 1), user_id=user_id))
    # Sold inside FY2025-2026 (Apr 2025 - Mar 2026).
    db.add(_txn(SYM, "sell", 5, 200.0, dt.date(2025, 6, 1), user_id=user_id))
    # Sold outside it (next FY).
    db.add(_txn(SYM, "sell", 5, 250.0, dt.date(2026, 6, 1), user_id=user_id))
    db.commit()

    report = capital_gains_report(db, user_id, "2025-2026")
    assert report is not None
    all_gains = report["short_term"] + report["long_term"]
    assert len(all_gains) == 1
    assert all_gains[0]["sell_price"] == 200.0
    assert report["long_term_total_gain"] == pytest.approx(500.0)  # (200-100)*5, held >365d


def test_capital_gains_report_returns_none_for_bad_fy(db: Session, _company: None) -> None:
    assert capital_gains_report(db, uuid_module.uuid4(), "bogus") is None


# --------------------------------------------------------------------------
# 18e: allocation, top movers, dividend tracking
# --------------------------------------------------------------------------


def test_fiscal_year_label_for_date_apr_to_mar() -> None:
    assert fiscal_year_label_for_date(dt.date(2025, 7, 2)) == "2025-2026"
    assert fiscal_year_label_for_date(dt.date(2025, 4, 1)) == "2025-2026"
    assert fiscal_year_label_for_date(dt.date(2025, 3, 31)) == "2024-2025"
    assert fiscal_year_label_for_date(dt.date(2025, 2, 1)) == "2024-2025"


def test_build_allocation_section_groups_by_industry_and_market_cap_band(
    db: Session, _account: uuid_module.UUID
) -> None:
    user_id = _account
    it_co = "ZQALLOCIT"
    bank_co = "ZQALLOCBANK"
    db.add_all(
        [
            Company(symbol=it_co, name="ZQ Alloc IT Co", industry="Information Technology"),
            Company(symbol=bank_co, name="ZQ Alloc Bank Co", industry="Financial Services"),
            ValuationHistory(symbol=it_co, date=dt.date(2026, 8, 1), market_cap=50000.0),
            ValuationHistory(symbol=bank_co, date=dt.date(2026, 8, 1), market_cap=3000.0),
        ]
    )
    db.add_all(
        [
            _txn(it_co, "buy", 10, 100.0, dt.date(2025, 1, 1), user_id=user_id),
            _txn(bank_co, "buy", 10, 50.0, dt.date(2025, 1, 1), user_id=user_id),
        ]
    )
    db.add_all(
        [
            PriceHistory(symbol=it_co, date=dt.date(2026, 8, 1), close=200.0, volume=100),
            PriceHistory(symbol=bank_co, date=dt.date(2026, 8, 1), close=100.0, volume=100),
        ]
    )
    db.commit()

    holdings = compute_holdings(db, user_id)["holdings"]
    allocation = build_allocation_section(db, holdings)

    by_industry = {r["label"]: r["value"] for r in allocation["by_industry"]}
    assert by_industry == {"Information Technology": 2000.0, "Financial Services": 1000.0}

    by_band = {r["label"]: r["value"] for r in allocation["by_market_cap_band"]}
    # it_co's market_cap 50000 >= LARGE_CAP_MIN_CR (20000) -> Large Cap.
    # bank_co's 3000 < MID_CAP_MIN_CR (5000) -> Small Cap.
    assert by_band == {"Large Cap": 2000.0, "Small Cap": 1000.0}

    pct_by_industry = {r["label"]: r["pct"] for r in allocation["by_industry"]}
    assert pct_by_industry["Information Technology"] == pytest.approx(2000 / 3000 * 100)


def test_build_allocation_section_excludes_holdings_with_no_live_price(
    db: Session, _company: None, _account: uuid_module.UUID
) -> None:
    user_id = _account
    db.add(_txn(SYM, "buy", 10, 100.0, dt.date(2025, 1, 1), user_id=user_id))
    db.commit()

    holdings = compute_holdings(db, user_id)["holdings"]
    allocation = build_allocation_section(db, holdings)
    assert allocation["by_industry"] == []
    assert allocation["excluded_symbols"] == [SYM]


def test_build_top_movers_section_ranks_gainers_and_losers_by_pnl_pct() -> None:
    holdings = [
        {
            "symbol": "A",
            "unrealized_pnl_pct": 50.0,
            "unrealized_pnl": 500.0,
            "market_value": 1500.0,
        },
        {
            "symbol": "B",
            "unrealized_pnl_pct": -30.0,
            "unrealized_pnl": -300.0,
            "market_value": 700.0,
        },
        {"symbol": "C", "unrealized_pnl_pct": None, "unrealized_pnl": None, "market_value": None},
    ]
    movers = build_top_movers_section(holdings, limit=5)
    assert movers["gainers"][0]["symbol"] == "A"
    assert movers["losers"][0]["symbol"] == "B"
    assert movers["unranked_symbols"] == ["C"]
    assert movers["ranked_from"] == 2
    assert movers["total"] == 3


def test_build_top_movers_section_respects_limit() -> None:
    holdings = [
        {
            "symbol": f"S{i}",
            "unrealized_pnl_pct": float(i),
            "unrealized_pnl": 1.0,
            "market_value": 1.0,
        }
        for i in range(10)
    ]
    movers = build_top_movers_section(holdings, limit=3)
    assert len(movers["gainers"]) == 3
    assert len(movers["losers"]) == 3


def test_build_dividend_tracking_section_credits_only_real_shares_held(
    db: Session, _company: None, _account: uuid_module.UUID
) -> None:
    user_id = _account
    db.add_all(
        [
            # Held through the ex-date -> counted.
            _txn(SYM, "buy", 10, 100.0, dt.date(2025, 5, 1), user_id=user_id),
            DividendRecord(symbol=SYM, ex_date=dt.date(2025, 8, 1), amount_per_share=5.0),
        ]
    )
    db.commit()

    result = build_dividend_tracking_section(db, user_id)
    assert result["by_financial_year"] == [
        {
            "financial_year": "2025-2026",
            "total": pytest.approx(50.0),
            "by_symbol": [{"symbol": SYM, "amount": pytest.approx(50.0)}],
        }
    ]


def test_build_dividend_tracking_section_excludes_a_dividend_before_the_buy(
    db: Session, _company: None, _account: uuid_module.UUID
) -> None:
    user_id = _account
    db.add_all(
        [
            # Ex-date is BEFORE this user ever bought the stock.
            DividendRecord(symbol=SYM, ex_date=dt.date(2025, 1, 1), amount_per_share=5.0),
            _txn(SYM, "buy", 10, 100.0, dt.date(2025, 5, 1), user_id=user_id),
        ]
    )
    db.commit()

    result = build_dividend_tracking_section(db, user_id)
    assert result["by_financial_year"] == []


def test_build_dividend_tracking_section_excludes_a_dividend_after_a_full_sell(
    db: Session, _company: None, _account: uuid_module.UUID
) -> None:
    user_id = _account
    db.add_all(
        [
            _txn(SYM, "buy", 10, 100.0, dt.date(2025, 1, 1), user_id=user_id),
            _txn(SYM, "sell", 10, 150.0, dt.date(2025, 6, 1), user_id=user_id),
            # Ex-date after the position was fully closed.
            DividendRecord(symbol=SYM, ex_date=dt.date(2025, 8, 1), amount_per_share=5.0),
        ]
    )
    db.commit()

    result = build_dividend_tracking_section(db, user_id)
    assert result["by_financial_year"] == []


def test_build_portfolio_deltas_combines_all_three_sections(
    db: Session, _company: None, _account: uuid_module.UUID
) -> None:
    user_id = _account
    db.add(_txn(SYM, "buy", 10, 100.0, dt.date(2025, 1, 1), user_id=user_id))
    db.commit()

    result = build_portfolio_deltas(db, user_id)
    assert set(result.keys()) == {"allocation", "movers", "dividends"}


# --------------------------------------------------------------------------
# HTTP layer -- CSRF, validation, isolation
# --------------------------------------------------------------------------


def _signup(client: TestClient, email: str) -> str:
    response = client.post(
        "/auth/signup",
        json={
            "email": email,
            "password": "correct-horse-battery-staple",
            "consent_given": True,
            "consent_version": "v1",
        },
    )
    assert response.status_code == 201, response.text
    return client.cookies.get(CSRF_COOKIE)


def test_record_transaction_round_trips_through_the_api(client: TestClient) -> None:
    csrf = _signup(client, "portfolio-a@example.com")
    response = client.post(
        "/portfolio/transactions",
        json={
            "symbol": "TCS",
            "transaction_type": "buy",
            "quantity": 10,
            "price": 3500.0,
            "transaction_date": "2025-01-01",
        },
        headers={CSRF_HEADER: csrf},
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["symbol"] == "TCS"
    assert body["quantity"] == 10

    listed = client.get("/portfolio/transactions")
    assert listed.status_code == 200
    assert any(t["id"] == body["id"] for t in listed.json())


def test_record_transaction_rejects_unknown_symbol(client: TestClient) -> None:
    csrf = _signup(client, "portfolio-b@example.com")
    response = client.post(
        "/portfolio/transactions",
        json={
            "symbol": "NOTREAL",
            "transaction_type": "buy",
            "quantity": 1,
            "price": 100.0,
            "transaction_date": "2025-01-01",
        },
        headers={CSRF_HEADER: csrf},
    )
    assert response.status_code == 400


def test_record_transaction_requires_csrf(client: TestClient) -> None:
    _signup(client, "portfolio-c@example.com")
    response = client.post(
        "/portfolio/transactions",
        json={
            "symbol": "TCS",
            "transaction_type": "buy",
            "quantity": 1,
            "price": 100.0,
            "transaction_date": "2025-01-01",
        },
    )
    assert response.status_code == 403


def test_holdings_endpoint_carries_the_capital_gains_disclaimer(client: TestClient) -> None:
    _signup(client, "portfolio-d@example.com")
    response = client.get("/portfolio/holdings")
    assert response.status_code == 200
    assert "not tax advice" in response.json()["disclaimer"]


def test_deltas_endpoint_requires_login(client: TestClient) -> None:
    response = client.get("/portfolio/deltas")
    assert response.status_code == 401


def test_deltas_endpoint_returns_all_three_sections_with_disclaimer(client: TestClient) -> None:
    _signup(client, "portfolio-deltas@example.com")
    response = client.get("/portfolio/deltas")
    assert response.status_code == 200
    body = response.json()
    assert set(body.keys()) == {"allocation", "movers", "dividends", "disclaimer"}
    assert "not tax advice" in body["disclaimer"]


def test_deltas_endpoint_does_not_leak_between_users(client: TestClient, db: Session) -> None:
    csrf_a = _signup(client, "portfolio-deltas-a@example.com")
    client.post(
        "/portfolio/transactions",
        json={
            "symbol": "TCS",
            "transaction_type": "buy",
            "quantity": 10,
            "price": 100.0,
            "transaction_date": "2025-01-01",
        },
        headers={CSRF_HEADER: csrf_a},
    )

    _signup(client, "portfolio-deltas-b@example.com")
    response = client.get("/portfolio/deltas")
    assert response.status_code == 200
    # User B has never transacted -- an empty dividend/movers view, not
    # user A's TCS position.
    assert response.json()["movers"]["total"] == 0
    assert response.json()["dividends"]["by_financial_year"] == []


def test_csv_import_is_all_or_nothing(client: TestClient) -> None:
    csrf = _signup(client, "portfolio-e@example.com")
    bad_csv = (
        "symbol,transaction_type,quantity,price,transaction_date\n"
        "TCS,buy,10,3500,2025-01-01\n"
        "TCS,buy,not-a-number,3500,2025-02-01\n"
    )
    response = client.post(
        "/portfolio/transactions/import",
        json={"csv_text": bad_csv},
        headers={CSRF_HEADER: csrf},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["imported"] == 0
    assert body["errors"]

    # Nothing from the good row landed either.
    listed = client.get("/portfolio/transactions").json()
    assert listed == []


def test_csv_import_accepts_a_valid_file(client: TestClient) -> None:
    csrf = _signup(client, "portfolio-f@example.com")
    good_csv = (
        "symbol,transaction_type,quantity,price,transaction_date,fees\n"
        "TCS,buy,10,3500,2025-01-01,20\n"
        "INFY,buy,5,1500,2025-02-01,\n"
    )
    response = client.post(
        "/portfolio/transactions/import",
        json={"csv_text": good_csv},
        headers={CSRF_HEADER: csrf},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["imported"] == 2
    assert body["errors"] == []


def test_cross_user_transaction_delete_is_rejected(client: TestClient) -> None:
    client_a = TestClient(app)
    client_b = TestClient(app)

    csrf_a = _signup(client_a, "portfolio-g@example.com")
    _signup(client_b, "portfolio-h@example.com")

    created = client_a.post(
        "/portfolio/transactions",
        json={
            "symbol": "TCS",
            "transaction_type": "buy",
            "quantity": 1,
            "price": 100.0,
            "transaction_date": "2025-01-01",
        },
        headers={CSRF_HEADER: csrf_a},
    ).json()

    csrf_b = client_b.cookies.get(CSRF_COOKIE)
    response = client_b.delete(
        f"/portfolio/transactions/{created['id']}", headers={CSRF_HEADER: csrf_b}
    )
    assert response.status_code == 404

    still_there = client_a.get("/portfolio/transactions").json()
    assert any(t["id"] == created["id"] for t in still_there)


def test_capital_gains_endpoint_rejects_malformed_financial_year(client: TestClient) -> None:
    _signup(client, "portfolio-i@example.com")
    response = client.get("/portfolio/capital-gains", params={"financial_year": "bogus"})
    assert response.status_code == 400
