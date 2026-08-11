"""
Security headers on every response — CSP, X-Frame-Options, HSTS,
X-Content-Type-Options — per docs/BUILD_PLAN.md Prompt 2. HSTS is only
sent when the request actually arrived over HTTPS (sending it over plain
HTTP in dev would be a no-op at best and misleading at worst).

Behind Prompt 14B's Caddy reverse proxy, `request.url.scheme` is always
"http" -- Caddy terminates TLS and proxies internally over plain HTTP.
Caddy sets X-Forwarded-Proto: https by default, so that header is
checked too; without it, HSTS would silently stop firing the moment a
proxy sits in front of this app, with no test able to catch it since
nothing here talks to a real proxy.

The actual check lives in app/core/cookies.py's request_is_https() --
auth cookies need the identical answer to this same question (is the
browser's own connection HTTPS?), and a second inline copy here once
already looked correct while quietly drifting from the one that matters
for CSRF/session security. One function, two callers.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable

from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware

from app.core.cookies import request_is_https

_CSP = (
    "default-src 'self'; "
    "script-src 'self'; "
    "style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data: https:; "
    "connect-src 'self'; "
    "frame-ancestors 'none'; "
    "base-uri 'self'; "
    "form-action 'self'"
)


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(
        self, request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        response = await call_next(request)
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Content-Security-Policy"] = _CSP
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        if request_is_https(request):
            response.headers["Strict-Transport-Security"] = (
                "max-age=63072000; includeSubDomains; preload"
            )
        return response
