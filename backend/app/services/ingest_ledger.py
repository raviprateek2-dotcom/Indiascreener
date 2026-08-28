"""
Per-symbol ingestion failure ledger — bounded retry + dead-letter
(ultra-stability Step 6 completion).

The per-symbol ingest jobs (price/technicals, stock, analyst) call
`record_failure` when a symbol errors and `record_success` when it succeeds.
A failure upserts a row in ops.ingest_failures with an exponential-backoff
`next_retry_at`; the `retry_failed_ingests` cron re-runs the matching ingest
for due `pending` rows via `due_retries` and reports the outcome back through
`record_success` / `record_failure`. After `MAX_ATTEMPTS` a row is
dead-lettered (`status='dead'`, no further auto-retry) and surfaced in admin.

The backoff schedule is a pure function so it is unit-testable without a DB.
"""

from __future__ import annotations

import datetime as dt

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.models.ops import IngestFailure

# After this many failed attempts a symbol is dead-lettered (stops auto-retry).
MAX_ATTEMPTS = 5
# Exponential backoff base; delay = BASE * 2**(attempts-1), capped at MAX.
BACKOFF_BASE = dt.timedelta(minutes=30)
BACKOFF_MAX = dt.timedelta(hours=24)


def next_retry_delay(attempts: int) -> dt.timedelta:
    """Backoff for the Nth attempt (1-based): 30m, 1h, 2h, 4h, ... capped 24h."""
    if attempts < 1:
        attempts = 1
    seconds = BACKOFF_BASE.total_seconds() * (2 ** (attempts - 1))
    return min(dt.timedelta(seconds=seconds), BACKOFF_MAX)


def record_failure(
    db: Session,
    symbol: str,
    job_type: str,
    error: str,
    *,
    stage: str = "",
    now: dt.datetime | None = None,
) -> None:
    """Upsert a failure row: bump attempts, schedule the next retry, or
    dead-letter once the cap is reached. Commits its own small transaction so
    a caller rollback of the ingest can't lose the ledger entry."""
    now = now or dt.datetime.now(dt.UTC)
    row = (
        db.query(IngestFailure)
        .filter(
            IngestFailure.symbol == symbol,
            IngestFailure.job_type == job_type,
            IngestFailure.stage == stage,
        )
        .one_or_none()
    )
    if row is None:
        row = IngestFailure(
            symbol=symbol,
            job_type=job_type,
            stage=stage,
            first_failed_at=now,
            last_failed_at=now,
            attempts=0,
        )
        db.add(row)

    row.attempts += 1
    row.last_failed_at = now
    row.last_error = (error or "")[:2000]
    row.resolved_at = None
    if row.attempts >= MAX_ATTEMPTS:
        row.status = "dead"
        row.next_retry_at = None
    else:
        row.status = "pending"
        row.next_retry_at = now + next_retry_delay(row.attempts)
    db.commit()


def record_success(
    db: Session,
    symbol: str,
    job_type: str,
    *,
    stage: str = "",
    now: dt.datetime | None = None,
) -> None:
    """Mark any open ledger row for this symbol/job/stage resolved. A no-op when
    there is no open row (the common, healthy case), so it is cheap to call on
    every successful symbol."""
    now = now or dt.datetime.now(dt.UTC)
    row = (
        db.query(IngestFailure)
        .filter(
            IngestFailure.symbol == symbol,
            IngestFailure.job_type == job_type,
            IngestFailure.stage == stage,
            IngestFailure.status != "resolved",
        )
        .one_or_none()
    )
    if row is None:
        return
    row.status = "resolved"
    row.resolved_at = now
    row.next_retry_at = None
    db.commit()


def due_retries(
    db: Session, job_type: str, *, limit: int = 250, now: dt.datetime | None = None
) -> list[str]:
    """Symbols with a `pending` row for this job whose backoff has elapsed."""
    now = now or dt.datetime.now(dt.UTC)
    rows = db.execute(
        text(
            "SELECT symbol FROM ops.ingest_failures "
            "WHERE job_type = :jt AND status = 'pending' "
            "AND (next_retry_at IS NULL OR next_retry_at <= :now) "
            "ORDER BY next_retry_at NULLS FIRST LIMIT :lim"
        ),
        {"jt": job_type, "now": now, "lim": limit},
    ).fetchall()
    return [r.symbol for r in rows]


def ledger_summary(db: Session) -> dict:
    """Counts by status + the current dead-letter list, for admin/alerting."""
    counts = {
        r.status: r.n
        for r in db.execute(
            text("SELECT status, count(*) n FROM ops.ingest_failures GROUP BY status")
        )
    }
    dead = db.execute(
        text(
            "SELECT symbol, job_type, stage, attempts, last_failed_at, last_error "
            "FROM ops.ingest_failures WHERE status = 'dead' "
            "ORDER BY last_failed_at DESC LIMIT 200"
        )
    ).fetchall()
    return {
        "counts": {s: counts.get(s, 0) for s in ("pending", "dead", "resolved")},
        "dead_letter": [
            {
                "symbol": r.symbol,
                "job_type": r.job_type,
                "stage": r.stage,
                "attempts": r.attempts,
                "last_failed_at": r.last_failed_at.isoformat() if r.last_failed_at else None,
                "last_error": r.last_error,
            }
            for r in dead
        ],
    }
