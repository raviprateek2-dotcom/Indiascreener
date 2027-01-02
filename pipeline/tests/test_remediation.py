"""Offline regression tests for F20 and E66; no network or database calls."""
from __future__ import annotations

import contextlib
import io
import json
import os
import sys
import tempfile
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import MagicMock, patch

from pipeline import alert

# Pipeline scripts run as standalone modules from their own directory.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import common
import publish
import validate


class TelegramAlertTests(unittest.TestCase):
    def call_main(self, env: dict[str, str], *, payload=None, error=None):
        stderr = io.StringIO()
        stdout = io.StringIO()
        response = MagicMock()
        response.status = 200
        response.read.return_value = json.dumps(payload).encode()
        with patch.dict(os.environ, env, clear=True), patch.object(sys, "argv", ["alert.py", "test message"]), \
                patch.object(alert.urllib.request, "urlopen") as request, \
                contextlib.redirect_stderr(stderr), contextlib.redirect_stdout(stdout):
            request.return_value.__enter__.return_value = response
            if error is not None:
                request.side_effect = error
            result = alert.main()
        return result, stdout.getvalue() + stderr.getvalue(), request.call_count

    def test_missing_credentials_fail_without_network(self):
        code, log, calls = self.call_main({})
        self.assertEqual((code, calls), (1, 0))
        self.assertIn("credentials are missing", log)

    def test_confirmed_delivery_success(self):
        code, log, calls = self.call_main({"TG_TOKEN": "test-only-token", "TG_CHAT": "test-chat"}, payload={"ok": True})
        self.assertEqual((code, calls), (0, 1))
        self.assertIn("accepted alert", log)

    def test_api_refusal_is_a_failure(self):
        code, _, calls = self.call_main({"TG_TOKEN": "test-only-token", "TG_CHAT": "test-chat"}, payload={"ok": False})
        self.assertEqual((code, calls), (1, 1))

    def test_transport_error_does_not_log_token(self):
        code, log, calls = self.call_main(
            {"TG_TOKEN": "test-only-token", "TG_CHAT": "test-chat"},
            error=RuntimeError("https://api.telegram.org/bottest-only-token/sendMessage"),
        )
        self.assertEqual((code, calls), (1, 1))
        self.assertNotIn("test-only-token", log)


class ExchangeCalendarTests(unittest.TestCase):
    def test_missing_empty_and_malformed_calendar_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            p = Path(directory) / "holidays.csv"
            with self.assertRaises(FileNotFoundError):
                common.load_holidays(p)
            for contents in ("date,exchange,holiday_name\n", "invalid,columns\n",
                             "date,exchange,holiday_name\nnot-a-date,NSE/BSE,Holiday\n"):
                p.write_text(contents, encoding="utf-8")
                with self.assertRaises(ValueError):
                    common.load_holidays(p)

    def test_fixture_holiday_previous_session_and_unknown_year(self):
        holidays = common.load_holidays()
        self.assertEqual(common.is_trading_day(date(2026, 12, 25), holidays)[0], False)
        self.assertEqual(common.previous_trading_day(date(2026, 12, 25), holidays), date(2026, 12, 24))
        self.assertTrue(common.is_trading_day(date(2026, 12, 24), holidays)[0])
        with self.assertRaises(ValueError):
            common.is_trading_day(date(2026, 12, 25), {})
        with self.assertRaises(ValueError):
            common.is_trading_day(date(2030, 1, 2), holidays)

    def test_validate_rejects_false_skip_and_holiday_ingestion(self):
        self.assertTrue(validate.validate_staging({"status": "SKIPPED_HOLIDAY", "trade_date": "2026-12-25", "records": []})[0])
        self.assertFalse(validate.validate_staging({"status": "SKIPPED_HOLIDAY", "trade_date": "2026-12-24", "records": []})[0])
        self.assertFalse(validate.validate_staging({"status": "SKIPPED_HOLIDAY", "trade_date": "2026-12-25", "records": [{}]})[0])
        self.assertFalse(validate.validate_staging({"status": "INGESTED", "trade_date": "2026-12-25", "records": [{}]})[0])

    def test_publisher_rechecks_calendar_even_for_valid_digest(self):
        for status, day, records in [
            ("INGESTED", "2026-12-25", [{"source": "NSE_BHAVCOPY"}]),
            ("SKIPPED_HOLIDAY", "2026-12-24", []),
            ("SKIPPED_HOLIDAY", "2026-12-25", [{}]),
        ]:
            with self.subTest(status=status, day=day), tempfile.TemporaryDirectory() as directory:
                staging = Path(directory) / "staging.json"
                validation = Path(directory) / "validation.json"
                staging.write_text(json.dumps({"status": status, "trade_date": day, "source": "NSE_BHAVCOPY", "records": records}), encoding="utf-8")
                _, digest = common.read_json_with_digest(staging)
                validation.write_text(json.dumps({"valid": True, "staging_sha256": digest}), encoding="utf-8")
                with patch.object(sys, "argv", ["publish.py", "--staging", str(staging), "--validation", str(validation)]), \
                        patch.object(publish, "publish_to_db") as db, patch.object(publish, "ping_healthcheck") as ping, \
                        contextlib.redirect_stderr(io.StringIO()):
                    self.assertEqual(publish.main(), 1)
                    db.assert_not_called()
                    ping.assert_not_called()


if __name__ == "__main__":
    unittest.main()
