"""add Prompt 17 Slice C community screens fields

Revision ID: 346dc8d5bda7
Revises: 76cdab6223dc
Create Date: 2026-08-09

users.screens gets: is_public (default False -- a screen is private
until its owner explicitly publishes it), description, usage_count
(incremented each time the screen is run via its share_slug or cloned
from), and cloned_from_id (self-referencing FK, nullable -- lineage for
"User B cloned User A's screen," and how the clone-immutability
guarantee is checked: cloning writes a NEW row, never touches the
original).

users.accounts gets: handle (nullable). Real finding while planning
this slice: Account has no display-name concept at all, only email --
showing a real email address on a public discovery feed would be a
genuine privacy leak, not a cosmetic gap. `handle` is nullable and
unset by default; the API falls back to showing "Anonymous" rather
than ever exposing email. Setting a real handle needs its own
account-settings UI, which is out of this slice's scope -- this
migration only adds the column so the feature has somewhere real to
read from once that UI exists, not a fabricated value in the meantime.

New table users.screen_reports: the report mechanism the plan calls
for, alongside admin takedown (reusing the existing admin account-
action pattern in app/services/admin.py, not a new mechanism).
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "346dc8d5bda7"
down_revision: str | None = "76cdab6223dc"
branch_labels: Sequence[str] | None = None
depends_on: Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "screens",
        sa.Column("is_public", sa.Boolean(), nullable=False, server_default=sa.false()),
        schema="users",
    )
    op.add_column("screens", sa.Column("description", sa.Text(), nullable=True), schema="users")
    op.add_column(
        "screens",
        sa.Column("usage_count", sa.Integer(), nullable=False, server_default="0"),
        schema="users",
    )
    op.add_column(
        "screens",
        sa.Column(
            "cloned_from_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.screens.id"),
            nullable=True,
        ),
        schema="users",
    )
    # Screen had no timestamps at all before this -- needed for real,
    # not fabricated, "sortable by recency" and "last updated" in the
    # discovery feed. server_default=now() backfills existing rows
    # (the seeded presets) with the migration's own run time rather
    # than leaving them null.
    op.add_column(
        "screens",
        sa.Column(
            "created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        schema="users",
    )
    op.add_column(
        "screens",
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        schema="users",
    )
    op.add_column("accounts", sa.Column("handle", sa.String(64), nullable=True), schema="users")
    op.create_unique_constraint("uq_accounts_handle", "accounts", ["handle"], schema="users")

    op.create_table(
        "screen_reports",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "screen_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.screens.id"),
            nullable=False,
        ),
        sa.Column(
            "reporter_user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.accounts.id"),
            nullable=True,
        ),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("status", sa.String(16), nullable=False, server_default="pending"),
        schema="users",
    )
    op.create_index("ix_screen_reports_screen_id", "screen_reports", ["screen_id"], schema="users")


def downgrade() -> None:
    op.drop_index("ix_screen_reports_screen_id", table_name="screen_reports", schema="users")
    op.drop_table("screen_reports", schema="users")
    op.drop_constraint("uq_accounts_handle", "accounts", schema="users", type_="unique")
    op.drop_column("accounts", "handle", schema="users")
    op.drop_column("screens", "updated_at", schema="users")
    op.drop_column("screens", "created_at", schema="users")
    op.drop_column("screens", "cloned_from_id", schema="users")
    op.drop_column("screens", "usage_count", schema="users")
    op.drop_column("screens", "description", schema="users")
    op.drop_column("screens", "is_public", schema="users")
