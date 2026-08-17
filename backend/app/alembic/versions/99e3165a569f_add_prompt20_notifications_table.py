"""add prompt20 notifications table

Revision ID: 99e3165a569f
Revises: ee7f994275c5
Create Date: 2026-08-10

BUILD_PLAN_V2 Prompt 20 -- the in-app notification centre. Unconditional
for every user (no per-user opt-in column, unlike alerts.notify_email/
notify_push) -- see app/services/alerts.py's module docstring.
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "99e3165a569f"
down_revision: str | None = "ee7f994275c5"
branch_labels: Sequence[str] | None = None
depends_on: Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "notifications",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("link", sa.String(length=255), nullable=True),
        sa.Column("kind", sa.String(length=16), nullable=False),
        sa.Column("related_alert_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("read_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.accounts.id"]),
        sa.ForeignKeyConstraint(["related_alert_id"], ["users.alerts.id"]),
        sa.PrimaryKeyConstraint("id"),
        schema="users",
    )
    # The bell badge's own query: unread rows for one user, newest
    # first. A composite index rather than two separate ones -- every
    # real query filters on both.
    op.create_index(
        "ix_notifications_user_id_read_at",
        "notifications",
        ["user_id", "read_at"],
        schema="users",
    )


def downgrade() -> None:
    op.drop_index("ix_notifications_user_id_read_at", table_name="notifications", schema="users")
    op.drop_table("notifications", schema="users")
