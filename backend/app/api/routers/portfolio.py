"""
Portfolio tracking API -- BUILD_PLAN.md Prompt 10.

Every endpoint requires login and filters by the authenticated user's id
at the query level (CLAUDE.md rule 7) -- there is no cross-user read path
here, verified in tests/test_portfolio.py the same way watchlist.py's
isolation is verified: two real accounts, attempt cross-user access,
confirm it's rejected.

CSV import takes the file's text content in the JSON body
(`ImportTransactionsRequest.csv_text`) rather than a multipart file
upload -- this app has no other multipart endpoint and no
`python-multipart` dependency yet; the frontend reads the uploaded
File's text client-side (FileReader) and posts it as a string, which
needs nothing new on either side. Revisit if a second file-upload
feature ever makes the multipart dependency worth adding for real.
"""

from __future__ import annotations

import datetime as dt
import uuid as uuid_module

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db, verify_csrf
from app.core.disclaimers import CAPITAL_GAINS_DISCLAIMER
from app.models.portfolio import Transaction
from app.models.users import Account
from app.services import portfolio as portfolio_service

router = APIRouter(prefix="/portfolio", tags=["portfolio"])


class TransactionPublic(BaseModel):
    id: uuid_module.UUID
    symbol: str
    transaction_type: str
    quantity: float
    price: float
    transaction_date: dt.date
    fees: float | None

    model_config = {"from_attributes": True}


class RecordTransactionRequest(BaseModel):
    symbol: str
    transaction_type: str
    quantity: float = Field(gt=0)
    price: float = Field(ge=0)
    transaction_date: dt.date
    fees: float | None = Field(default=None, ge=0)


class ImportTransactionsRequest(BaseModel):
    csv_text: str


@router.get("/transactions", response_model=list[TransactionPublic])
def list_transactions(
    db: Session = Depends(get_db), user: Account = Depends(get_current_user)
) -> list[Transaction]:
    return portfolio_service.list_transactions(db, user.id)


@router.post(
    "/transactions",
    response_model=TransactionPublic,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(verify_csrf)],
)
def record_transaction(
    body: RecordTransactionRequest,
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> Transaction:
    try:
        txn = portfolio_service.record_transaction(
            db,
            user_id=user.id,
            symbol=body.symbol.strip().upper(),
            transaction_type=body.transaction_type.strip().lower(),
            quantity=body.quantity,
            price=body.price,
            transaction_date=body.transaction_date,
            fees=body.fees,
        )
    except ValueError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc
    return txn


@router.post("/transactions/import", dependencies=[Depends(verify_csrf)])
def import_transactions(
    body: ImportTransactionsRequest,
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> dict:
    return portfolio_service.import_transactions_csv(db, user.id, body.csv_text)


@router.delete(
    "/transactions/{transaction_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_model=None,
    dependencies=[Depends(verify_csrf)],
)
def delete_transaction(
    transaction_id: uuid_module.UUID,
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> None:
    deleted = portfolio_service.delete_transaction(db, user.id, transaction_id)
    if not deleted:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Transaction not found")


@router.get("/holdings")
def get_holdings(db: Session = Depends(get_db), user: Account = Depends(get_current_user)) -> dict:
    payload = portfolio_service.compute_holdings(db, user.id)
    payload["disclaimer"] = CAPITAL_GAINS_DISCLAIMER
    return payload


@router.get("/xirr")
def get_xirr(db: Session = Depends(get_db), user: Account = Depends(get_current_user)) -> dict:
    payload = portfolio_service.portfolio_xirr(db, user.id)
    payload["disclaimer"] = CAPITAL_GAINS_DISCLAIMER
    return payload


@router.get("/deltas")
def get_portfolio_deltas(
    db: Session = Depends(get_db), user: Account = Depends(get_current_user)
) -> dict:
    """Prompt 18e -- allocation (by industry / market-cap band), top
    movers, and per-financial-year dividend tracking. Same tax-adjacent
    disclaimer as the rest of this router's payloads: dividend totals
    here are informational, not a substitute for a real tax computation
    (dividend income tax rules involve slabs and TDS this payload
    doesn't model)."""
    payload = portfolio_service.build_portfolio_deltas(db, user.id)
    payload["disclaimer"] = CAPITAL_GAINS_DISCLAIMER
    return payload


@router.get("/capital-gains")
def get_capital_gains(
    financial_year: str,
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> dict:
    payload = portfolio_service.capital_gains_report(db, user.id, financial_year)
    if payload is None:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            f"Invalid financial_year {financial_year!r} -- expected 'YYYY-YYYY', e.g. '2025-2026'",
        )
    payload["disclaimer"] = CAPITAL_GAINS_DISCLAIMER
    return payload


@router.get("/analytics")
def get_portfolio_analytics(
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> dict:
    """
    Portfolio Risk & Factor Analytics Engine:
    Beta, Sharpe, Sortino, VaR 95%, 1,000-path Monte Carlo simulation,
    dividend cashflow calendar, and sector/cap-tier concentration metrics.
    """
    from app.services.portfolio_analytics import compute_portfolio_analytics

    payload = compute_portfolio_analytics(db, user.id)
    payload["disclaimer"] = CAPITAL_GAINS_DISCLAIMER
    return payload


@router.get("/doctor")
def get_portfolio_doctor(
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> dict:
    """
    Portfolio Doctor 360° Health & Risk Diagnostic Engine:
    Concentration audit, forensic distress flags, valuation balance,
    and prescriptive rebalancing recommendations.
    """
    from app.services.portfolio_doctor import diagnose_portfolio

    return diagnose_portfolio(db, user.id)
