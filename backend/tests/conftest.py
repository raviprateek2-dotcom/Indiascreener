"""
Shared test fixtures.

Runs against the real configured DATABASE_URL (a real Postgres — CI's
`postgres` service, or the dev Docker Compose stack), not sqlite: several
models use Postgres-specific types (UUID, JSONB) that don't have a sqlite
equivalent, and the whole point of this prompt's verification step is
testing against something real.

Each test runs inside a savepoint that's rolled back afterward, even
though endpoint code calls `db.commit()` internally — see the SQLAlchemy
docs' "Joining a Session into an External Transaction" pattern, which is
what `_db_session` implements below. This keeps tests isolated from each
other without needing a throwaway database per run.

Redis is flushed before every test since it's currently only used for
rate limiting (app/services/rate_limit.py) — without this, a rate limit
tripped by one test would bleed into the next one and cause flaky
failures unrelated to what that test is actually checking.
"""

from __future__ import annotations

from collections.abc import Generator

import pytest
import redis as redis_lib
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings
from app.db.base import Base
from app.db.session import get_db
from app.main import app

SCHEMAS = [
    "core",
    "market_data",
    "fundamentals",
    "content",
    "funds",
    "market_pulse",
    "users",
    "portfolio",
    "ops",
]

engine = create_engine(settings.database_url)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(scope="session", autouse=True)
def _ensure_schema() -> None:
    with engine.begin() as conn:
        for schema in SCHEMAS:
            conn.execute(text(f"CREATE SCHEMA IF NOT EXISTS {schema}"))
    Base.metadata.create_all(bind=engine)


@pytest.fixture(autouse=True)
def _flush_rate_limits() -> None:
    redis_lib.from_url(settings.redis_url).flushdb()


@pytest.fixture
def db() -> Generator[Session, None, None]:
    connection = engine.connect()
    outer_transaction = connection.begin()
    session = TestingSessionLocal(bind=connection)

    nested = connection.begin_nested()

    @event.listens_for(session, "after_transaction_end")
    def _restart_savepoint(sess: Session, transaction: object) -> None:
        nonlocal nested
        if not nested.is_active:
            nested = connection.begin_nested()

    try:
        yield session
    finally:
        session.close()
        outer_transaction.rollback()
        connection.close()


@pytest.fixture(autouse=True)
def _seed_test_companies(db: Session) -> None:
    """
    watchlist_items.symbol has a real foreign key to core.companies.symbol
    (per docs/BUILD_PLAN.md Prompt 2's schema) — tests that add a
    watchlist item for 'TCS'/'INFY' need those rows to actually exist
    first, or the FK correctly rejects the insert. Seeded here, once per
    test, inside the same rolled-back transaction as everything else.
    """
    from app.models.core import Company

    for symbol, name in [("TCS", "Tata Consultancy Services"), ("INFY", "Infosys")]:
        if db.get(Company, symbol) is None:
            db.add(Company(symbol=symbol, name=name))
    db.commit()


@pytest.fixture
def client(db: Session) -> Generator[TestClient, None, None]:
    def _override_get_db() -> Generator[Session, None, None]:
        yield db

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
