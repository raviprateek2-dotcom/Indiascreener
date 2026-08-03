"""Purge market-pulse snapshot rows stored before allowlist stripping.

CLAUDE.md rule 2 compliance. `_do_ingest_market_wide` previously stored
`{"raw": <full IndianAPI response>}` in market_pulse.snapshot_cache,
which means every row written before this change contains the analyst
rating and trend fields rule 2 requires be dropped -- `overall_rating`,
`short_term_trends`, `long_term_trends` on /trending, and the same
category under camelCase keys on /NSE_most_active, /BSE_most_active and
/price_shockers.

Fixing the ingestion path alone would leave those rows sitting in the
database until each endpoint's next refresh. This is a data migration
rather than a script because the purge has to happen in every
environment the app is deployed to, and a script is something someone
can forget.

Deleting is safe and complete: snapshot_cache is a pure cache keyed by
`type`, and the worker's market-wide job repopulates every row on its
next run. Nothing here is a system of record.

Revision ID: c3d9e15a7b84
Revises: b7f3a8e14c62
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "c3d9e15a7b84"
down_revision: str | None = "b7f3a8e14c62"
branch_labels: Sequence[str] | None = None
depends_on: Sequence[str] | None = None


def upgrade() -> None:
    op.execute(sa.text("DELETE FROM market_pulse.snapshot_cache"))


def downgrade() -> None:
    # Deliberately a no-op. The rows this removed contained data we are
    # required not to store; recreating them would be the bug, and the
    # worker repopulates the cache legitimately on its next run.
    pass
