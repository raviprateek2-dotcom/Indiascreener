"""add user-scoped and audit-log indexes

Indexes the columns every per-user read/write and the auth brute-force
check filter on but which had no supporting index:
  - users.watchlist_items(user_id)
  - users.alerts(user_id)
  - users.screens(user_id)  -- partial, WHERE user_id IS NOT NULL, since
    preset rows have a NULL user_id and are never looked up that way
  - ops.audit_log(event_type, occurred_at) and (ip_address, occurred_at)
    -- recent_failed_login_count() runs on every login attempt and
    previously seq-scanned this ever-growing table

Created CONCURRENTLY (outside the migration's transaction, via an
autocommit block) so building the index doesn't take a write-blocking
lock on these live tables -- audit_log in particular is written on every
login attempt. This is why migrations bypass PgBouncer (README step 3):
CONCURRENTLY cannot run through transaction-pooling.

Revision ID: d5e1a7f3b920
Revises: c89a1b2c3d4e
Create Date: 2026-08-26 00:00:00.000000
"""

from alembic import op

revision: str = "d5e1a7f3b920"
down_revision: str | None = "c89a1b2c3d4e"
branch_labels: str | None = None
depends_on: str | None = None


_INDEXES = [
    ("ix_watchlist_items_user", "watchlist_items", "users", "(user_id)", None),
    ("ix_alerts_user", "alerts", "users", "(user_id)", None),
    (
        "ix_screens_user",
        "screens",
        "users",
        "(user_id)",
        "user_id IS NOT NULL",
    ),
    (
        "ix_audit_log_event_occurred",
        "audit_log",
        "ops",
        "(event_type, occurred_at)",
        None,
    ),
    (
        "ix_audit_log_ip_occurred",
        "audit_log",
        "ops",
        "(ip_address, occurred_at)",
        None,
    ),
]


def upgrade() -> None:
    # CONCURRENTLY must run outside a transaction block.
    with op.get_context().autocommit_block():
        for name, table, schema, cols, where in _INDEXES:
            where_clause = f" WHERE {where}" if where else ""
            op.execute(
                f'CREATE INDEX CONCURRENTLY IF NOT EXISTS "{name}" '
                f'ON "{schema}"."{table}" {cols}{where_clause}'
            )


def downgrade() -> None:
    with op.get_context().autocommit_block():
        for name, _table, schema, _cols, _where in _INDEXES:
            op.execute(f'DROP INDEX CONCURRENTLY IF EXISTS "{schema}"."{name}"')
