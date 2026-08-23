"""add subscription fields and payments schema

Revision ID: b4d2e8f17a93
Revises: a3f9c1d82e7b
Create Date: 2026-08-23

Prompt 21 -- Monetization. Adds subscription columns to users.accounts
(tier, expiry, trial tracking, Razorpay IDs) and creates the payments
schema with razorpay_events (idempotency) and subscription_history
(audit trail).
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "b4d2e8f17a93"
down_revision: str | None = "a3f9c1d82e7b"
branch_labels: Sequence[str] | None = None
depends_on: Sequence[str] | None = None


def upgrade() -> None:
    # --- Subscription columns on users.accounts ---
    op.add_column(
        "accounts",
        sa.Column(
            "subscription_tier",
            sa.String(length=20),
            nullable=False,
            server_default="free",
        ),
        schema="users",
    )
    op.add_column(
        "accounts",
        sa.Column("subscription_expires_at", sa.DateTime(timezone=True), nullable=True),
        schema="users",
    )
    op.add_column(
        "accounts",
        sa.Column("trial_used_at", sa.DateTime(timezone=True), nullable=True),
        schema="users",
    )
    op.add_column(
        "accounts",
        sa.Column("razorpay_customer_id", sa.String(length=64), nullable=True),
        schema="users",
    )
    op.add_column(
        "accounts",
        sa.Column("razorpay_subscription_id", sa.String(length=64), nullable=True),
        schema="users",
    )
    op.create_check_constraint(
        "ck_accounts_subscription_tier",
        "accounts",
        "subscription_tier IN ('free', 'pro', 'trader')",
        schema="users",
    )

    # --- payments schema ---
    op.execute("CREATE SCHEMA IF NOT EXISTS payments")

    # Idempotency table for Razorpay webhook events.
    op.create_table(
        "razorpay_events",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("razorpay_event_id", sa.String(length=128), nullable=False),
        sa.Column("event_type", sa.String(length=64), nullable=False),
        sa.Column("payload", postgresql.JSONB(), nullable=False),
        sa.Column("processed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("razorpay_event_id", name="uq_razorpay_events_event_id"),
        schema="payments",
    )

    # Audit trail for all subscription state changes.
    op.create_table(
        "subscription_history",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("action", sa.String(length=64), nullable=False),
        sa.Column("old_tier", sa.String(length=20), nullable=True),
        sa.Column("new_tier", sa.String(length=20), nullable=True),
        sa.Column("razorpay_subscription_id", sa.String(length=64), nullable=True),
        sa.Column("metadata_json", postgresql.JSONB(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.accounts.id"]),
        sa.PrimaryKeyConstraint("id"),
        schema="payments",
    )
    op.create_index(
        "ix_subscription_history_user_id",
        "subscription_history",
        ["user_id"],
        schema="payments",
    )


def downgrade() -> None:
    op.drop_index(
        "ix_subscription_history_user_id", table_name="subscription_history", schema="payments"
    )
    op.drop_table("subscription_history", schema="payments")
    op.drop_table("razorpay_events", schema="payments")
    op.execute("DROP SCHEMA IF EXISTS payments")
    op.drop_constraint("ck_accounts_subscription_tier", "accounts", schema="users")
    op.drop_column("accounts", "razorpay_subscription_id", schema="users")
    op.drop_column("accounts", "razorpay_customer_id", schema="users")
    op.drop_column("accounts", "trial_used_at", schema="users")
    op.drop_column("accounts", "subscription_expires_at", schema="users")
    op.drop_column("accounts", "subscription_tier", schema="users")
