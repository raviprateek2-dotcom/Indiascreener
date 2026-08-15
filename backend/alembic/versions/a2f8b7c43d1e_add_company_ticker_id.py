"""Add ticker_id to core.companies for logo caching.

Revision ID: a2f8b7c43d1e
Revises: d8a4c17e9f6b
Create Date: 2026-08-14
"""

from alembic import op
import sqlalchemy as sa

revision = "a2f8b7c43d1e"
down_revision = "d8a4c17e9f6b"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "companies",
        sa.Column("ticker_id", sa.String(length=16), nullable=True),
        schema="core",
    )


def downgrade() -> None:
    op.drop_column("companies", "ticker_id", schema="core")
