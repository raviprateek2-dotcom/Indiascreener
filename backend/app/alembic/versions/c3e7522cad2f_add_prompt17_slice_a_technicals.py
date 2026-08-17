"""add Prompt 17 Slice A technical indicators to technical_indicators

Revision ID: c3e7522cad2f
Revises: 905a6386eb00
Create Date: 2026-08-09

EMA-20/50/200, Bollinger %B, OBV, 20-day annualized volatility, and
20-day volume ratio -- all computed from close/volume series already
being ingested, no new API call. See
app/services/indianapi/technicals.py's module docstring for each
formula. ATR and ADX are deliberately NOT added: both need real daily
high/low, and a real spot-check found only 2 rows in the entire
price_history table currently have it (the Bhavcopy OHLC mechanism
itself was verified working correctly at full scale in this same
session -- see PROJECT_STATUS.md -- just not enough accumulated real
history yet).
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "c3e7522cad2f"
down_revision: str | None = "905a6386eb00"
branch_labels: Sequence[str] | None = None
depends_on: Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "technical_indicators",
        sa.Column("ema_20", sa.Numeric(18, 4), nullable=True),
        schema="market_data",
    )
    op.add_column(
        "technical_indicators",
        sa.Column("ema_50", sa.Numeric(18, 4), nullable=True),
        schema="market_data",
    )
    op.add_column(
        "technical_indicators",
        sa.Column("ema_200", sa.Numeric(18, 4), nullable=True),
        schema="market_data",
    )
    op.add_column(
        "technical_indicators",
        sa.Column("bollinger_pct_b", sa.Numeric(9, 4), nullable=True),
        schema="market_data",
    )
    op.add_column(
        "technical_indicators",
        sa.Column("obv", sa.Numeric(20, 0), nullable=True),
        schema="market_data",
    )
    op.add_column(
        "technical_indicators",
        sa.Column("volatility_20d", sa.Numeric(9, 4), nullable=True),
        schema="market_data",
    )
    op.add_column(
        "technical_indicators",
        sa.Column("volume_ratio", sa.Numeric(9, 4), nullable=True),
        schema="market_data",
    )


def downgrade() -> None:
    for col in (
        "volume_ratio",
        "volatility_20d",
        "obv",
        "bollinger_pct_b",
        "ema_200",
        "ema_50",
        "ema_20",
    ):
        op.drop_column("technical_indicators", col, schema="market_data")
