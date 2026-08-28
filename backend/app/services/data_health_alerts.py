"""
Data-health alerting & silent-failure detection (ultra-stability Step 6).

The daily verify job already computes the completeness matrix and integrity
invariants. This turns those into *alerts* so a regression cannot pass
unnoticed, catching the class of failure that actually happened here before
(the Tier-2 analyst job silently ingesting nothing for months):

  1. coverage regression -- a vertical's `ok` count drops run-over-run by
     more than a small tolerance (a store that quietly stops updating).
  2. integrity violation  -- any standing invariant is breached.
  3. silent job failure   -- a recent cron failed, or spent API budget while
     writing 0 rows (succeeded == 0 on a job that should touch many).

Each alert is logged loudly and captured to Sentry (a no-op when no DSN is
set); the caller (the daily verify job) also records the summary into the
run's ops.job_runs notes so it survives the process and is queryable in the
admin job-runs view. Per-symbol gaps are already persisted separately by the
Step-4 completeness flags, so platform-level alerts here deliberately avoid a
fake sentinel symbol (ops.data_quality_flags.symbol is FK'd to a real
company). The previous coverage snapshot is kept in Redis; a missing or
unreadable snapshot simply skips the regression check for that run rather
than false-alarming.
"""

from __future__ import annotations

import datetime as dt
import json
import logging
from typing import Any

import redis
import sentry_sdk
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import settings

logger = logging.getLogger("app.data_health")

SNAPSHOT_KEY = "data_health:coverage_snapshot"
# A vertical's ok-count may wobble by a couple of names day to day (a late
# filing, a symbol resolving/not); only a drop beyond this is a real alert.
COVERAGE_DROP_TOLERANCE = 3


def _coverage_counts(matrix: dict[str, Any]) -> dict[str, int]:
    counts = {v: t["ok"] for v, t in matrix["tally"].items()}
    counts["_fully_ok"] = matrix["fully_ok"]
    return counts


def _load_prev_snapshot(client: redis.Redis) -> dict[str, int] | None:
    try:
        raw = client.get(SNAPSHOT_KEY)
        return json.loads(raw) if raw else None
    except (redis.RedisError, ValueError, TypeError):
        return None


def _store_snapshot(client: redis.Redis, counts: dict[str, int]) -> None:
    try:
        client.set(SNAPSHOT_KEY, json.dumps(counts))
    except redis.RedisError:
        logger.warning("data_health: could not persist coverage snapshot to Redis")


def detect_coverage_regressions(
    current: dict[str, int], previous: dict[str, int] | None
) -> list[str]:
    """Verticals whose ok-count fell by more than the tolerance since last run."""
    if not previous:
        return []
    alerts: list[str] = []
    for vertical, now in current.items():
        before = previous.get(vertical)
        if before is None:
            continue
        if now < before - COVERAGE_DROP_TOLERANCE:
            alerts.append(
                f"coverage regression [{vertical}]: {before} -> {now} " f"(-{before - now}) ok"
            )
    return alerts


def detect_silent_job_failures(db: Session, *, within_hours: int = 26) -> list[str]:
    """Recent crons that failed, or spent budget while writing nothing."""
    since = dt.datetime.now(dt.UTC) - dt.timedelta(hours=within_hours)
    rows = db.execute(
        text(
            "SELECT job_type, status, tickers_succeeded, tickers_failed, completed_at "
            "FROM ops.job_runs WHERE started_at >= :since"
        ),
        {"since": since},
    ).fetchall()
    alerts: list[str] = []
    for r in rows:
        if r.status == "failed":
            alerts.append(f"job failed [{r.job_type}]: {r.tickers_failed} failed")
        elif r.status == "success" and r.tickers_succeeded == 0 and r.tickers_failed > 0:
            # completed "successfully" yet wrote nothing while symbols errored
            # -- the silent-ingestion class of failure.
            alerts.append(
                f"job wrote 0 rows while {r.tickers_failed} symbols failed " f"[{r.job_type}]"
            )
    return alerts


def detect_dead_letter(db: Session) -> list[str]:
    """Symbols the retry ledger has given up on (status='dead') need a human --
    surface them so a persistently-failing symbol is never silently dropped."""
    rows = db.execute(
        text(
            "SELECT job_type, count(*) n FROM ops.ingest_failures "
            "WHERE status = 'dead' GROUP BY job_type"
        )
    ).fetchall()
    return [f"dead-letter [{r.job_type}]: {r.n} symbols exhausted retries" for r in rows]


def evaluate_and_alert(
    db: Session, matrix: dict[str, Any], integrity_violations: list[dict[str, Any]]
) -> list[str]:
    """Run every check, raise alerts (log + Sentry), update the coverage
    snapshot, and return the alert strings raised this run (the caller records
    them into the verify run's job_runs notes)."""
    client = redis.from_url(settings.redis_url)
    current = _coverage_counts(matrix)
    previous = _load_prev_snapshot(client)

    alerts: list[str] = []
    alerts += detect_coverage_regressions(current, previous)
    alerts += [
        f"integrity violation [{v['invariant']}]: {v['count']} symbols"
        for v in integrity_violations
    ]
    alerts += detect_silent_job_failures(db)
    alerts += detect_dead_letter(db)

    for a in alerts:
        logger.warning("DATA HEALTH ALERT: %s", a)
        try:
            sentry_sdk.capture_message(f"[data-health] {a}", level="warning")
        except Exception:  # noqa: BLE001 -- alerting must never break the job
            logger.debug("sentry capture skipped for: %s", a)

    _store_snapshot(client, current)
    return alerts
