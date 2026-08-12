"""add asset_size and day_change_pct to funds.returns

Revision ID: d8a4c17e9f6b
Revises: c5f8b2d61a7e
Create Date: 2026-08-12

Real /mutual_funds items carry asset_size (AUM) and percentage_change
(today's NAV move) -- parse_mutual_fund_item already parses both, but
neither was ever persisted; _write_mutual_funds silently dropped them.
Placed on Returns (not MutualFund) because both are point-in-time
figures tied to a specific ingestion date, the same shape every other
column on this table already has, not static fund identity.
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "d8a4c17e9f6b"
down_revision: str | None = "c5f8b2d61a7e"
branch_labels: Sequence[str] | None = None
depends_on: Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "returns",
        sa.Column("asset_size", sa.Numeric(18, 2), nullable=True),
        schema="funds",
    )
    op.add_column(
        "returns",
        sa.Column("day_change_pct", sa.Numeric(9, 4), nullable=True),
        schema="funds",
    )


def downgrade() -> None:
    op.drop_column("returns", "day_change_pct", schema="funds")
    op.drop_column("returns", "asset_size", schema="funds")
