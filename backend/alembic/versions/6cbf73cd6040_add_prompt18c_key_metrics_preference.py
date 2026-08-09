"""add Prompt 18c key metrics preference

Revision ID: 6cbf73cd6040
Revises: 346dc8d5bda7
Create Date: 2026-08-09

users.accounts gets `key_metrics`: a nullable JSONB array of metric
keys (validated server-side against app.services.screener.metrics.METRICS
before ever being written -- see app/services/key_metrics.py). NULL means
"use the platform default" (company_detail.DEFAULT_KEY_METRICS), not an
empty selection -- a user who has never opened the picker gets the same
8-10 ratios everyone else does, not a blank header.

No tier gating in this migration: BUILD_PLAN_V2 describes this as the
Free/Pro boundary, but Prompt 21 (which would add a tier concept to
Account) hasn't landed yet. Every authenticated user can customise for
now -- see app/services/key_metrics.py's module docstring.
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "6cbf73cd6040"
down_revision: str | None = "346dc8d5bda7"
branch_labels: Sequence[str] | None = None
depends_on: Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "accounts",
        sa.Column("key_metrics", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        schema="users",
    )


def downgrade() -> None:
    op.drop_column("accounts", "key_metrics", schema="users")
