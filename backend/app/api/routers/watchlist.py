"""
Minimal watchlist CRUD. The full feature (key fundamental/technical
fields at a glance) is Prompt 7 — this exists now specifically so
Prompt 2's per-user data isolation can be verified for real: two accounts,
attempt cross-user read/delete by id, confirm it's rejected. Every query
here filters by the authenticated user's id at the query level (never
just by item id) — that's the actual mechanism being verified, not UI
hiding.
"""

from __future__ import annotations

from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db, verify_csrf
from app.models.users import Account, WatchlistItem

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
    return list(
        db.execute(
            select(WatchlistItem).where(WatchlistItem.user_id == user.id)
        ).scalars()
    )


@router.post(
    "", response_model=WatchlistItemPublic, dependencies=[Depends(verify_csrf)], status_code=201
)
def add_to_watchlist(
    body: AddWatchlistItemRequest,
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> WatchlistItem:
    item = WatchlistItem(
        user_id=user.id, symbol=body.symbol, added_at=datetime.now(UTC)
    )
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
        select(WatchlistItem).where(
            WatchlistItem.id == item_id, WatchlistItem.user_id == user.id
        )
    ).scalar_one_or_none()
    if item is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Watchlist item not found")
    db.delete(item)
    db.commit()
