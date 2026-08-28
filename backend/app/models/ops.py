"""
ops: ingestion job tracking, data-quality flags, API usage, and the audit
log. `audit_log` is written to by the auth system (login attempts,
password changes) — see app/services/audit.py. Alerting on suspicious
patterns (many failed attempts / one account or IP) is implemented as a
queryable threshold flag against this table for now; real notification
delivery (email/Slack) is Prompt 9/11 scope, not built here.
"""

from __future__ import annotations

import datetime as dt
import uuid as uuid_module

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class JobRun(Base):
    __tablename__ = "job_runs"
    __table_args__ = {"schema": "ops"}

    id: Mapped[int] = mapped_column(primary_key=True)
    job_type: Mapped[str] = mapped_column(String(64), nullable=False)
    started_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    completed_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    tickers_succeeded: Mapped[int] = mapped_column(default=0)
    tickers_failed: Mapped[int] = mapped_column(default=0)
    notes: Mapped[str | None] = mapped_column(Text)


class DataQualityFlag(Base):
    __tablename__ = "data_quality_flags"
    __table_args__ = {"schema": "ops"}

    id: Mapped[int] = mapped_column(primary_key=True)
    symbol: Mapped[str] = mapped_column(ForeignKey("core.companies.symbol"), nullable=False)
    date: Mapped[dt.date] = mapped_column(nullable=False)
    field: Mapped[str] = mapped_column(String(64), nullable=False)
    issue: Mapped[str] = mapped_column(String(255), nullable=False)
    raw_value: Mapped[str | None] = mapped_column(Text)
    reviewed: Mapped[bool] = mapped_column(Boolean, default=False)


class IngestFailure(Base):
    """Per-symbol ingestion failure ledger with bounded retry + dead-letter.

    One row per (symbol, job_type, stage). A per-symbol failure records/updates
    a row here with exponential-backoff `next_retry_at`; the retry_failed_ingests
    cron re-runs the matching ingest for due `pending` rows, marking `resolved`
    on success or `dead` once `attempts` hits the cap. Distinct from
    DataQualityFlag (which records data *value/coverage* anomalies) -- this
    tracks *transient operational* failures so nothing is silently dropped.
    """

    __tablename__ = "ingest_failures"
    __table_args__ = (
        UniqueConstraint("symbol", "job_type", "stage", name="uq_ingest_failure_key"),
        Index("ix_ingest_failures_due", "status", "next_retry_at"),
        {"schema": "ops"},
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    symbol: Mapped[str] = mapped_column(ForeignKey("core.companies.symbol"), nullable=False)
    job_type: Mapped[str] = mapped_column(String(64), nullable=False)
    # sub-operation within the job (e.g. "price", "target_price", "eps_annual");
    # "" when the job has a single stage.
    stage: Mapped[str] = mapped_column(String(48), nullable=False, default="")
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="pending")
    attempts: Mapped[int] = mapped_column(default=0)
    first_failed_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    last_failed_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    next_retry_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True))
    resolved_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True))
    last_error: Mapped[str | None] = mapped_column(Text)


class ApiUsageLog(Base):
    __tablename__ = "api_usage_log"
    __table_args__ = {"schema": "ops"}

    id: Mapped[int] = mapped_column(primary_key=True)
    provider: Mapped[str] = mapped_column(String(32), nullable=False)
    month: Mapped[str] = mapped_column(String(7), nullable=False)  # "YYYY-MM"
    endpoint: Mapped[str] = mapped_column(String(128), nullable=False)
    request_count: Mapped[int] = mapped_column(default=0)


class AuditLog(Base):
    __tablename__ = "audit_log"
    # The brute-force check (audit.py::recent_failed_login_count) runs on
    # every login attempt and filters by event_type + occurred_at (+ IP);
    # without this it seq-scans a table that grows on every attempt.
    __table_args__ = (
        Index("ix_audit_log_event_occurred", "event_type", "occurred_at"),
        Index("ix_audit_log_ip_occurred", "ip_address", "occurred_at"),
        {"schema": "ops"},
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    event_type: Mapped[str] = mapped_column(String(64), nullable=False)
    user_id: Mapped[uuid_module.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.accounts.id")
    )
    ip_address: Mapped[str | None] = mapped_column(String(64))
    occurred_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    details_json: Mapped[dict | None] = mapped_column(JSONB)


class BacktestResult(Base):
    """Cache for computed backtests (BUILD_PLAN_V2 Prompt 22). A backtest is a
    pure function of (screen query, params) over the fixed historical data, so
    results are cached by a hash of both and recomputed only when the inputs or
    the underlying data window change. `owner_id` is NULL for shared preset
    backtests (the free-tier samples)."""

    __tablename__ = "backtest_results"
    __table_args__ = {"schema": "ops"}

    id: Mapped[int] = mapped_column(primary_key=True)
    cache_key: Mapped[str] = mapped_column(String(80), nullable=False, unique=True)
    owner_id: Mapped[uuid_module.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.accounts.id")
    )
    label: Mapped[str | None] = mapped_column(String(128))
    query_json: Mapped[dict] = mapped_column(JSONB, nullable=False)
    params_json: Mapped[dict] = mapped_column(JSONB, nullable=False)
    result_json: Mapped[dict] = mapped_column(JSONB, nullable=False)
    computed_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), nullable=False)
