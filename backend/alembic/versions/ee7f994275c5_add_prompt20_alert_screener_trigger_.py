"""add prompt20 alert screener trigger schema

Revision ID: ee7f994275c5
Revises: 6cbf73cd6040
Create Date: 2026-08-10

BUILD_PLAN_V2 Prompt 20 (free channels only -- see PROJECT_STATUS.md for
why WhatsApp/Telegram and multi-watchlist are out of scope this pass).

`alerts.symbol` becomes nullable and gains a sibling `screen_id`: a
screener_trigger alert ("a new stock entered my saved screen") has no
single company to key on, only a saved screen. The CHECK constraint
enforces exactly one of the two is ever set -- a bad insert from
anywhere other than app/services/alerts.py::create_alert can't leave
both or neither.

`notify_push` mirrors the existing `notify_email` toggle for the new
web push channel (Prompt 20 Slice 4). There is deliberately no
`notify_in_app` column: in-app notifications are unconditional for
every user, not an opt-in (see app/services/alerts.py's module
docstring for the reasoning).

`notify_backoff_level` backs the new cooldown/exponential-backoff
anti-spam mechanism (app/services/alerts.py::should_notify) -- the
existing `last_triggered_at` column doubles as the cooldown anchor, so
no new timestamp column is needed for that half of it.

`screens.last_match_symbols`/`last_evaluated_at` hold the shared
match-set baseline both the screener_trigger alert condition and the
daily digest's "screens changed" section read/write -- one baseline per
screen, not one per alert, so it lives on Screen rather than Alert (see
the Screen model's own docstring in app/models/users.py).
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "ee7f994275c5"
down_revision: str | None = "6cbf73cd6040"
branch_labels: Sequence[str] | None = None
depends_on: Sequence[str] | None = None


def upgrade() -> None:
    op.alter_column("alerts", "symbol", existing_type=sa.String(), nullable=True, schema="users")
    op.add_column(
        "alerts",
        sa.Column("screen_id", postgresql.UUID(as_uuid=True), nullable=True),
        schema="users",
    )
    op.create_foreign_key(
        "fk_alerts_screen_id_screens",
        "alerts",
        "screens",
        ["screen_id"],
        ["id"],
        source_schema="users",
        referent_schema="users",
    )
    op.add_column(
        "alerts",
        sa.Column("notify_push", sa.Boolean(), nullable=False, server_default=sa.false()),
        schema="users",
    )
    op.add_column(
        "alerts",
        sa.Column("notify_backoff_level", sa.Integer(), nullable=False, server_default="0"),
        schema="users",
    )
    op.create_check_constraint(
        "ck_alerts_exactly_one_of_symbol_screen_id",
        "alerts",
        "(symbol IS NOT NULL AND screen_id IS NULL) "
        "OR (symbol IS NULL AND screen_id IS NOT NULL)",
        schema="users",
    )
    op.add_column(
        "screens",
        sa.Column("last_match_symbols", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        schema="users",
    )
    op.add_column(
        "screens",
        sa.Column("last_evaluated_at", sa.DateTime(timezone=True), nullable=True),
        schema="users",
    )


def downgrade() -> None:
    op.drop_column("screens", "last_evaluated_at", schema="users")
    op.drop_column("screens", "last_match_symbols", schema="users")
    op.drop_constraint(
        "ck_alerts_exactly_one_of_symbol_screen_id", "alerts", schema="users", type_="check"
    )
    op.drop_column("alerts", "notify_backoff_level", schema="users")
    op.drop_column("alerts", "notify_push", schema="users")
    op.drop_constraint("fk_alerts_screen_id_screens", "alerts", schema="users", type_="foreignkey")
    op.drop_column("alerts", "screen_id", schema="users")
    op.alter_column("alerts", "symbol", existing_type=sa.String(), nullable=False, schema="users")
