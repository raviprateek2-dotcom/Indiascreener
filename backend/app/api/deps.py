"""
Shared FastAPI dependencies: DB session, current-user extraction from the
httpOnly access-token cookie, admin gate, CSRF verification for
state-changing requests, and client IP extraction (used for rate limiting
and audit logging).
"""

from __future__ import annotations

import secrets
import uuid

import jwt
from fastapi import Cookie, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.cookies import ACCESS_TOKEN_COOKIE, CSRF_COOKIE, CSRF_HEADER, SAFE_METHODS
from app.core.security import decode_access_token
from app.db.session import get_db
from app.models.users import Account
from app.services.subscription import effective_tier

__all__ = [
    "get_db",
    "get_current_user",
    "get_current_user_optional",
    "get_current_admin",
    "require_tier",
    "verify_csrf",
    "get_client_ip",
]


def get_client_ip(request: Request) -> str | None:
    # Trust X-Forwarded-For only once a reverse proxy is actually in front
    # of this (Prompt 9) — for now, request.client is the direct peer.
    return request.client.host if request.client else None


def get_current_user(
    access_token: str | None = Cookie(default=None, alias=ACCESS_TOKEN_COOKIE),
    db: Session = Depends(get_db),
) -> Account:
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated"
    )
    if not access_token:
        raise unauthorized
    try:
        payload = decode_access_token(access_token)
        user_id = uuid.UUID(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError) as exc:
        raise unauthorized from exc

    user: Account | None = db.get(Account, user_id)
    if user is None or not user.is_active:
        raise unauthorized
    return user


def get_current_user_optional(
    access_token: str | None = Cookie(default=None, alias=ACCESS_TOKEN_COOKIE),
    db: Session = Depends(get_db),
) -> Account | None:
    """Same lookup as get_current_user, but returns None instead of
    raising when there's no session — for endpoints usable both logged
    out and logged in (e.g. sharing a screener query), where being
    logged in only changes attribution, not access."""
    if not access_token:
        return None
    try:
        payload = decode_access_token(access_token)
        user_id = uuid.UUID(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        return None
    user: Account | None = db.get(Account, user_id)
    if user is None or not user.is_active:
        return None
    return user


def get_current_admin(user: Account = Depends(get_current_user)) -> Account:
    if not user.is_admin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin access required")
    return user


def require_tier(*allowed_tiers: str):
    """FastAPI dependency factory for tier-gated endpoints."""

    async def dependency(user: Account = Depends(get_current_user)) -> Account:
        tier = effective_tier(user)
        if tier not in allowed_tiers:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "error": "upgrade_required",
                    "current_tier": tier,
                    "required_tier": list(allowed_tiers),
                    "message": "This feature requires a Pro subscription.",
                },
            )
        return user

    return dependency


def verify_csrf(
    request: Request,
    csrf_cookie: str | None = Cookie(default=None, alias=CSRF_COOKIE),
) -> None:
    """Double-submit CSRF check for any state-changing request made by an
    authenticated (cookie-carrying) session. Safe methods are exempt."""
    if request.method in SAFE_METHODS:
        return
    header_token = request.headers.get(CSRF_HEADER)
    if not csrf_cookie or not header_token or not secrets.compare_digest(csrf_cookie, header_token):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="CSRF check failed")
