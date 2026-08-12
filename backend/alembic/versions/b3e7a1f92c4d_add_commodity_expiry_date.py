"""add expiry_date to market_pulse.commodities

Revision ID: b3e7a1f92c4d
Revises: 9f2c6b418d3a
Create Date: 2026-08-12

Real /commodities items carry an "expiry" field (e.g. "30 Sep 2026")
that lets multiple rows sharing one commodity_symbol -- different
futures contracts, all written with the same ingestion-run timestamp --
be told apart. Without this, build_commodities() can only keep one
arbitrarily-picked row per symbol; with it, all real contracts can be
shown. Nullable: not every item carries a parseable expiry.
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "b3e7a1f92c4d"
down_revision: str | None = "9f2c6b418d3a"
branch_labels: Sequence[str] | None = None
depends_on: Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "commodities",
        sa.Column("expiry_date", sa.Date(), nullable=True),
        schema="market_pulse",
    )


def downgrade() -> None:
    op.drop_column("commodities", "expiry_date", schema="market_pulse")
