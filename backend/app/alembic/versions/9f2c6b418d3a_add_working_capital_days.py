"""add working_capital_days to fundamentals.annual

Revision ID: 9f2c6b418d3a
Revises: 44b51fa74f52
Create Date: 2026-08-12

Real /historical_stats (stats=ratios) response for RELIANCE, checked
live, carries "Working Capital Days" alongside "Debtor Days"/
"Inventory Days"/"Days Payable"/"Cash Conversion Cycle" -- the other
four already have columns (receivable_days/inventory_days/
payable_days/cash_conversion_cycle), computed from our own raw
INC/BAL/CAS data at ingestion time. This is the one genuinely new
metric. Nullable throughout, matching every other derived-ratio column
in this table -- several are legitimately absent for some sectors, not
a data-quality gap.
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "9f2c6b418d3a"
down_revision: str | None = "44b51fa74f52"
branch_labels: Sequence[str] | None = None
depends_on: Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "annual",
        sa.Column("working_capital_days", sa.Numeric(9, 4), nullable=True),
        schema="fundamentals",
    )


def downgrade() -> None:
    op.drop_column("annual", "working_capital_days", schema="fundamentals")
