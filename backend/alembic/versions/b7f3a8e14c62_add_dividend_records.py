"""add dividend_records table

Revision ID: b7f3a8e14c62
Revises: a1e5c7d92f04
Create Date: 2026-08-03

Prompt 5 needs a numeric per-share dividend yield. Real verification
(scripts/verify_dividend_data.py, against BAJFINANCE and ITC) showed the
already-ingested CorporateAction rows (from /corporate_actions) store a
percent-of-face-value string that can be split across multiple same-date
rows -- a real double-counting risk -- and would also need face value
(not ingested anywhere) to convert to rupees. /stock's embedded
stockCorporateActionData.dividend[] field gives a direct rupee-per-share
`value` instead, already fetched daily, just never persisted. See
market_data.DividendRecord's docstring for the full reasoning.
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "b7f3a8e14c62"
down_revision: str | None = "a1e5c7d92f04"
branch_labels: Sequence[str] | None = None
depends_on: Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "dividend_records",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "symbol",
            sa.String(32),
            sa.ForeignKey("core.companies.symbol"),
            nullable=False,
        ),
        sa.Column("ex_date", sa.Date(), nullable=False),
        sa.Column("amount_per_share", sa.Numeric(12, 4), nullable=False),
        sa.Column("dividend_type", sa.String(32), nullable=True),
        schema="market_data",
    )
    op.create_index(
        "ix_dividend_records_symbol_ex_date",
        "dividend_records",
        ["symbol", "ex_date"],
        schema="market_data",
    )


def downgrade() -> None:
    op.drop_index(
        "ix_dividend_records_symbol_ex_date", table_name="dividend_records", schema="market_data"
    )
    op.drop_table("dividend_records", schema="market_data")
