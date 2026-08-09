"""add fields needed for Prompt 17 Slice A academic composites

Revision ID: 76cdab6223dc
Revises: c3e7522cad2f
Create Date: 2026-08-09

Piotroski F-Score, Altman Z-Score, and Graham Number (all acceptable
under CLAUDE.md Rule 8 -- published, externally defined, transparent
inputs, not IndiScreener's opinion) need three more real fields, all
confirmed present in the same captured /stock stockFinancialMap.BAL
response used for migration 905a6386eb00, just not extracted yet:
  BAL.TotalCommonSharesOutstanding -> shares_outstanding (Piotroski's
    "no new shares issued" criterion, computed exactly rather than
    approximated from net_profit/eps)
  BAL.RetainedEarnings(AccumulatedDeficit) -> retained_earnings (Altman
    Z-Score component B)
  BAL.TotalLiabilities -> total_liabilities (Altman Z-Score component D)
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "76cdab6223dc"
down_revision: str | None = "c3e7522cad2f"
branch_labels: Sequence[str] | None = None
depends_on: Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "annual",
        sa.Column("shares_outstanding", sa.Numeric(20, 2), nullable=True),
        schema="fundamentals",
    )
    op.add_column(
        "annual",
        sa.Column("retained_earnings", sa.Numeric(20, 2), nullable=True),
        schema="fundamentals",
    )
    op.add_column(
        "annual",
        sa.Column("total_liabilities", sa.Numeric(20, 2), nullable=True),
        schema="fundamentals",
    )


def downgrade() -> None:
    op.drop_column("annual", "total_liabilities", schema="fundamentals")
    op.drop_column("annual", "retained_earnings", schema="fundamentals")
    op.drop_column("annual", "shares_outstanding", schema="fundamentals")
