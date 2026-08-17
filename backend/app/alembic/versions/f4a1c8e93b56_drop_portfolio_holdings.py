"""drop portfolio.holdings, index portfolio.transactions

Revision ID: f4a1c8e93b56
Revises: 9326d4468538
Create Date: 2026-08-07

Prompt 10 (Portfolio Tracking): `portfolio.holdings` (one row per lot,
entered directly) and `portfolio.transactions` (a full buy/sell ledger)
were both scaffolded in Prompt 2, before the feature's actual
requirements were worked out. BUILD_PLAN's FIFO cost basis, XIRR, and
realized capital-gains report all need the full transaction history, not
a single static lot -- so `Transaction` is the one source of truth,
current holdings are computed from it, and the unused `Holding` table is
dropped rather than left to drift out of sync with the real ledger (same
reasoning as retiring `market_data.index_history`).

`app/services/deletion.py` and `app/services/export.py` (DPDP scaffolding)
referenced `Holding` for account deletion/export -- both updated in the
same commit as this migration to stop, since the table underneath them
is gone.
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "f4a1c8e93b56"
down_revision: str | None = "9326d4468538"
branch_labels: Sequence[str] | None = None
depends_on: Sequence[str] | None = None


def upgrade() -> None:
    op.drop_table("holdings", schema="portfolio")
    op.create_index(
        "ix_transactions_user_symbol_date",
        "transactions",
        ["user_id", "symbol", "transaction_date"],
        schema="portfolio",
    )


def downgrade() -> None:
    op.drop_index("ix_transactions_user_symbol_date", table_name="transactions", schema="portfolio")
    op.create_table(
        "holdings",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
        ),
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.accounts.id"),
            nullable=False,
        ),
        sa.Column("symbol", sa.String(32), sa.ForeignKey("core.companies.symbol"), nullable=False),
        sa.Column("quantity", sa.Numeric(18, 4), nullable=False),
        sa.Column("buy_price", sa.Numeric(18, 4), nullable=False),
        sa.Column("buy_date", sa.Date(), nullable=False),
        sa.Column("transaction_type", sa.String(8), nullable=False),
        schema="portfolio",
    )
