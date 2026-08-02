"""
FastAPI application entrypoint.

Prompt 1 scope only: app scaffold, health check, CORS. Auth, the real
data model, and IndianAPI ingestion land in Prompts 2 and 3 — don't add
them here, add them in those prompts' own modules.
"""

from collections.abc import Generator
from contextlib import contextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import SessionLocal

app = FastAPI(title="IndiScreener API", version="0.1.0")

# CORS: explicit allow-list only. Update this list as real frontend
# origins are known — never widen this to "*".
ALLOWED_ORIGINS = [
    "http://localhost:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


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
        db_error = str(exc)

    return {
        "status": "ok",
        "environment": settings.environment,
        "database_reachable": db_ok,
        "database_error": db_error,
    }


@app.get("/")
def root() -> dict:
    return {"service": "indiscreener-api", "hot_reload_test": True}
