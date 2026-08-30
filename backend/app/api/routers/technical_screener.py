"""
Technical screener API -- BUILD_PLAN.md Prompt 4: "Technical screener:
preset scanners (crossovers, RSI, breakouts, volume spikes)".

A separate router from screener.py (the fundamental screener) because
these results come from fixed Python predicates
(app/services/screener/technical_scanners.py), not from the
Condition/QueryGroup DSL -- see that module's docstring for why a
crossover can't be expressed as a single-row DSL condition. Same
public-read, no-CSRF-needed posture as the fundamental screener: nothing
here mutates state or exposes per-user data, and rule 5 (IndianAPI only
from background jobs) is satisfied by construction -- only the
Redis-cached snapshot is read.
"""

from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user_optional, get_db
from app.core.disclaimers import SCREENING_DISCLAIMER
from app.models.users import Account
from app.services.rate_limit import check_tier_rate_limit
from app.services.screener.snapshot import get_cached_snapshot
from app.services.screener.sorting import sort_results
from app.services.screener.technical_scanners import SCANNERS, SCANNERS_BY_SLUG
from app.services.subscription import FREE_SCANNER_SLUGS, effective_tier

router = APIRouter(prefix="/screener/technical", tags=["screener"])


class ScannerPublic(BaseModel):
    slug: str
    name: str
    description: str
    category: str


class ScannerRunRequest(BaseModel):
    slug: str
    sort_by: str | None = None
    sort_dir: Literal["asc", "desc"] = "asc"
    limit: int | None = Field(default=None, ge=1, le=1000)
    offset: int = Field(default=0, ge=0)


class ScannerRunResponse(BaseModel):
    scanner: ScannerPublic
    results: list[dict]
    total_matched: int
    returned: int
    snapshot_refreshed_at: str | None
    disclaimer: str


# Candlestick scanners are hidden from the UI: their predicates read per-day
# open/high/low, which the snapshot never carries (the Bhavcopy OHLC ingest has
# never populated market_data.price_history.open — see technical_scanners.py's
# own note), so they can only ever return 0 matches. Exposing a scanner that
# always finds nothing is worse than not offering it. Re-enable by clearing
# this set once OHLC is actually populated (verify: a non-null max(open) in
# price_history) — the predicates themselves are correct and need no change.
_HIDDEN_SCANNER_CATEGORIES = frozenset({"candlestick"})


@router.get("/scanners", response_model=list[ScannerPublic])
def list_scanners() -> list[ScannerPublic]:
    return [
        ScannerPublic(slug=s.slug, name=s.name, description=s.description, category=s.category)
        for s in SCANNERS
        if s.category not in _HIDDEN_SCANNER_CATEGORIES
    ]


@router.post(
    "/run", response_model=ScannerRunResponse, dependencies=[Depends(check_tier_rate_limit)]
)
def run_scanner(
    body: ScannerRunRequest,
    db: Session = Depends(get_db),
    user: Account | None = Depends(get_current_user_optional),
) -> ScannerRunResponse:
    scanner = SCANNERS_BY_SLUG.get(body.slug)
    if scanner is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Unknown scanner: {body.slug!r}")

    if body.slug not in FREE_SCANNER_SLUGS:
        tier = effective_tier(user) if user is not None else "free"
        if tier != "pro":
            raise HTTPException(
                status.HTTP_403_FORBIDDEN,
                detail={
                    "error": "upgrade_required",
                    "current_tier": tier,
                    "required_tier": ["pro"],
                    "message": f"Scanner '{scanner.name}' requires a Pro subscription.",
                },
            )

    rows, refreshed_at = get_cached_snapshot(db)
    matched = [row for row in rows if scanner.predicate(row)]

    if body.sort_by is not None:
        matched = sort_results(matched, body.sort_by, body.sort_dir)

    total_matched = len(matched)
    page = (
        matched[body.offset : body.offset + body.limit]
        if body.limit is not None
        else matched[body.offset :]
    )

    return ScannerRunResponse(
        scanner=ScannerPublic(
            slug=scanner.slug,
            name=scanner.name,
            description=scanner.description,
            category=scanner.category,
        ),
        results=page,
        total_matched=total_matched,
        returned=len(page),
        snapshot_refreshed_at=refreshed_at,
        disclaimer=SCREENING_DISCLAIMER,
    )
