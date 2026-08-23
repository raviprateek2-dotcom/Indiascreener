"""
Watchlist CRUD, enrichment and digest.

The bare CRUD below predates Prompt 7 — it existed from Prompt 2 purely
so per-user data isolation could be verified for real: two accounts,
attempt cross-user read/delete by id, confirm it's rejected. Every query
here filters by the authenticated user's id at the query level (never
just by item id) — that's the actual mechanism being verified, not UI
hiding.

Prompt 7 adds the two read endpoints that make it a feature rather than
a list of strings: `/watchlist/enriched` (key fundamental and technical
fields at a glance) and `/watchlist/digest` (what changed). Both delegate
to app/services/watchlist.py, which takes user_id and applies it in the
query for the same reason the alerts service does.
"""

from __future__ import annotations

from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db, verify_csrf
from app.core.disclaimers import SCREENING_DISCLAIMER
from app.models.users import Account, WatchlistItem
from app.services import watchlist as watchlist_service
from app.services.subscription import effective_tier, get_limits

router = APIRouter(prefix="/watchlist", tags=["watchlist"])


class WatchlistItemPublic(BaseModel):
    id: int
    symbol: str
    added_at: datetime

    model_config = {"from_attributes": True}


class AddWatchlistItemRequest(BaseModel):
    symbol: str


@router.get("", response_model=list[WatchlistItemPublic])
def list_watchlist(
    db: Session = Depends(get_db), user: Account = Depends(get_current_user)
) -> list[WatchlistItem]:
    return list(db.execute(select(WatchlistItem).where(WatchlistItem.user_id == user.id)).scalars())


@router.get("/enriched")
def list_watchlist_enriched(
    db: Session = Depends(get_db), user: Account = Depends(get_current_user)
) -> dict:
    """Key fundamental and technical fields at a glance -- BUILD_PLAN
    Prompt 7. Separate from GET /watchlist rather than replacing it: the
    bare list is what add/remove round-trips against, and it shouldn't
    have to carry a snapshot read."""
    payload = watchlist_service.build_watchlist(db, user.id)
    payload["disclaimer"] = SCREENING_DISCLAIMER  # rule 4
    return payload


@router.get("/digest")
def watchlist_digest(
    db: Session = Depends(get_db), user: Account = Depends(get_current_user)
) -> dict:
    payload = watchlist_service.build_digest(db, user.id)
    payload["disclaimer"] = SCREENING_DISCLAIMER
    return payload


@router.post(
    "", response_model=WatchlistItemPublic, dependencies=[Depends(verify_csrf)], status_code=201
)
def add_to_watchlist(
    body: AddWatchlistItemRequest,
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> WatchlistItem:
    tier = effective_tier(user)
    max_watchlist = get_limits(tier)["max_watchlist"]
    if max_watchlist is not None:
        existing = db.execute(
            select(WatchlistItem.id).where(WatchlistItem.user_id == user.id)
        ).all()
        if len(existing) >= max_watchlist:
            raise HTTPException(
                status.HTTP_403_FORBIDDEN,
                detail={
                    "error": "upgrade_required",
                    "current_tier": tier,
                    "required_tier": ["pro"],
                    "message": f"Free plan allows up to {max_watchlist} watchlist items.",
                },
            )
    item = WatchlistItem(user_id=user.id, symbol=body.symbol, added_at=datetime.now(UTC))
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.delete(
    "/{item_id}",
    status_code=204,
    response_model=None,
    dependencies=[Depends(verify_csrf)],
)
def remove_from_watchlist(
    item_id: int, db: Session = Depends(get_db), user: Account = Depends(get_current_user)
) -> None:
    # The user_id filter here — not just WatchlistItem.id == item_id — is
    # the actual per-user isolation enforcement. Without it, any
    # authenticated user could delete any other user's row by guessing an
    # id, which is exactly what Prompt 2's verification step tests for.
    item = db.execute(
        select(WatchlistItem).where(WatchlistItem.id == item_id, WatchlistItem.user_id == user.id)
    ).scalar_one_or_none()
    if item is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Watchlist item not found")
    db.delete(item)
    db.commit()
