"""Change price_history.volume from INTEGER to BIGINT.

Penny stocks like IDEA (Vodafone Idea) regularly exceed the 2.1B
INTEGER ceiling on high-volume days.

Revision ID: f7b2e3a19d85
Revises: a2f8b7c43d1e
Create Date: 2026-08-15
"""

from alembic import op

revision = "f7b2e3a19d85"
down_revision = "a2f8b7c43d1e"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE market_data.price_history ALTER COLUMN volume TYPE BIGINT")


def downgrade() -> None:
    op.execute(
        "UPDATE market_data.price_history SET volume = 2147483647 " "WHERE volume > 2147483647"
    )
    op.execute("ALTER TABLE market_data.price_history ALTER COLUMN volume TYPE INTEGER")
