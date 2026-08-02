"""
Password hashing, JWT access tokens, and opaque high-entropy tokens
(refresh tokens, password-reset tokens, email-verification tokens).

Two different hashing strategies are used deliberately:
- Passwords: Argon2id (slow, memory-hard — resists brute force against a
  low-entropy human-chosen secret).
- Refresh/reset/verification tokens: SHA-256 (fast — these are already
  high-entropy random values, not human-guessable, so a slow hash buys
  nothing and would make every token lookup expensive). Only the hash is
  ever stored; the raw token exists only in the cookie/link sent to the
  user, exactly like docs/BUILD_PLAN.md Prompt 2 specifies.
"""

from __future__ import annotations

import hashlib
import secrets
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError

from app.core.config import settings

_hasher = PasswordHasher()


def hash_password(password: str) -> str:
    # argon2-cffi's stubs type PasswordHasher.hash's return as Any —
    # str(...) is a no-op at runtime (it's already a str) but gives mypy
    # a concrete return type to check callers against.
    return str(_hasher.hash(password))


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bool(_hasher.verify(password_hash, password))
    except VerifyMismatchError:
        return False


def needs_rehash(password_hash: str) -> bool:
    """True if the stored hash was made with older/weaker parameters than
    the hasher's current defaults — call after a successful verify and
    re-hash+save if this returns True."""
    return bool(_hasher.check_needs_rehash(password_hash))


def create_access_token(*, user_id: uuid.UUID, is_admin: bool) -> str:
    now = datetime.now(UTC)
    payload: dict[str, Any] = {
        "sub": str(user_id),
        "is_admin": is_admin,
        "iat": now,
        "exp": now + timedelta(minutes=settings.access_token_ttl_minutes),
        "type": "access",
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> dict[str, Any]:
    """Raises jwt.PyJWTError (or a subclass) on invalid/expired tokens —
    callers should catch that, not assume this always succeeds."""
    payload: dict[str, Any] = jwt.decode(
        token, settings.jwt_secret, algorithms=[settings.jwt_algorithm]
    )
    if payload.get("type") != "access":
        raise jwt.InvalidTokenError("not an access token")
    return payload


def generate_opaque_token() -> str:
    """A random, high-entropy, URL-safe token — used for refresh tokens,
    password-reset tokens, and email-verification tokens. Never store this
    value itself; store hash_opaque_token(token) instead."""
    return secrets.token_urlsafe(48)


def hash_opaque_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def generate_csrf_token() -> str:
    return secrets.token_urlsafe(32)
