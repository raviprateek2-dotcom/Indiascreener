"""
Company detail page API -- BUILD_PLAN.md Prompt 5.

Public read, no login required, same posture as the screener routers:
nothing here mutates state or exposes per-user data, and rule 5
(IndianAPI only from background jobs) is satisfied by construction --
this module only ever reads already-ingested tables via
app/services/company_detail.py, never touches IndianApiClient.

No benchmark-overlay endpoint here, deliberately -- see
company_detail.py's module docstring and market_data.py's IndexHistory
docstring for why.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user_optional, get_db
from app.core.disclaimers import SCREENING_DISCLAIMER
from app.models.users import Account
from app.services import company_detail, price_series

router = APIRouter(prefix="/companies", tags=["companies"])

MIN_COMPARE_SYMBOLS = 2
MAX_COMPARE_SYMBOLS = 4


@router.get("")
def list_companies(db: Session = Depends(get_db)) -> dict:
    """Prompt 19 -- the full Nifty 250 roster, for the command
    palette's stock search. No pagination: 250 rows is small enough to
    ship whole, and a client-side filter over the full list is simpler
    and faster than a debounced per-keystroke search endpoint for a
    universe this size."""
    return {"companies": company_detail.list_all_companies(db)}


@router.get("/{symbol}")
def get_company_detail(
    symbol: str,
    db: Session = Depends(get_db),
    user: Account | None = Depends(get_current_user_optional),
) -> dict:
    # Optional auth, not required: this page stays public for a logged-out
    # visitor (same posture as every other endpoint here) -- being logged
    # in only changes which key-metrics selection renders (Prompt 18c),
    # never whether the page loads at all.
    detail = company_detail.build_company_detail(db, symbol.upper(), user)
    if detail is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Unknown company: {symbol!r}")
    detail["disclaimer"] = SCREENING_DISCLAIMER
    return detail


@router.get("/{symbol}/prices")
def get_company_prices(
    symbol: str,
    range: str = Query(
        price_series.DEFAULT_RANGE,
        description=f"One of {sorted(price_series.RANGE_DAYS)}",
    ),
    interval: str = Query(
        "1d",
        description=f"One of {sorted(price_series.VALID_INTERVALS)}",
    ),
    db: Session = Depends(get_db),
) -> dict:
    """
    Price series for the chart. Separate from GET /companies/{symbol}
    deliberately: the detail payload is already large, and the chart's
    range selector needs to re-fetch just this part rather than the
    whole page's data on every range change.
    """
    try:
        series = price_series.build_price_series(
            db, symbol.upper(), range_key=range, interval=interval
        )
    except (price_series.UnknownRangeError, price_series.UnknownIntervalError) as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc

    if series is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Unknown company: {symbol!r}")

    series["disclaimer"] = SCREENING_DISCLAIMER
    return series


@router.get("/compare/custom")
def get_custom_compare(
    symbols: str = Query(..., description="Comma-separated symbols, 2-4 companies"),
    db: Session = Depends(get_db),
) -> dict:
    parsed = [s.strip().upper() for s in symbols.split(",") if s.strip()]
    # Dedupe while preserving order -- a caller passing the same symbol
    # twice shouldn't silently count toward the 2-4 limit twice.
    seen: set[str] = set()
    deduped = []
    for s in parsed:
        if s not in seen:
            seen.add(s)
            deduped.append(s)

    if not (MIN_COMPARE_SYMBOLS <= len(deduped) <= MAX_COMPARE_SYMBOLS):
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            f"Custom compare needs {MIN_COMPARE_SYMBOLS}-{MAX_COMPARE_SYMBOLS} distinct "
            f"symbols, got {len(deduped)}",
        )

    results = company_detail.build_custom_compare(db, deduped)
    return {
        "requested": deduped,
        "results": results,
        "disclaimer": SCREENING_DISCLAIMER,
    }
