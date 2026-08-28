"""add ops.ingest_failures ledger

Per-symbol ingestion failure ledger with bounded retry + dead-letter
(ultra-stability Step 6 completion). One row per (symbol, job_type, stage):
records a per-symbol failure with an exponential-backoff next_retry_at; the
retry_failed_ingests cron re-runs due 'pending' rows, marking 'resolved' on
success or 'dead' once attempts hits the cap. New/empty table, so a plain
create_table (no CONCURRENTLY needed).

Revision ID: e7c4a9d1f5b2
Revises: d5e1a7f3b920
Create Date: 2026-08-28 00:00:00.000000
"""

import sqlalchemy as sa
from alembic import op

revision: str = "e7c4a9d1f5b2"
down_revision: str | None = "d5e1a7f3b920"
branch_labels: str | None = None
depends_on: str | None = None


def upgrade() -> None:
    op.create_table(
        "ingest_failures",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("symbol", sa.String(), nullable=False),
        sa.Column("job_type", sa.String(length=64), nullable=False),
        sa.Column("stage", sa.String(length=48), nullable=False, server_default=""),
        sa.Column("status", sa.String(length=16), nullable=False, server_default="pending"),
        sa.Column("attempts", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("first_failed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_failed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("next_retry_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_error", sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(["symbol"], ["core.companies.symbol"]),
        sa.UniqueConstraint("symbol", "job_type", "stage", name="uq_ingest_failure_key"),
        schema="ops",
    )
    op.create_index(
        "ix_ingest_failures_due",
        "ingest_failures",
        ["status", "next_retry_at"],
        schema="ops",
    )


def downgrade() -> None:
    op.drop_index("ix_ingest_failures_due", table_name="ingest_failures", schema="ops")
    op.drop_table("ingest_failures", schema="ops")
