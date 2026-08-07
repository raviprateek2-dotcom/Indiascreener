"""
httpOnly secure cookies for auth (never localStorage — CLAUDE.md rule 6),
plus the CSRF cookie/header pair for the double-submit CSRF defense in
app/api/deps.py.

`access_token` and `refresh_token` are httpOnly (JS can't read them, so
they aren't exfiltratable via XSS). `csrf_token` is deliberately NOT
httpOnly — the frontend reads it and echoes it back in the X-CSRF-Token
header on state-changing requests; an attacker's cross-site request can't
read the cookie to forge that header, which is exactly what the
double-submit pattern defends against.
"""

from __future__ import annotations

from fastapi import Response

from app.core.config import settings

ACCESS_TOKEN_COOKIE = "access_token"
REFRESH_TOKEN_COOKIE = "refresh_token"
CSRF_COOKIE = "csrf_token"
CSRF_HEADER = "X-CSRF-Token"

SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}


def _set_cookie(
    response: Response,
    name: str,
    value: str,
    *,
    max_age: int,
    httponly: bool = True,
) -> None:
    """Thin wrapper that centralises the four cookie params every call
    shares (secure, samesite, domain, path) so they're typed once."""
    response.set_cookie(
        name,
        value,
        max_age=max_age,
        httponly=httponly,
        secure=settings.cookie_secure,
        samesite="lax",
        domain=settings.cookie_domain,
        path="/",
    )


def set_auth_cookies(
    response: Response, *, access_token: str, refresh_token: str, csrf_token: str
) -> None:
    _set_cookie(
        response,
        ACCESS_TOKEN_COOKIE,
        access_token,
        max_age=settings.access_token_ttl_minutes * 60,
    )
    _set_cookie(
        response,
        REFRESH_TOKEN_COOKIE,
        refresh_token,
        max_age=settings.refresh_token_ttl_days * 24 * 60 * 60,
    )
    # Not httpOnly — see module docstring.
    _set_cookie(
        response,
        CSRF_COOKIE,
        csrf_token,
        max_age=settings.refresh_token_ttl_days * 24 * 60 * 60,
        httponly=False,
    )


def clear_auth_cookies(response: Response) -> None:
    for name in (ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE, CSRF_COOKIE):
        response.delete_cookie(name, domain=settings.cookie_domain, path="/")
