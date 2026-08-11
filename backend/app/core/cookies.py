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

`secure` is computed per request, not a static setting -- same
`request.url.scheme == "https" or X-Forwarded-Proto: https` check
app/middleware/security_headers.py already uses for HSTS, and for the
same reason: this backend runs unmodified behind plain-http local dev,
behind Caddy on the real VPS (Prompt 14B), and behind Caddy fronted by
a Cloudflare Tunnel (Prompt 15b's interim beta) -- three deployment
shapes needing three different answers from a single running image. A
static `COOKIE_SECURE=true` env var was tried first and reverted: it
broke the entire local test suite (httpx's TestClient correctly refuses
to send a Secure cookie over the plain http:// it talks to FastAPI's
TestClient over) and would have identically broken real local dev in a
browser, since that also runs over http://localhost. Real HTTPS from
the browser's perspective is what Secure is actually protecting against
-- deriving it from the request that's actually in front of us is both
the fix and the more correct behavior, not a workaround.
"""

from __future__ import annotations

from fastapi import Request, Response

from app.core.config import settings


def request_is_https(request: Request) -> bool:
    """True if the browser's own connection was HTTPS -- directly, or
    reported by a trusted reverse proxy via X-Forwarded-Proto (Caddy
    sets this by default; so does Cloudflare's tunnel edge). Shared
    with security_headers.py's HSTS check so the two can't drift."""
    return request.url.scheme == "https" or request.headers.get("x-forwarded-proto") == "https"


ACCESS_TOKEN_COOKIE = "access_token"
REFRESH_TOKEN_COOKIE = "refresh_token"
CSRF_COOKIE = "csrf_token"
CSRF_HEADER = "X-CSRF-Token"

SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}


def _set_cookie(
    request: Request,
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
        secure=request_is_https(request),
        samesite="lax",
        domain=settings.cookie_domain,
        path="/",
    )


def set_auth_cookies(
    request: Request,
    response: Response,
    *,
    access_token: str,
    refresh_token: str,
    csrf_token: str,
) -> None:
    _set_cookie(
        request,
        response,
        ACCESS_TOKEN_COOKIE,
        access_token,
        max_age=settings.access_token_ttl_minutes * 60,
    )
    _set_cookie(
        request,
        response,
        REFRESH_TOKEN_COOKIE,
        refresh_token,
        max_age=settings.refresh_token_ttl_days * 24 * 60 * 60,
    )
    # Not httpOnly — see module docstring.
    _set_cookie(
        request,
        response,
        CSRF_COOKIE,
        csrf_token,
        max_age=settings.refresh_token_ttl_days * 24 * 60 * 60,
        httponly=False,
    )


def clear_auth_cookies(request: Request, response: Response) -> None:
    for name in (ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE, CSRF_COOKIE):
        response.delete_cookie(
            name, domain=settings.cookie_domain, path="/", secure=request_is_https(request)
        )
