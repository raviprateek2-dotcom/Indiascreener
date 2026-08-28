"""
FastAPI application entrypoint.

Prompt 1: app scaffold, health check, CORS. Prompt 2 adds: the full
schema (app/models/*, imported via app/db/base.py), auth (app/api/routers
/auth.py), DPDP export/deletion (.../account.py), a minimal watchlist for
verifying per-user isolation (.../watchlist.py), security headers, and
rate limiting. IndianAPI ingestion is still Prompt 3 — not here.
"""

import logging
from collections.abc import Generator
from contextlib import contextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session
from starlette.responses import JSONResponse

from app.core.config import settings
from app.core.monitoring import init_sentry

# Initialized before the router imports below on purpose: sentry_sdk's
# FastAPI/Starlette integration patches machinery those routers'
# decorators touch at import time, so this has to run first to catch
# anything that goes wrong during import, not just during a request.
init_sentry()

from app.api.routers import (  # noqa: E402
    account,
    admin,
    alerts,
    auth,
    backtest,
    companies,
    funds,
    learn,
    logos,
    market,
    notifications,
    oauth,
    portfolio,
    push,
    screener,
    subscription,
    technical_screener,
    watchlist,
    webhooks,
)
from app.db.session import SessionLocal  # noqa: E402
from app.middleware.security_headers import SecurityHeadersMiddleware  # noqa: E402
from app.services.rate_limit import limiter  # noqa: E402

# Interactive API docs (/docs, /redoc) and the raw OpenAPI schema publish
# the full route map -- including admin endpoints -- to anyone. There's no
# reason to expose that in production (every route is still independently
# auth-gated, so this is defense-in-depth / reduced attack-surface, not the
# only line of defense). Enabled in non-production only.
_docs_enabled = not settings.is_production
app = FastAPI(
    title="IndiScreener API",
    version="0.1.0",
    docs_url="/docs" if _docs_enabled else None,
    redoc_url="/redoc" if _docs_enabled else None,
    openapi_url="/openapi.json" if _docs_enabled else None,
)

app.state.limiter = limiter


def _rate_limit_handler(request: Request, exc: Exception) -> JSONResponse:
    return JSONResponse(status_code=429, content={"detail": "Too many requests"})


app.add_exception_handler(RateLimitExceeded, _rate_limit_handler)
app.add_middleware(SlowAPIMiddleware)
app.add_middleware(SecurityHeadersMiddleware)

# CORS: explicit allow-list only, from settings — never widen to "*".
# allow_credentials=True is required for the httpOnly auth cookies to be
# sent cross-origin (frontend on :3000, backend on :8000 in dev).
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(backtest.router)
app.include_router(oauth.router)
app.include_router(account.router)
app.include_router(watchlist.router)
app.include_router(alerts.router)
app.include_router(notifications.router)
app.include_router(push.router)
app.include_router(screener.router)
app.include_router(technical_screener.router)
app.include_router(companies.router)
app.include_router(market.router)
app.include_router(funds.router)
app.include_router(learn.router)
app.include_router(portfolio.router)
app.include_router(admin.router)
app.include_router(logos.router)
app.include_router(subscription.router)
app.include_router(webhooks.router)


@contextmanager
def _db_session() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@app.get("/health")
def health() -> dict:
    """
    Reports API liveness and DB reachability separately. The API can be
    "up" while the database is unreachable — that distinction matters for
    debugging, so don't collapse it into a single boolean.
    """
    db_ok = False
    db_error: str | None = None
    try:
        with _db_session() as db:
            db.execute(text("SELECT 1"))
        db_ok = True
    except Exception as exc:  # noqa: BLE001 - intentionally broad for a health check
        logging.getLogger(__name__).error("Health check DB probe failed", exc_info=exc)
        db_error = (
            str(exc) if settings.environment == "development" else "Database connectivity failure"
        )

    return {
        "status": "ok" if db_ok else "degraded",
        "environment": settings.environment,
        "database_reachable": db_ok,
        "database_error": db_error,
    }


@app.get("/healthz")
def healthz() -> dict:
    """
    Public liveness check, deliberately thinner than /health -- Prompt
    14B routes this one through the edge reverse proxy for external
    uptime monitoring, and /health's `database_error` field can carry a
    raw DB exception string that has no business reaching the open
    internet. /health stays for internal use only (Docker's own
    HEALTHCHECK, debugging over the internal network).
    """
    return {"status": "ok"}


@app.get("/")
def root() -> dict:
    return {"service": "indiscreener-api"}
