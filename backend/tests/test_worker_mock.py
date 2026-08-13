from unittest.mock import MagicMock, patch

from sqlalchemy.exc import IntegrityError

from app.worker import _do_ingest_market_wide


def test_worker_ingestion_rollback_on_failure():
    """
    Simulates a failure during data ingestion to verify that
    the worker properly rolls back the database session.
    """
    mock_db = MagicMock()
    mock_db.commit.side_effect = IntegrityError("mock error", params={}, orig=Exception())

    with patch("app.worker.IndianApiClient") as mock_client_class:
        mock_client = mock_client_class.return_value
        mock_client.get_fundamentals.return_value = [{"symbol": "RELIANCE", "pe_ratio": 25.0}]

        try:
            _do_ingest_market_wide(mock_db, ["RELIANCE"])
        except Exception:
            pass

        # If the rollback is missing, this assertion will fail.
        # Our static audit found that db.rollback() is never called in the except block!
        mock_db.rollback.assert_called_once()
