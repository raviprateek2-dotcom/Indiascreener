"""add operating_profit/opm_pct to annual and quarterly

Revision ID: a1e5c7d92f04
Revises: d4f7a9c21b3e
Create Date: 2026-08-03

Prompt 5's quarterly financial trend chart needs Operating Profit/OPM%,
not just revenue/net_profit/eps. OperatingIncome was already being
fetched from /stock's stockFinancialMap for the ROCE calculation (see
parsers.py::parse_stock_financials) but discarded after that calc ran —
no new API call needed, just persisting more of an already-fetched,
already-confirmed-real field.
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "a1e5c7d92f04"
down_revision: str | None = "d4f7a9c21b3e"
branch_labels: Sequence[str] | None = None
depends_on: Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "annual",
        sa.Column("operating_profit", sa.Numeric(20, 2), nullable=True),
        schema="fundamentals",
    )
    op.add_column(
        "annual",
        sa.Column("opm_pct", sa.Numeric(9, 4), nullable=True),
        schema="fundamentals",
    )
    op.add_column(
        "quarterly",
        sa.Column("operating_profit", sa.Numeric(20, 2), nullable=True),
        schema="fundamentals",
    )
    op.add_column(
        "quarterly",
        sa.Column("opm_pct", sa.Numeric(9, 4), nullable=True),
        schema="fundamentals",
    )


def downgrade() -> None:
    op.drop_column("quarterly", "opm_pct", schema="fundamentals")
    op.drop_column("quarterly", "operating_profit", schema="fundamentals")
    op.drop_column("annual", "opm_pct", schema="fundamentals")
    op.drop_column("annual", "operating_profit", schema="fundamentals")
