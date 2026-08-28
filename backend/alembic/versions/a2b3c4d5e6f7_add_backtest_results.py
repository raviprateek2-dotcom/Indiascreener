"""add ops.backtest_results cache

Historical backtesting engine (BUILD_PLAN_V2 Prompt 22). A backtest is a pure
function of (screen query, params) over fixed historical data, so results are
cached by a hash of both. owner_id NULL = a shared preset (free-tier sample).

Revision ID: a2b3c4d5e6f7
Revises: f1a2b3c4d5e6
Create Date: 2026-08-29 00:00:00.000000
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "a2b3c4d5e6f7"
down_revision: str | None = "f1a2b3c4d5e6"
branch_labels: str | None = None
depends_on: str | None = None


def upgrade() -> None:
    op.create_table(
        "backtest_results",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("cache_key", sa.String(length=80), nullable=False, unique=True),
        sa.Column("owner_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("label", sa.String(length=128), nullable=True),
        sa.Column("query_json", postgresql.JSONB(), nullable=False),
        sa.Column("params_json", postgresql.JSONB(), nullable=False),
        sa.Column("result_json", postgresql.JSONB(), nullable=False),
        sa.Column("computed_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["owner_id"], ["users.accounts.id"]),
        schema="ops",
    )


def downgrade() -> None:
    op.drop_table("backtest_results", schema="ops")
