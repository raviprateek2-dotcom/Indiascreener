"""add last_state_key to users.alerts

Revision ID: e2b6c04f8a17
Revises: c3d9e15a7b84
Create Date: 2026-08-04

Prompt 7's alert evaluation job needs to fire on the *transition* into a
condition being met, not on every run. Conditions like "close < 1000" or
"rsi_14 > 70" stay true for days once met, so without stored state the
job cannot tell "this just became true" from "this has been true all
week" -- and would notify daily for an unchanged fact.

A single nullable text column rather than a boolean, because the two
condition types need different keys: a metric condition is met or not
("true"/"false"), while a corporate-action condition is keyed on the
action date, so two overlapping dividend windows still read as distinct
events instead of one continuously-true state that never re-fires.

NULL means never evaluated, or evaluated and found unevaluable (missing
data). Existing rows are backfilled to NULL deliberately: on the first
run after this migration, every already-true alert fires once. That is
the correct behaviour for an alert the user set and has not yet been
notified about, and the alternative -- guessing a state -- would silently
suppress a real first notification.
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "e2b6c04f8a17"
down_revision: str | None = "c3d9e15a7b84"
branch_labels: Sequence[str] | None = None
depends_on: Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "alerts",
        sa.Column("last_state_key", sa.String(64), nullable=True),
        schema="users",
    )


def downgrade() -> None:
    op.drop_column("alerts", "last_state_key", schema="users")
