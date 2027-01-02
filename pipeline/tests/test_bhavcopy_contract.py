"""Regression tests for independent Python EOD validation (all fixture-only)."""
from __future__ import annotations

from copy import deepcopy
from hashlib import sha256
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from common import NSE_BHAVCOPY_SOURCE
from ingest import parse_bhavcopy_csv
from publish import verify_archive
from reconcile_prices import compare
from validate import validate_staging

DAY = "2026-12-24"
HEADER = "TckrSymb,SctySrs,ISIN,OpnPric,HghPric,LwPric,ClsPric,PrvsClsgPric,TtlTradgVol,TradDt,DELIVERY_QTY,DELIVERY_PCT\n"
ROW = "TESTA,EQ,INE000A01001,100,110,90,105,100,1234,2026-12-24,0,0\n"


def record():
    return {
        "symbol": "TESTA", "series": "EQ", "isin": "INE000A01001",
        "open": "100", "high": "110", "low": "90", "close": "105", "prev_close": "100",
        "volume": "1234", "delivery_qty": "0", "delivery_pct": "0",
        "trade_date": DAY, "as_of": DAY, "source": NSE_BHAVCOPY_SOURCE,
    }


def payload(records=None):
    values = [record()] if records is None else records
    return {"status": "INGESTED", "source": NSE_BHAVCOPY_SOURCE,
            "trade_date": DAY, "as_of": DAY, "row_count": len(values), "records": values}


class BhavcopyContractTests(unittest.TestCase):
    def test_exact_source_tuple_and_zero_delivery(self):
        self.assertTrue(validate_staging(payload())[0])
        with tempfile.TemporaryDirectory() as tmp:
            csv = Path(tmp) / "test.csv"
            csv.write_text(HEADER + ROW)
            self.assertEqual(parse_bhavcopy_csv(csv, DAY, NSE_BHAVCOPY_SOURCE), [record()])

    def test_required_fields_and_ambiguous_values_block(self):
        for field, value in (
            ("open", None), ("high", "104"), ("low", "106"), ("close", "NaN"),
            ("close", "Infinity"), ("open", "100.001"), ("volume", "-1"),
            ("volume", "1.5"), ("volume", str(2**63)), ("delivery_qty", "1235"),
            ("delivery_qty", "0.5"), ("delivery_pct", "101"),
            ("delivery_pct", "NaN"), ("symbol", "testa"), ("isin", ""),
            ("series", ""), ("trade_date", "2026-12-23"),
            ("as_of", "2026-12-23"), ("source", "FAKE"),
        ):
            with self.subTest(field=field, value=value):
                r = record()
                r[field] = value
                self.assertFalse(validate_staging(payload([r]))[0])
        self.assertFalse(validate_staging(payload([record(), record()]))[0])

    def test_unknown_delivery_not_zero_and_payload_count_bound(self):
        r = record()
        r["delivery_qty"] = r["delivery_pct"] = None
        self.assertTrue(validate_staging(payload([r]))[0])
        bad = payload([r])
        bad["row_count"] = 2
        self.assertFalse(validate_staging(bad)[0])
        bad = payload([r])
        bad["as_of"] = "2026-12-23"
        self.assertFalse(validate_staging(bad)[0])

    def test_legacy_date_normalized_and_wrong_session_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            csv = Path(tmp) / "legacy.csv"
            csv.write_text(HEADER + ROW.replace(DAY, "24-DEC-2026"))
            self.assertEqual(parse_bhavcopy_csv(csv, DAY, NSE_BHAVCOPY_SOURCE)[0]["trade_date"], DAY)
            csv.write_text(HEADER + ROW.replace(DAY, "23-DEC-2026"))
            with self.assertRaisesRegex(ValueError, "observation date"):
                parse_bhavcopy_csv(csv, DAY, NSE_BHAVCOPY_SOURCE)

    def test_missing_columns_series_fractional_quantity_and_duplicate_reject(self):
        with tempfile.TemporaryDirectory() as tmp:
            csv = Path(tmp) / "invalid.csv"
            for data in (HEADER.replace("ClsPric", "Unknown") + ROW,
                         HEADER + ROW.replace(",EQ,", ",,"),
                         HEADER + ROW.replace(",1234,", ",1234.5,"),
                         HEADER + ROW.rstrip("\n") + ",extra\n",
                         HEADER + ROW.rsplit(",", 1)[0] + "\n",
                         HEADER + ROW + ROW.replace(",EQ,", ",BE,")):
                with self.subTest(data=data):
                    csv.write_text(data)
                    with self.assertRaises(ValueError):
                        parse_bhavcopy_csv(csv, DAY, NSE_BHAVCOPY_SOURCE)

    def test_reconciliation_classifies_source_unknown_and_value_mismatch(self):
        with tempfile.TemporaryDirectory() as tmp:
            archive = Path(tmp) / "archive.csv"
            stored = Path(tmp) / "stored.csv"
            archive.write_text(HEADER.replace(",DELIVERY_QTY,DELIVERY_PCT", "") +
                               ROW.replace(",0,0\n", "\n"))
            snapshot_header = "symbol,isin,date,source,open,high,low,close,volume,delivery_volume,delivery_percentage\n"
            stored.write_text(snapshot_header +
                              "TESTA,INE000A01001,2026-12-24,NSE_BHAVCOPY,100,110,90,105,1234,617,50\n" +
                              "TESTB,INE000B01002,2026-12-24,BSE_BHAVCOPY,1,1,1,1,1,,\n" +
                              "TESTC,INE000C01003,2026-12-24,NSE_BHAVCOPY,1,1,1,1,1,,\n")
            report = compare(archive, stored, DAY)
            self.assertEqual(report["status_counts"], {"CORE_MATCH_DELIVERY_UNVERIFIED": 1,
                "OTHER_SOURCE_NOT_COMPARED": 1, "SOURCE_IDENTITY_UNMATCHED": 1})
            self.assertEqual(report["corrections_applied"], 0)
            stored.write_text(snapshot_header +
                              "TESTA,INE000A01001,2026-12-24,NSE_BHAVCOPY,100,110,90,105,1500000,750000,50\n")
            result = compare(archive, stored, DAY)["rows"][0]
            self.assertEqual(result["status"], "VALUE_MISMATCH")
            self.assertEqual(result["differences"]["volume"], {"archive": "1234", "stored": "1500000"})
            self.assertEqual(result["unverifiable_fields"], ["delivery_volume", "delivery_percentage"])

    def test_archive_digest_and_full_record_tuple_checked(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            raw_dir = base / "data" / "raw"
            raw_dir.mkdir(parents=True)
            raw = raw_dir / "test.csv"
            raw.write_text(HEADER + ROW)
            p = payload()
            p.update(raw_archive="data/raw/test.csv", raw_sha256=sha256(raw.read_bytes()).hexdigest())
            with patch("publish.ROOT_DIR", base), patch("publish.RAW_DIR", raw_dir):
                self.assertEqual(verify_archive(p), p["raw_sha256"])
                altered = deepcopy(p)
                altered["records"][0]["open"] = "101"
                with self.assertRaisesRegex(ValueError, "inconsistent"):
                    verify_archive(altered)
                raw.write_text(HEADER + ROW.replace(",100,110,", ",101,110,"))
                with self.assertRaisesRegex(ValueError, "digest"):
                    verify_archive(p)


if __name__ == "__main__":
    unittest.main()
