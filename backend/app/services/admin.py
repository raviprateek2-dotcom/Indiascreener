"""
Admin operational tooling -- BUILD_PLAN.md Prompt 11.

Every function here is only ever reachable through
app/api/routers/admin.py, which gates every route on
app.api.deps.get_current_admin. The frontend's own /admin page also
checks `user.is_admin` before rendering, but that's UX only, not a
security boundary -- same "query/dependency-level enforcement, not UI
hiding" rule this project already applies to per-user isolation
(CLAUDE.md rule 7), just for a role instead of an owner id. Don't ever
add a second frontend-only gate and treat it as sufficient.

Deliberately does NOT import app.worker: worker.py imports
app.services.indianapi.client at module level, and CLAUDE.md rule 5
("IndianAPI is called only from background jobs, never a live user
request path") is enforced by keeping that import chain out of the
FastAPI process entirely, not just by not calling the client directly.
Importing app.worker here to read WorkerSettings.functions would defeat
that even though nothing in this file would ever call IndianAPI itself.
_KNOWN_JOB_TYPES below is a small, independently-maintained allowlist
instead, kept honest by tests/test_admin.py cross-checking it against
worker.py's real job names via a plain text scan of the source (the same
"read the source, don't import it" technique
tests/test_indianapi_compliance.py already uses for the same reason).
"""

from __future__ import annotations

import uuid as uuid_module
from datetime import UTC, datetime

from arq import create_pool
from arq.connections import RedisSettings
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.ops import ApiUsageLog, DataQualityFlag, JobRun
from app.models.users import (
    Account,
    AccountDeletionRequest,
    DataExportRequest,
    Screen,
    ScreenReport,
)
from app.services import deletion, export

# Mirrors worker.py::WorkerSettings.functions -- see module docstring for
# why this is a hand-kept list rather than importing that module.
_KNOWN_JOB_TYPES = frozenset(
    {
        "ingest_market_wide",
        "ingest_stock_daily",
        "ingest_price_technicals_daily",
        "ingest_bhavcopy_ohlc_daily",
        "ingest_corporate_actions_weekly",
        "ingest_annual_ratios_weekly",
        "ingest_mutual_funds",
        "ingest_fund_details_weekly",
        "ingest_commodities",
        "ingest_analyst_daily",
        "ingest_analyst_weekly_tier2",
        "cache_company_logos",
        "evaluate_alerts",
    }
)

# Recent-run tallies are computed over this many rows, not all-time --
# an unhealthy week early in this project's life shouldn't permanently
# color a "how's ingestion doing" summary read a year later.
DEFAULT_JOB_RUNS_WINDOW = 100
DATA_QUALITY_FLAGS_LIMIT = 200
ACCOUNTS_PAGE_SIZE = 50


class UnknownJobTypeError(ValueError):
    """Raised for a re-trigger request naming a job that isn't in the
    known allowlist -- deliberately not a dynamic lookup against
    whatever arq happens to have registered (CLAUDE.md rule 3's
    whitelist-not-denylist spirit, applied to a job name instead of a
    screener query)."""


class SelfTargetError(ValueError):
    """Raised when an admin action would target the admin's own
    account. Self-service /account/* already covers disabling,
    exporting, or deleting your own account -- allowing the same thing
    through the admin panel would just be a second, more confusing path
    to the same result, and for deletion/disable specifically, a way to
    accidentally lock yourself out."""


# --- ingestion health -----------------------------------------------------


def job_runs_summary(db: Session, *, window: int = DEFAULT_JOB_RUNS_WINDOW) -> dict:
    """The most recent `window` runs across all job types, plus a
    per-job-type rollup (latest run, success/failure counts within that
    same window) -- the rollup is what answers "is ingestion healthy at
    a glance," the raw list is what backs a detail view."""
    stmt = select(JobRun).order_by(JobRun.started_at.desc()).limit(window)
    rows = list(db.execute(stmt).scalars())

    by_type: dict[str, list[JobRun]] = {}
    for row in rows:
        by_type.setdefault(row.job_type, []).append(row)

    rollup = []
    for job_type, runs in sorted(by_type.items()):
        latest = max(runs, key=lambda r: r.started_at)
        rollup.append(
            {
                "job_type": job_type,
                "runs_in_window": len(runs),
                "succeeded": sum(1 for r in runs if r.status == "success"),
                "failed": sum(1 for r in runs if r.status == "failed"),
                "last_started_at": latest.started_at,
                "last_completed_at": latest.completed_at,
                "last_status": latest.status,
            }
        )

    return {
        "rollup": rollup,
        "runs": [
            {
                "id": r.id,
                "job_type": r.job_type,
                "started_at": r.started_at,
                "completed_at": r.completed_at,
                "status": r.status,
                "tickers_succeeded": r.tickers_succeeded,
                "tickers_failed": r.tickers_failed,
                "notes": r.notes,
            }
            for r in rows
        ],
    }


