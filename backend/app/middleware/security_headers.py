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
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable

from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware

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
        if request.url.scheme == "https" or request.headers.get("x-forwarded-proto") == "https":
            response.headers["Strict-Transport-Security"] = (
                "max-age=63072000; includeSubDomains; preload"
            )
        return response
