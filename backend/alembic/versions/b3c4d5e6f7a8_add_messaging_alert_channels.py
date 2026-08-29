"""add messaging alert channels (telegram + whatsapp)

Prompt 20 remainder: per-alert notify_telegram/notify_whatsapp toggles and
per-account linked destinations (telegram_chat_id, whatsapp_phone).

Revision ID: b3c4d5e6f7a8
Revises: a2b3c4d5e6f7
Create Date: 2026-08-29
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "b3c4d5e6f7a8"
down_revision = "a2b3c4d5e6f7"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "alerts",
        sa.Column("notify_telegram", sa.Boolean(), nullable=False, server_default=sa.false()),
        schema="users",
    )
    op.add_column(
        "alerts",
        sa.Column("notify_whatsapp", sa.Boolean(), nullable=False, server_default=sa.false()),
        schema="users",
    )
    op.add_column(
        "accounts",
        sa.Column("telegram_chat_id", sa.String(length=32), nullable=True),
        schema="users",
    )
    op.add_column(
        "accounts",
        sa.Column("whatsapp_phone", sa.String(length=20), nullable=True),
        schema="users",
    )


def downgrade() -> None:
    op.drop_column("accounts", "whatsapp_phone", schema="users")
    op.drop_column("accounts", "telegram_chat_id", schema="users")
    op.drop_column("alerts", "notify_whatsapp", schema="users")
    op.drop_column("alerts", "notify_telegram", schema="users")