async def retrigger_job(job_type: str) -> str:
    """Enqueues one whole-universe run of `job_type` via arq -- see
    PROJECT_STATUS.md's Prompt 11 session for why this re-triggers a
    full data type rather than a single company: every existing ingest_*
    job in worker.py loops over the whole Nifty 250 universe internally,
    and none accept a symbol parameter. Scoping to one company would
    mean changing all 6 job functions' signatures and their Redis lock
    keys (currently keyed only by job_type) -- decided with the user to
    leave that for a follow-up rather than bundle it into this prompt.

    A fresh pool per call, not a pool held open on app.state: this is an
    infrequent, manually-triggered admin action, not a hot path -- the
    connection overhead of opening one per click is negligible, and it
    avoids adding pool lifecycle management to main.py's startup/shutdown
    for something this rarely used.
    """
    if job_type not in _KNOWN_JOB_TYPES:
        raise UnknownJobTypeError(f"Unknown job type: {job_type!r}")

    pool = await create_pool(RedisSettings.from_dsn(settings.redis_url))
    try:
        job = await pool.enqueue_job(job_type)
    finally:
        await pool.close()

    # enqueue_job returns None if arq recognizes this as a duplicate of
    # an already-queued job under the same default job id -- surfacing
    # that distinctly rather than crashing on `.job_id` of None.
    if job is None:
        raise RuntimeError(f"{job_type} is already queued or running")
    return job.job_id


# --- data quality review queue --------------------------------------------


def list_data_quality_flags(
    db: Session, *, reviewed: bool | None = False, symbol: str | None = None
) -> list[dict]:
    """Defaults to unreviewed only (reviewed=False) -- that's the actual
    work queue. Pass reviewed=None to see everything, or reviewed=True
    for an audit trail of what's already been handled."""
    stmt = (
        select(DataQualityFlag)
        .order_by(DataQualityFlag.date.desc())
        .limit(DATA_QUALITY_FLAGS_LIMIT)
    )
    if reviewed is not None:
        stmt = stmt.where(DataQualityFlag.reviewed == reviewed)
    if symbol:
        stmt = stmt.where(DataQualityFlag.symbol == symbol)
    rows = list(db.execute(stmt).scalars())
    return [
        {
            "id": r.id,
            "symbol": r.symbol,
            "date": r.date,
            "field": r.field,
            "issue": r.issue,
            "raw_value": r.raw_value,
            "reviewed": r.reviewed,
        }
        for r in rows
    ]


def review_data_quality_flag(db: Session, flag_id: int) -> DataQualityFlag | None:
    flag = db.get(DataQualityFlag, flag_id)
    if flag is None:
        return None
    flag.reviewed = True
    db.commit()
    db.refresh(flag)
    return flag


# --- community screens (Prompt 17 Slice C) ---------------------------------


def list_screen_reports(db: Session, *, status_filter: str = "pending") -> list[dict]:
    """Pending reports by default -- same "unreviewed queue, not a full
    log" framing as list_data_quality_flags above."""
    reports = (
        db.query(ScreenReport)
        .filter(ScreenReport.status == status_filter)
        .order_by(ScreenReport.created_at.desc())
        .all()
    )
    result = []
    for report in reports:
        screen = db.get(Screen, report.screen_id)
        result.append(
            {
                "id": report.id,
                "screen_id": str(report.screen_id),
                "screen_name": screen.name if screen else None,
                "share_slug": screen.share_slug if screen else None,
                "reason": report.reason,
                "created_at": report.created_at,
                "status": report.status,
            }
        )
    return result


def takedown_screen(db: Session, *, report_id: int) -> Screen | None:
    """Unpublishes the reported screen (is_public=False) and marks the
    report reviewed. Doesn't delete the screen or its owner's access to
    it -- a takedown removes it from the public discovery feed, the
    same real-world effect as set_account_active(active=False) has for
    an account: reversible, not destructive."""
    report = db.get(ScreenReport, report_id)
    if report is None:
        return None
    screen = db.get(Screen, report.screen_id)
    if screen is not None:
        screen.is_public = False
    report.status = "reviewed"
    db.commit()
    if screen is not None:
        db.refresh(screen)
    return screen


def dismiss_screen_report(db: Session, *, report_id: int) -> bool:
    report = db.get(ScreenReport, report_id)
    if report is None:
        return False
    report.status = "dismissed"
    db.commit()
    return True


