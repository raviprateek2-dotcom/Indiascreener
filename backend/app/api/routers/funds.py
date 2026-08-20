"""
Mutual funds API -- BUILD_PLAN.md Prompt 6.

Public read, same posture as the other read routers: no per-user data,
no mutation, and CLAUDE.md rule 5 holds by construction since this only
reads already-ingested tables.

Every response carries the disclaimer (rule 4), and every `star_rating`
arrives as an object with its own `basis` string rather than a bare
integer -- see app/services/funds.py for why that's structural rather
than a frontend convention.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.core.disclaimers import SCREENING_DISCLAIMER
from app.services import funds as funds_service

router = APIRouter(prefix="/funds", tags=["funds"])


@router.get("/search")
def search(
    q: str = Query("", description="Substring of the scheme name"),
    sort: str | None = Query(
        None, description="name | return_1y | return_3y | return_5y | star_rating"
    ),
    db: Session = Depends(get_db),
) -> dict:
    result = funds_service.search_funds(db, q, sort=sort)
    result["disclaimer"] = SCREENING_DISCLAIMER
    return result


@router.get("/categories")
def categories(db: Session = Depends(get_db)) -> dict:
    result = funds_service.list_categories(db)
    result["disclaimer"] = SCREENING_DISCLAIMER
    return result


@router.get("/categories/{scheme_type}")
def by_category(
    scheme_type: str,
    sort: str | None = Query(
        None, description="name | return_1y | return_3y | return_5y | star_rating"
    ),
    db: Session = Depends(get_db),
) -> dict:
    result = funds_service.list_by_category(db, scheme_type, sort=sort)
    result["disclaimer"] = SCREENING_DISCLAIMER
    return result


@router.get("/top")
def top_performers(
    period: str = Query("1y", description="1y | 3y | 5y"),
    limit: int = Query(25, ge=1, le=50),
    db: Session = Depends(get_db),
) -> dict:
    result = funds_service.list_top_performers(db, period=period, limit=limit)
    result["disclaimer"] = SCREENING_DISCLAIMER
    return result


@router.get("/compare")
def compare_funds_endpoint(
    ids: str = Query("", description="Comma-separated list of fund IDs to compare (e.g. '1,2,3')"),
    db: Session = Depends(get_db),
) -> dict:
    fund_ids = []
    for piece in ids.split(","):
        cleaned = piece.strip()
        if cleaned.isdigit():
            fund_ids.append(int(cleaned))
    result = funds_service.compare_funds(db, fund_ids)
    result["disclaimer"] = SCREENING_DISCLAIMER
    return result


@router.get("/{fund_id}")
def detail(fund_id: int, db: Session = Depends(get_db)) -> dict:
    fund = funds_service.build_fund_detail(db, fund_id)
    if fund is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Unknown fund: {fund_id}")
    fund["disclaimer"] = SCREENING_DISCLAIMER
    return fund
