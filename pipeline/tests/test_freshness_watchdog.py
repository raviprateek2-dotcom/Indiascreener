"""F20/F25/F91 DB-backed watchdog evidence, using no live DB or network."""
from __future__ import annotations

import contextlib
import io
import os
import sys
import unittest
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import check_freshness
import common
import publish


class FreshnessWatchdogTests(unittest.TestCase):
    ref = datetime(2026, 12, 24, 21, 30, tzinfo=common.IST)
    cfg = {"datasets": {"prices": {"max_age_hours": 28, "trading_days_only": True, "expected_by_ist": "21:15"}}}

    def data(self, as_of="2026-12-24", *, age=1, status="FRESH"):
        return {"datasets": {"prices": {
            "as_of": as_of, "last_updated": (self.ref - timedelta(hours=age)).isoformat(), "status": status,
        }}}

    def test_published_current_session_passes(self):
        self.assertTrue(check_freshness.check_dataset_freshness(self.data(), self.cfg, self.ref)[0])

    def test_prior_session_after_publication_deadline_fails_even_with_recent_timestamp(self):
        ok, stale = check_freshness.check_dataset_freshness(self.data("2026-12-23"), self.cfg, self.ref)
        self.assertFalse(ok)
        self.assertIn("current trading session", stale[0]["reason"])

    def test_future_bad_status_and_over_age_fail(self):
        for report in (
            self.data(age=-1), self.data("2026-12-25"), self.data(status="DELAYED"),
            self.data(age=29), {"datasets": {}},
        ):
            with self.subTest(report=report):
                self.assertFalse(check_freshness.check_dataset_freshness(report, self.cfg, self.ref)[0])

    def test_missing_watchdog_connection_never_reads_snapshot(self):
        with patch.dict(os.environ, {}, clear=True), patch.object(sys, "argv", ["check_freshness.py", "--database"]), \
                patch.object(check_freshness, "read_json") as file, patch.object(check_freshness, "read_status_registry") as db, \
                contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(check_freshness.main(), 1)
            file.assert_not_called()
            db.assert_not_called()

    def test_registry_error_fails_without_snapshot_fallback_or_secret_log(self):
        output = io.StringIO()
        with patch.dict(os.environ, {"FRESHNESS_DATABASE_URL": "postgresql://redacted@example.invalid/db"}, clear=True), \
                patch.object(sys, "argv", ["check_freshness.py", "--database"]), \
                patch.object(check_freshness, "read_status_registry", side_effect=RuntimeError("secret-example")) as db, \
                patch.object(check_freshness, "read_json") as file, contextlib.redirect_stderr(output):
            self.assertEqual(check_freshness.main(), 1)
            db.assert_called_once()
            file.assert_not_called()
            self.assertNotIn("secret-example", output.getvalue())

    def test_published_snapshot_uses_database_not_tracked_status(self):
        report = self.data()
        with patch.object(publish, "read_status_registry", return_value=report) as read, \
                patch.object(publish, "parse_freshness_yaml", return_value=self.cfg), \
                patch.object(publish, "check_dataset_freshness", return_value=(True, [])), \
                patch.object(publish, "read_json") as file:
            result = publish.build_status_json("test-db-url")
            read.assert_called_once_with("test-db-url", expected_role="indiscreener_maintenance")
            file.assert_not_called()
            self.assertEqual(result["overall_status"], "FRESH")


if __name__ == "__main__":
    unittest.main()