# --- IndianAPI budget usage -----------------------------------------------


def api_usage_summary(db: Session, *, month: str | None = None) -> dict:
    """`month` as 'YYYY-MM', matching ops.api_usage_log's own column --
    defaults to the current month."""
    resolved_month = month or datetime.now(UTC).strftime("%Y-%m")
    stmt = select(ApiUsageLog).where(ApiUsageLog.month == resolved_month)
    rows = list(db.execute(stmt).scalars())
    total = sum(r.request_count for r in rows)
    # Sorted before building the dict list, not after: a dict literal
    # with str/int-mixed values gets typed dict[str, object] by mypy,
    # which can't be sorted on with unary `-` -- sorting the model rows
    # directly (request_count is a plain Mapped[int], never None) avoids
    # that entirely rather than working around it with a cast.
    rows_sorted = sorted(rows, key=lambda r: -r.request_count)
    by_endpoint = [{"endpoint": r.endpoint, "request_count": r.request_count} for r in rows_sorted]
    budget = settings.indianapi_monthly_budget
    return {
        "month": resolved_month,
        "total_requests": total,
        "monthly_budget": budget,
        "budget_used_pct": round(total / budget * 100, 2) if budget else None,
        "soft_limit_pct": round(settings.indianapi_budget_soft_limit_pct * 100, 2),
        "by_endpoint": by_endpoint,
    }


# --- account management ----------------------------------------------------


def _account_public(account: Account) -> dict:
    from app.services.subscription import effective_tier, is_trial_active

    return {
        "id": str(account.id),
        "email": account.email,
        "created_at": account.created_at,
        "is_active": account.is_active,
        "is_admin": account.is_admin,
        "email_verified": account.email_verified,
        "consent_given_at": account.consent_given_at,
        "subscription_tier": account.subscription_tier,
        "effective_tier": effective_tier(account),
        "is_trial": is_trial_active(account),
        "trial_used_at": account.trial_used_at.isoformat() if account.trial_used_at else None,
        "subscription_expires_at": (
            account.subscription_expires_at.isoformat() if account.subscription_expires_at else None
        ),
    }


def list_accounts(db: Session, *, search: str | None = None, offset: int = 0) -> list[dict]:
    stmt = (
        select(Account).order_by(Account.created_at.desc()).limit(ACCOUNTS_PAGE_SIZE).offset(offset)
    )
    if search:
        stmt = stmt.where(Account.email.ilike(f"%{search}%"))
    rows = list(db.execute(stmt).scalars())
    return [_account_public(a) for a in rows]


def set_account_active(
    db: Session, *, admin: Account, target_id: uuid_module.UUID, active: bool
) -> Account | None:
    if target_id == admin.id:
        raise SelfTargetError("Cannot change your own account's active status here")
    account = db.get(Account, target_id)
    if account is None:
        return None
    account.is_active = active
    db.commit()
    db.refresh(account)
    return account


def admin_export_account(
    db: Session, *, admin: Account, target_id: uuid_module.UUID
) -> tuple[Account, str] | None:
    """Admin-triggered equivalent of POST /account/export -- for a
    support scenario where a user asks for their data through a channel
    other than the self-service button. Reuses export.build_export_json
    unchanged rather than re-deriving the export shape."""
    if target_id == admin.id:
        raise SelfTargetError("Use your own account's self-service export for this")
    account = db.get(Account, target_id)
    if account is None:
        return None

    now = datetime.now(UTC)
    export_json = export.build_export_json(db, account)
    db.add(
        DataExportRequest(
            user_id=account.id,
            requested_at=now,
            status="complete",
            completed_at=now,
            export_file_ref=export_json,
        )
    )
    db.commit()
    return account, export_json


def admin_delete_account(
    db: Session, *, admin: Account, target_id: uuid_module.UUID
) -> Account | None:
    """Admin-triggered equivalent of POST /account/deletion -- same
    reasoning and the same underlying
    deletion.anonymize_and_delete_user_data as the export function
    above."""
    if target_id == admin.id:
        raise SelfTargetError("Use your own account's self-service deletion for this")
    account = db.get(Account, target_id)
    if account is None:
        return None

    now = datetime.now(UTC)
    deletion_request = AccountDeletionRequest(
        user_id=account.id, requested_at=now, status="pending"
    )
    db.add(deletion_request)
    db.commit()

    deletion.anonymize_and_delete_user_data(db, account)

    deletion_request.status = "complete"
    deletion_request.completed_at = datetime.now(UTC)
    db.commit()
    return account
