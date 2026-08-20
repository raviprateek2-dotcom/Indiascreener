"""add analyst_consensus, risk_meter, target_price, stock_forecasts tables

Revision ID: a3f9c1d82e7b
Revises: f7b2e3a19d85
Create Date: 2026-08-20

Phase 2C of the Analyst & Forecast Data Integration (see implementation_plan.md).
Adds four new tables to the market_data schema:
  - analyst_consensus: daily snapshot of analyst rating distribution (from /stock)
  - risk_meter: daily risk category + std_dev snapshot (from /stock)
  - target_price: daily analyst price target from /stock_target_price
  - stock_forecasts: analyst estimates/actuals per measure from /stock_forecasts

stock_id for /stock_target_price and /stock_forecasts calls is the BSE exchange
code (Company.exchange_bse), confirmed by probing on 2026-08-20.
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "a3f9c1d82e7b"
down_revision: str | Sequence[str] | None = "f7b2e3a19d85"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # --- analyst_consensus ---
    op.create_table(
        "analyst_consensus",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("symbol", sa.String(), sa.ForeignKey("core.companies.symbol"), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("strong_buy", sa.Integer(), nullable=True),
        sa.Column("buy", sa.Integer(), nullable=True),
        sa.Column("hold", sa.Integer(), nullable=True),
        sa.Column("sell", sa.Integer(), nullable=True),
        sa.Column("strong_sell", sa.Integer(), nullable=True),
        sa.Column("total_analysts", sa.Integer(), nullable=True),
        sa.Column("mean_rating", sa.Numeric(6, 4), nullable=True),
        sa.Column("consensus_rating_value", sa.Integer(), nullable=True),
        sa.Column("consensus_label", sa.String(32), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        schema="market_data",
    )
    op.create_index(
        "ix_analyst_consensus_symbol_date",
        "analyst_consensus",
        ["symbol", "date"],
        unique=True,
        schema="market_data",
    )

    # --- risk_meter ---
    op.create_table(
        "risk_meter",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("symbol", sa.String(), sa.ForeignKey("core.companies.symbol"), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("category_name", sa.String(64), nullable=True),
        sa.Column("std_dev", sa.Numeric(10, 4), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        schema="market_data",
    )
    op.create_index(
        "ix_risk_meter_symbol_date",
        "risk_meter",
        ["symbol", "date"],
        unique=True,
        schema="market_data",
    )

    # --- target_price ---
    op.create_table(
        "target_price",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("symbol", sa.String(), sa.ForeignKey("core.companies.symbol"), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("target_mean", sa.Numeric(12, 2), nullable=True),
        sa.Column("target_high", sa.Numeric(12, 2), nullable=True),
        sa.Column("target_low", sa.Numeric(12, 2), nullable=True),
        sa.Column("target_median", sa.Numeric(12, 2), nullable=True),
        sa.Column("target_num_estimates", sa.Integer(), nullable=True),
        sa.Column("target_std_dev", sa.Numeric(10, 2), nullable=True),
        sa.Column("rec_mean", sa.Numeric(6, 4), nullable=True),
        sa.Column("rec_num", sa.Integer(), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        schema="market_data",
    )
    op.create_index(
        "ix_target_price_symbol_date",
        "target_price",
        ["symbol", "date"],
        unique=True,
        schema="market_data",
    )

    # --- stock_forecasts ---
    op.create_table(
        "stock_forecasts",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("symbol", sa.String(), sa.ForeignKey("core.companies.symbol"), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("measure_code", sa.String(16), nullable=False),
        sa.Column("measure_name", sa.String(64), nullable=True),
        sa.Column("period_type", sa.String(16), nullable=False),
        sa.Column("data_type", sa.String(16), nullable=False),
        sa.Column("fiscal_year", sa.Integer(), nullable=True),
        sa.Column("period_label", sa.String(16), nullable=True),
        sa.Column("mean_value", sa.Numeric(20, 4), nullable=True),
        sa.Column("high_value", sa.Numeric(20, 4), nullable=True),
        sa.Column("low_value", sa.Numeric(20, 4), nullable=True),
        sa.Column("num_estimates", sa.Integer(), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        schema="market_data",
    )
    op.create_index(
        "ix_stock_forecasts_symbol_date_measure",
        "stock_forecasts",
        [
            "symbol",
            "date",
            "measure_code",
            "period_type",
            "data_type",
            "fiscal_year",
            "period_label",
        ],
        unique=True,
        schema="market_data",
    )


def downgrade() -> None:
    op.drop_index(
        "ix_stock_forecasts_symbol_date_measure", table_name="stock_forecasts", schema="market_data"
    )
    op.drop_table("stock_forecasts", schema="market_data")
    op.drop_index("ix_target_price_symbol_date", table_name="target_price", schema="market_data")
    op.drop_table("target_price", schema="market_data")
    op.drop_index("ix_risk_meter_symbol_date", table_name="risk_meter", schema="market_data")
    op.drop_table("risk_meter", schema="market_data")
    op.drop_index(
        "ix_analyst_consensus_symbol_date", table_name="analyst_consensus", schema="market_data"
    )
    op.drop_table("analyst_consensus", schema="market_data")
