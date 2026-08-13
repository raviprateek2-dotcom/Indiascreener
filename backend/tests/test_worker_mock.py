from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from sqlalchemy.exc import IntegrityError

from app.worker import _do_ingest_market_wide


@pytest.mark.asyncio
async def test_worker_ingestion_rollback_on_failure():
    """
    Verifies that _do_ingest_market_wide rolls back the DB session when
    db.commit() raises an IntegrityError. Previously the test was not
    async and never actually awaited the coroutine, so the assertion
    always failed because the function body never ran at all.
    """
    mock_db = MagicMock()
    mock_db.commit.side_effect = IntegrityError("mock error", params={}, orig=Exception())

    # _do_ingest_market_wide takes (db, client) — mock the client
    mock_client = AsyncMock()
    # Make get_object/get_list raise immediately so we hit the except branch fast
    mock_client.get_object.side_effect = IntegrityError("mock error", params={}, orig=Exception())
    mock_client.get_list.side_effect = IntegrityError("mock error", params={}, orig=Exception())

    # Patch should_allow so the budget governor doesn't skip the function
    with patch("app.worker.should_allow", return_value=True):
        await _do_ingest_market_wide(mock_db, mock_client)

    # The except block must call rollback() at least once to keep the
    # session valid for subsequent operations.
    assert mock_db.rollback.called, "Expected db.rollback() to be called on failure"
