"""add OAuth social-login columns to users.accounts

Google / Apple sign-in (Batch 2). OAuth-only accounts have no password, so
password_hash becomes nullable; oauth_provider + oauth_subject store the
provider identity (the OIDC `sub`), unique together so one provider identity
maps to exactly one account.

Revision ID: f1a2b3c4d5e6
Revises: e7c4a9d1f5b2
Create Date: 2026-08-29 00:00:00.000000
"""

import sqlalchemy as sa
from alembic import op

revision: str = "f1a2b3c4d5e6"
down_revision: str | None = "e7c4a9d1f5b2"
branch_labels: str | None = None
depends_on: str | None = None


def upgrade() -> None:
    op.alter_column(
        "accounts",
        "password_hash",
        existing_type=sa.String(length=255),
        nullable=True,
        schema="users",
    )
    op.add_column(
        "accounts",
        sa.Column("oauth_provider", sa.String(length=16), nullable=True),
        schema="users",
    )
    op.add_column(
        "accounts",
        sa.Column("oauth_subject", sa.String(length=255), nullable=True),
        schema="users",
    )
    op.create_unique_constraint(
        "uq_account_oauth_identity",
        "accounts",
        ["oauth_provider", "oauth_subject"],
        schema="users",
    )


def downgrade() -> None:
    op.drop_constraint("uq_account_oauth_identity", "accounts", schema="users", type_="unique")
    op.drop_column("accounts", "oauth_subject", schema="users")
    op.drop_column("accounts", "oauth_provider", schema="users")
    # Note: reverting password_hash to NOT NULL would fail if any OAuth-only
    # accounts exist; left nullable on downgrade deliberately.
