"""add unique constraint to users.learning_progress

Revision ID: 9326d4468538
Revises: e2b6c04f8a17
Create Date: 2026-08-05

users.learning_progress had no unique constraint on
(user_id, term_or_article_slug), so as written every view of a glossary
term or article would insert a fresh row -- the table would be an
unbounded append log, and "terms this person has viewed" would need a
DISTINCT that gets slower forever. Prompt 8's Learning backend
(app/services/learning.py) writes this table for the first time; nothing
wrote to it before now, so there is no pre-existing duplicate data to
dedup ahead of adding the constraint.

The constraint is also the schema stating, structurally, what this table
is for: a per-(user, slug) "has this been seen" flag, not a view-count
log. BUILD_PLAN forbids progress mechanics that manufacture urgency
(streaks, counts, "N of M complete") -- a table shaped to count views is
the kind of thing that invites building one later. This one can't.
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op

revision: str = "9326d4468538"
down_revision: str | None = "e2b6c04f8a17"
branch_labels: Sequence[str] | None = None
depends_on: Sequence[str] | None = None


def upgrade() -> None:
    op.create_unique_constraint(
        "uq_learning_progress_user_slug",
        "learning_progress",
        ["user_id", "term_or_article_slug"],
        schema="users",
    )


def downgrade() -> None:
    op.drop_constraint(
        "uq_learning_progress_user_slug",
        "learning_progress",
        schema="users",
        type_="unique",
    )
