"""
Notifications API -- BUILD_PLAN_V2 Prompt 20.

Same isolation split as alerts.py's router: every route here is
authenticated, and per-user scoping happens in the service layer, not
here, so a future second caller (an export, an admin view) inherits the
same boundary rather than having to reimplement it.
"""

from __future__ import annotations

import uuid as uuid_module

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db, verify_csrf
from app.core.disclaimers import SCREENING_DISCLAIMER
from app.models.users import Account
from app.services import notifications as notifications_service

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("")
def list_notifications(
    unread_only: bool = False,
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> dict:
    return {
        "notifications": notifications_service.list_notifications(
            db, user.id, unread_only=unread_only
        ),
        "unread_count": notifications_service.unread_count(db, user.id),
        # Rule 4: some notifications are alert-fired signals about a
        # security, same reasoning as the alerts endpoints.
        "disclaimer": SCREENING_DISCLAIMER,
    }


@router.post("/{notification_id}/read", dependencies=[Depends(verify_csrf)])
def mark_read(
    notification_id: uuid_module.UUID,
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> dict:
    if not notifications_service.mark_read(db, user.id, notification_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Notification not found")
    return {"ok": True}


@router.post("/read-all", dependencies=[Depends(verify_csrf)])
def mark_all_read(db: Session = Depends(get_db), user: Account = Depends(get_current_user)) -> dict:
    changed = notifications_service.mark_all_read(db, user.id)
    return {"marked_read": changed}
