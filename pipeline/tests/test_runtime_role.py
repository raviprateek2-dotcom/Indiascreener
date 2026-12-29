"""F88 role-attestation unit checks; no external database or credentials."""
from __future__ import annotations

import sys
import unittest
from pathlib import Path
from unittest.mock import Mock, patch
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import runtime_role
import publish
import freshness_store


class RuntimeRoleTests(unittest.TestCase):
    def test_expected_actual_role_and_privileges_required(self):
        for role in ("indiscreener_maintenance", "indiscreener_watchdog"):
            cursor = Mock()
            cursor.fetchone.return_value = (role, role, True, True, True, True)
            runtime_role.require_runtime_role(cursor, role)
            self.assertEqual(cursor.execute.call_args.args[1], (role,))
            for row in (
                None,
                (role, role),
                ("neondb_owner", role, True, True, True, True),
                (role, "neondb_owner", True, True, True, True),
                (role, role, False, True, True, True),
                (role, role, True, False, True, True),
                (role, role, True, True, None, True),
                (role, role, True, True, True, False),
            ):
                cursor.fetchone.return_value = row
                with self.assertRaisesRegex(RuntimeError, "role attestation failed"):
                    runtime_role.require_runtime_role(cursor, role)

    def test_publisher_rejects_before_any_data_write(self):
        cursor = Mock()
        cursor.fetchone.return_value = ("neondb_owner", "neondb_owner", False, True, True, True)
        connection = Mock()
        connection.cursor.return_value.__enter__ = Mock(return_value=cursor)
        connection.cursor.return_value.__exit__ = Mock(return_value=False)
        driver = Mock()
        driver.connect.return_value.__enter__ = Mock(return_value=connection)
        driver.connect.return_value.__exit__ = Mock(return_value=False)
        with patch.dict(sys.modules, {"psycopg": driver}):
            with self.assertRaisesRegex(RuntimeError, "role attestation failed"):
                publish.publish_to_db("dummy", [{"symbol": "TEST"}], "2026-12-29", "TEST")
        self.assertEqual(cursor.execute.call_count, 2) # bounded timeout then read-only probe
        connection.commit.assert_not_called()

    def test_watchdog_rejects_before_registry_query(self):
        cursor = Mock()
        cursor.fetchone.return_value = ("neondb_owner", "neondb_owner", False, True, True, True)
        connection = Mock()
        connection.cursor.return_value.__enter__ = Mock(return_value=cursor)
        connection.cursor.return_value.__exit__ = Mock(return_value=False)
        driver = Mock()
        driver.connect.return_value.__enter__ = Mock(return_value=connection)
        driver.connect.return_value.__exit__ = Mock(return_value=False)
        with patch.dict(sys.modules, {"psycopg": driver}):
            with self.assertRaisesRegex(RuntimeError, "role attestation failed"):
                freshness_store.read_status_registry("dummy")
        self.assertEqual(cursor.execute.call_count, 3) # READ ONLY, timeout, probe
        cursor.fetchall.assert_not_called()


if __name__ == "__main__":
    unittest.main()
