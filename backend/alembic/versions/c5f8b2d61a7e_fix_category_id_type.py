"""fix funds.mutual_funds.category_id type: integer -> varchar

Revision ID: c5f8b2d61a7e
Revises: b3e7a1f92c4d
Create Date: 2026-08-12

category_id was modeled as an integer, but real /mutual_fund_search
items carry categoryId as a non-numeric string ("MFCAT002", live-tested
this session) -- an integer column could never have held a real value.
Safe to alter directly: this column has been NULL for all rows since
the model was built (nothing has ever written to it), confirmed via
`SELECT COUNT(*) FILTER (WHERE category_id IS NOT NULL)` returning 0
before this migration.
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "c5f8b2d61a7e"
down_revision: str | None = "b3e7a1f92c4d"
branch_labels: Sequence[str] | None = None
depends_on: Sequence[str] | None = None


def upgrade() -> None:
    op.alter_column(
        "mutual_funds",
        "category_id",
        existing_type=sa.Integer(),
        type_=sa.String(length=32),
        schema="funds",
    )


def downgrade() -> None:
    op.alter_column(
        "mutual_funds",
        "category_id",
        existing_type=sa.String(length=32),
        type_=sa.Integer(),
        schema="funds",
    )
