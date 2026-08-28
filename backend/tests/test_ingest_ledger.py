"""Tests for the per-symbol ingestion failure ledger (retry + dead-letter)."""

from __future__ import annotations

import datetime as dt

from sqlalchemy.orm import Session

from app.models.core import Company
from app.models.ops import IngestFailure
from app.services.ingest_ledger import (
    BACKOFF_MAX,
    MAX_ATTEMPTS,
    due_retries,
    ledger_summary,
    next_retry_delay,
    record_failure,
    record_success,
)

JOB = "ingest_price_technicals_daily"


def _mk(db: Session, symbol: str) -> None:
    if db.get(Company, symbol) is None:
        db.add(Company(symbol=symbol, name=f"Test {symbol}"))
    db.commit()


def _get(db: Session, symbol: str) -> IngestFailure:
    return (
        db.query(IngestFailure)
        .filter(IngestFailure.symbol == symbol, IngestFailure.job_type == JOB)
        .one()
    )


# --- backoff schedule (pure) ------------------------------------------------
def test_backoff_doubles_then_caps():
    assert next_retry_delay(1) == dt.timedelta(minutes=30)
    assert next_retry_delay(2) == dt.timedelta(hours=1)
    assert next_retry_delay(3) == dt.timedelta(hours=2)
    # far-out attempts are capped, never unbounded
    assert next_retry_delay(20) == BACKOFF_MAX


# --- lifecycle (DB) ---------------------------------------------------------
def test_first_failure_creates_pending_row_with_backoff(db: Session):
    _mk(db, "ZZLED1")
    now = dt.datetime(2026, 8, 28, 12, 0, tzinfo=dt.UTC)
    record_failure(db, "ZZLED1", JOB, "boom", stage="price", now=now)

    row = _get(db, "ZZLED1")
    assert row.status == "pending"
    assert row.attempts == 1
    assert row.last_error == "boom"
    assert row.next_retry_at == now + dt.timedelta(minutes=30)


def test_repeated_failures_dead_letter_at_cap(db: Session):
    _mk(db, "ZZLED2")
    now = dt.datetime(2026, 8, 28, 12, 0, tzinfo=dt.UTC)
    for _ in range(MAX_ATTEMPTS):
        record_failure(db, "ZZLED2", JOB, "boom", stage="price", now=now)

    row = _get(db, "ZZLED2")
    assert row.attempts == MAX_ATTEMPTS
    assert row.status == "dead"
    assert row.next_retry_at is None


def test_success_resolves_open_row(db: Session):
    _mk(db, "ZZLED3")
    record_failure(db, "ZZLED3", JOB, "boom", stage="price")
    record_success(db, "ZZLED3", JOB, stage="price")

    row = _get(db, "ZZLED3")
    assert row.status == "resolved"
    assert row.resolved_at is not None
    assert row.next_retry_at is None


def test_success_is_noop_without_open_row(db: Session):
    _mk(db, "ZZLED4")
    # no prior failure -> nothing to resolve, must not raise or create a row
    record_success(db, "ZZLED4", JOB, stage="price")
    assert db.query(IngestFailure).filter(IngestFailure.symbol == "ZZLED4").count() == 0


def test_due_retries_returns_only_elapsed_pending(db: Session):
    _mk(db, "ZZDUE1")
    _mk(db, "ZZDUE2")
    base = dt.datetime(2026, 8, 28, 12, 0, tzinfo=dt.UTC)
    record_failure(db, "ZZDUE1", JOB, "x", stage="price", now=base)  # next retry +30m
    record_failure(db, "ZZDUE2", JOB, "x", stage="price", now=base)

    # 10 min later: not yet due
    assert due_retries(db, JOB, now=base + dt.timedelta(minutes=10)) == []
    # 40 min later: both due
    due = due_retries(db, JOB, now=base + dt.timedelta(minutes=40))
    assert set(due) == {"ZZDUE1", "ZZDUE2"}


def test_dead_row_not_returned_by_due_retries(db: Session):
    _mk(db, "ZZDEAD")
    now = dt.datetime(2026, 8, 28, 12, 0, tzinfo=dt.UTC)
    for _ in range(MAX_ATTEMPTS):
        record_failure(db, "ZZDEAD", JOB, "boom", stage="price", now=now)
    # far in the future -> still excluded because status is 'dead', not 'pending'
    assert "ZZDEAD" not in due_retries(db, JOB, now=now + dt.timedelta(days=30))


def test_ledger_summary_counts_and_dead_letter(db: Session):
    _mk(db, "ZZSUMD")
    now = dt.datetime(2026, 8, 28, 12, 0, tzinfo=dt.UTC)
    for _ in range(MAX_ATTEMPTS):
        record_failure(db, "ZZSUMD", JOB, "boom", stage="price", now=now)

    summary = ledger_summary(db)
    assert summary["counts"]["dead"] >= 1
    assert any(d["symbol"] == "ZZSUMD" for d in summary["dead_letter"])
