"""add market_cap to valuation_history

Revision ID: d4f7a9c21b3e
Revises: c868ff983dd7
Create Date: 2026-08-03

Prompt 4 needs a market-cap filter for the fundamental screener.
market_cap has a real, confirmed source (/stock's
keyMetrics.priceandVolume.marketCap — see
docs/PROMPT3_DATA_DICTIONARY.md) that just wasn't parsed into any table
yet.
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "d4f7a9c21b3e"
down_revision: str | None = "c868ff983dd7"
branch_labels: Sequence[str] | None = None
depends_on: Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "valuation_history",
        sa.Column("market_cap", sa.Numeric(20, 2), nullable=True),
        schema="market_data",
    )


def downgrade() -> None:
    op.drop_column("valuation_history", "market_cap", schema="market_data")
