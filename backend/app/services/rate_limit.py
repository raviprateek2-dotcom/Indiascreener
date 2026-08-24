"""
Rate limiting — backed by Redis so limits hold across multiple backend
processes/containers.

Auth-specific limits (login/signup/password-reset) are configured in
settings and applied in the auth router.

Tier-aware limits (screener, export, DSL, etc.) use `tier_rate_limit`
which resolves the caller's subscription tier from the access-token
cookie and returns the appropriate rate string.
"""

from __future__ import annotations

import uuid

import jwt
from fastapi import Request
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.core.config import settings
from app.core.security import decode_access_token

limiter = Limiter(key_func=get_remote_address, storage_uri=settings.redis_url)

TIER_LIMITS: dict[str, str] = {
    "pro": "120/minute",
    "free": "30/minute",
    "unauth": "10/minute",
}


def _resolve_tier_from_request(request: Request) -> str:
    """Best-effort tier resolution from the access-token cookie.

    Returns 'pro', 'free', or 'unauth'. Never raises — on any parse
    failure the caller is treated as unauthenticated.
    """
    from app.core.cookies import ACCESS_TOKEN_COOKIE

    token = request.cookies.get(ACCESS_TOKEN_COOKIE)
    if not token:
        return "unauth"

    try:
        payload = decode_access_token(token)
        user_id = uuid.UUID(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        return "unauth"

    from app.db.session import SessionLocal
    from app.models.users import Account
    from app.services.subscription import effective_tier

    db = SessionLocal()
    try:
        user: Account | None = db.get(Account, user_id)
        if user is None or not user.is_active:
            return "unauth"
        return effective_tier(user)
    finally:
        db.close()


def _tier_key(request: Request) -> str:
    """Rate-limit key that separates authenticated users by ID and
    unauthenticated callers by IP."""
    from app.core.cookies import ACCESS_TOKEN_COOKIE

    token = request.cookies.get(ACCESS_TOKEN_COOKIE)
    if token:
        try:
            payload = decode_access_token(token)
            return f"user:{payload['sub']}"
        except (jwt.PyJWTError, KeyError, ValueError):
            pass
    return f"ip:{get_remote_address(request)}"


tier_limiter = Limiter(key_func=_tier_key, storage_uri=settings.redis_url)


def tier_rate_limit(request: Request) -> str:
    """Dynamic limit callable for ``@tier_limiter.limit(tier_rate_limit)``."""
    tier = _resolve_tier_from_request(request)
    return TIER_LIMITS.get(tier, TIER_LIMITS["unauth"])


def check_tier_rate_limit(request: Request) -> None:
    """FastAPI dependency that enforces per-tier rate limiting.

    Usage::

        @router.post("/run", dependencies=[Depends(check_tier_rate_limit)])
        def run_screen_endpoint(...): ...

    Raises 429 when the caller exceeds their tier's limit.
    """
    import time

    import redis as redis_lib
    from fastapi import HTTPException, status

    key_id = _tier_key(request)
    tier = _resolve_tier_from_request(request)
    limit_str = TIER_LIMITS.get(tier, TIER_LIMITS["unauth"])

    max_requests, _, window = limit_str.partition("/")
    max_requests_int = int(max_requests)

    window_seconds = {"second": 1, "minute": 60, "hour": 3600}.get(window, 60)

    client = redis_lib.from_url(settings.redis_url)
    bucket_key = f"rl:tier:{key_id}:{int(time.time()) // window_seconds}"

    current = client.incr(bucket_key)
    if current == 1:
        client.expire(bucket_key, window_seconds + 1)

    if current > max_requests_int:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Rate limit exceeded ({limit_str}). Please slow down.",
        )
