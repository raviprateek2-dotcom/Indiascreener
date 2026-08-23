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

**The database is real and already populated.** Ingested market data
(Nifty 250 constituents, IPOs, price history, market-pulse snapshots) is
committed outside the test transaction and grows between runs, so a test
that assumes it owns a table passes today and fails after the next
ingestion. Two consequences, both learned the hard way:

1. *Reading* — assert by membership, never by equality against a whole
   list. `assert "ZQ Thing" in results` survives; `assert results == [...]`
   is a time bomb (broke test_screener_api.py, then test_market_pulse.py).
2. *Writing* — a table with a UNIQUE column whose values ingestion also
   produces cannot simply be inserted into. `market_pulse.snapshot_cache`
   is keyed on a five-value vocabulary the worker writes, so the test
   clears the table inside its transaction first and the rollback puts
   the real rows back. Tests elsewhere avoid this by keying on synthetic
   `ZQ`-prefixed symbols and emails that ingestion never generates.
"""

from __future__ import annotations

from collections.abc import Generator
from unittest.mock import MagicMock, patch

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
    "payments",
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


@pytest.fixture(autouse=True)
def mock_email_send() -> Generator[MagicMock, None, None]:
    """Patch resend.Emails.send for every test so no test ever hits the real
    Resend API, regardless of whether RESEND_API_KEY is set in the environment.

    Without this, tests that trigger signup/password-reset calls fail with
    resend.exceptions.ValidationError when RESEND_API_KEY is a real key but
    the recipient address is a synthetic @example.com test address — Resend
    rejects those in production. The mock captures calls so tests that want
    to assert a verification email was sent can still do so via the return
    value.
    """
    with patch("resend.Emails.send", return_value={"id": "mock-email-id"}) as mock_send:
        yield mock_send


@pytest.fixture(autouse=True)
def reset_circuit_breaker() -> None:
    """Reset the module-level circuit breaker singleton between every test.

    IndianApiClient shares a single _GLOBAL_CIRCUIT instance across all
    instances. Without this reset, test_circuit_opens_after_threshold_failures
    leaves the breaker in the OPEN state, causing every subsequent test that
    creates an IndianApiClient to get CircuitOpenError immediately instead of
    testing the behavior it intends to test.
    """
    import app.services.indianapi.client as _client_module

    _client_module._GLOBAL_CIRCUIT.consecutive_failures = 0
    _client_module._GLOBAL_CIRCUIT.opened_at = None
    yield
    # Reset again after the test to leave a clean state for the next one.
    _client_module._GLOBAL_CIRCUIT.consecutive_failures = 0
    _client_module._GLOBAL_CIRCUIT.opened_at = None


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


@pytest.fixture
def pro_client(client: TestClient, db: Session) -> TestClient:
    """Authenticated TestClient for a Pro-tier user."""
    from app.models.users import Account

    resp = client.post(
        "/auth/signup",
        json={
            "email": "pro-user@example.com",
            "password": "correct-horse-battery-staple",
            "consent_given": True,
            "consent_version": "v1",
        },
    )
    assert resp.status_code == 201, resp.text
    account = db.query(Account).filter(Account.email == "pro-user@example.com").one()
    account.subscription_tier = "pro"
    db.commit()
    return client
