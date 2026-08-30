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


# Candlestick scanners read per-day open/high/low (and the 2-day patterns —
# engulfing, harami — read the prior day's OHLC too). The pipeline is correct:
# the Bhavcopy OHLC ingest fills price_history.open/high/low and the snapshot
# carries them as open/prev_open. But if that ingest hasn't run on consecutive
# days, those fields are null and the predicates can only return 0. So rather
# than a static hide, gate the whole candlestick category on the data actually
# being present — self-healing: the scanners appear once OHLC lands and hide if
# it goes stale, so a user is never offered a scanner that can only find nothing.
_CANDLESTICK_CATEGORY = "candlestick"


def _candlestick_data_available(db: Session) -> bool:
    """True when the cached snapshot carries prior-day OHLC on a meaningful
    fraction of rows — enough for both the single-day and 2-day candlestick
    predicates to work. `prev_open` implies `open` is populated too, so this
    one check covers the whole category."""
    rows, _ = get_cached_snapshot(db)
    if not rows:
        return False
    with_prev_ohlc = sum(1 for r in rows if r.get("prev_open") is not None)
    # A handful of incidental values shouldn't flip the gate on; require a
    # quarter of the universe (or at least 50 rows) to carry prior-day OHLC.
    return with_prev_ohlc >= max(50, len(rows) // 4)


@router.get("/scanners", response_model=list[ScannerPublic])
def list_scanners(db: Session = Depends(get_db)) -> list[ScannerPublic]:
    include_candlestick = _candlestick_data_available(db)
    return [
        ScannerPublic(slug=s.slug, name=s.name, description=s.description, category=s.category)
        for s in SCANNERS
        if include_candlestick or s.category != _CANDLESTICK_CATEGORY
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
