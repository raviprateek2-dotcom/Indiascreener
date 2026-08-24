"""add content table indexes for news_articles and announcements

Revision ID: c89a1b2c3d4e
Revises: b4d2e8f17a93
Create Date: 2026-08-24 10:00:00.000000
"""

from alembic import op

revision: str = "c89a1b2c3d4e"
down_revision: str | None = "b4d2e8f17a93"
branch_labels: str | None = None
depends_on: str | None = None


def upgrade() -> None:
    op.create_index(
        "ix_news_articles_symbol_published",
        "news_articles",
        ["symbol", "published_at"],
        schema="content",
    )
    op.create_index(
        "ix_announcements_symbol_date",
        "announcements",
        ["symbol", "date"],
        schema="content",
    )


def downgrade() -> None:
    op.drop_index(
        "ix_announcements_symbol_date",
        table_name="announcements",
        schema="content",
    )
    op.drop_index(
        "ix_news_articles_symbol_published",
        table_name="news_articles",
        schema="content",
    )
