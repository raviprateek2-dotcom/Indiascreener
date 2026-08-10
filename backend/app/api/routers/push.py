"""
Web push subscription API -- BUILD_PLAN_V2 Prompt 20.

Persist-only: these endpoints never send a synchronous "test push" from
a request handler (real network I/O belongs in the worker jobs, not a
live request path -- same posture as every other outbound network call
in this codebase). Same isolation split as alerts.py's router: per-user
scoping happens in the service layer.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db, verify_csrf
from app.core.config import settings
from app.models.users import Account
from app.services import push as push_service

router = APIRouter(prefix="/push", tags=["push"])


class SubscribeRequest(BaseModel):
    endpoint: str
    keys: dict[str, str]


class UnsubscribeRequest(BaseModel):
    endpoint: str


class VapidPublicKeyResponse(BaseModel):
    vapid_public_key: str | None


@router.get("/vapid-public-key", response_model=VapidPublicKeyResponse)
def get_vapid_public_key() -> VapidPublicKeyResponse:
    """None when push isn't configured -- the frontend uses this to
    decide whether to offer the push toggle at all."""
    return VapidPublicKeyResponse(vapid_public_key=settings.vapid_public_key)


@router.post("/subscribe", status_code=201, dependencies=[Depends(verify_csrf)])
def subscribe(
    body: SubscribeRequest,
    request: Request,
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> dict:
    push_service.create_subscription(
        db,
        user.id,
        endpoint=body.endpoint,
        p256dh_key=body.keys.get("p256dh", ""),
        auth_key=body.keys.get("auth", ""),
        user_agent=request.headers.get("user-agent"),
    )
    db.commit()
    return {"ok": True}


@router.post("/unsubscribe", dependencies=[Depends(verify_csrf)])
def unsubscribe(
    body: UnsubscribeRequest,
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> dict:
    push_service.delete_subscription(db, user.id, body.endpoint)
    return {"ok": True}
