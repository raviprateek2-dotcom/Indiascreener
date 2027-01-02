"""Opt-in real PostgreSQL publisher rehearsal. Only clones a disposable loopback CI DB.

Run after the screener migrations. No external network, provider calls or live database.
"""
from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from pathlib import Path
import os
import secrets
import sys
from urllib.parse import urlsplit, urlunsplit
from unittest.mock import patch

import psycopg
from psycopg import sql

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from common import IST, NSE_BHAVCOPY_SOURCE
from publish import publish_to_db


def run() -> None:
    source_dsn = os.environ.get("SCREENER_PUBLISH_TEST_DSN", "")
    u = urlsplit(source_dsn)
    if (u.scheme not in ("postgresql", "postgres") or u.hostname not in ("localhost", "127.0.0.1")
            or u.port not in (5432, 5433) or u.path != "/rhea_screener" or u.query or u.fragment):
        raise RuntimeError("Publisher test requires the disposable loopback migration database")
    db_name = "indiscreener_publish_test_" + secrets.token_hex(4)
    roles = ("indiscreener_app", "indiscreener_maintenance", "indiscreener_watchdog")
    admin_dsn = urlunsplit((u.scheme, u.netloc, "/postgres", "", ""))
    clone_dsn = urlunsplit((u.scheme, u.netloc, "/" + db_name, "", ""))
    owner = psycopg.connect(admin_dsn, autocommit=True, client_encoding="UTF8")
    clone = None
    created_db = False
    created_roles: list[str] = []
    try:
        assert owner.execute("SELECT current_database()").fetchone()[0] == "postgres"
        existing = owner.execute("SELECT rolname FROM pg_roles WHERE rolname=ANY(%s)", (list(roles),)).fetchall()
        if existing:
            raise RuntimeError("Refusing to modify pre-existing restricted role identities")
        owner.execute(sql.SQL("CREATE DATABASE {} TEMPLATE {}").format(sql.Identifier(db_name), sql.Identifier("rhea_screener")))
        created_db = True
        clone = psycopg.connect(clone_dsn, autocommit=True, client_encoding="UTF8")
        assert clone.execute("SELECT current_database()").fetchone()[0] == db_name
        # Only the newly created disposable clone is truncated; original CI fixtures stay untouched.
        clone.execute("TRUNCATE companies CASCADE")
        clone.execute("TRUNCATE dataset_freshness, ingestion_runs")
        clone.execute("REVOKE CREATE ON SCHEMA public FROM PUBLIC")
        maint_password = None
        for role in roles:
            password = secrets.token_hex(24)
            owner.execute(sql.SQL("CREATE ROLE {} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD {}").format(
                sql.Identifier(role), sql.Literal(password)))
            created_roles.append(role)
            if role == "indiscreener_maintenance":
                maint_password = password
        acl = (Path(__file__).resolve().parents[2] / "src/screener/db/runtime_acl.sql").read_text()
        clone.execute(acl)
        maint = urlunsplit((u.scheme, f"indiscreener_maintenance:{maint_password}@{u.hostname}:{u.port}", "/" + db_name, "", ""))
        a, b = [r[0] for r in clone.execute("""
            INSERT INTO companies(symbol,name,isin,sector,industry,current_price,high_52w,low_52w,
              market_cap,shares_outstanding,as_of,data_source)
            VALUES ('TESTA','fixture A','INE000A01001','Test','Test',100,999,1,1000,10,'2026-12-23','SEED_FIXTURE'),
                   ('TESTB','fixture B','INE000B01002','Test','Test',100,999,1,1000,10,'2026-12-23','SEED_FIXTURE')
            RETURNING id
        """).fetchall()]
        clone.execute("""
            INSERT INTO price_history(company_id,date,open,high,low,close,volume,source,as_of) VALUES
              (%s,'2025-12-23',100,999,1,100,10,'SEED_FIXTURE','2025-12-23'),
              (%s,'2026-12-23',100,110,90,100,10,'SEED_FIXTURE','2026-12-23')
        """, (a, a))
        clone.execute("""
            INSERT INTO dataset_freshness(dataset_key,source,as_of,status,row_count)
            VALUES ('prices','SEED_FIXTURE','2026-12-23','FRESH',1)
        """)
        day = "2026-12-24"
        def bar(symbol: str, isin: str, *, trade_date: str = day, **updates):
            return dict(symbol=symbol, isin=isin, series="EQ", open="100", high="115", low="85",
                        close="105", prev_close="100", volume="1234", delivery_qty=None, delivery_pct=None,
                        source=NSE_BHAVCOPY_SOURCE, trade_date=trade_date, as_of=trade_date) | updates
        one = bar("TESTA", "INE000A01001")
        two = bar("TESTB", "INE000B01002", delivery_qty="0", delivery_pct="0")
        clock = datetime(2026, 12, 24, 20, tzinfo=IST)
        def snapshot():
            return clone.execute("""
                SELECT current_price,high_52w,low_52w,market_cap,as_of::text FROM companies WHERE id=%s
            """, (a,)).fetchone()
        def registry_date():
            return clone.execute("SELECT as_of::text FROM dataset_freshness WHERE dataset_key='prices'").fetchone()[0]
        def ledger_count():
            return clone.execute("SELECT count(*) FROM ingestion_runs").fetchone()[0]
        with patch("publish.now_ist", return_value=clock):
            clone.execute("REVOKE USAGE ON SEQUENCE price_history_id_seq FROM indiscreener_maintenance")
            try:
                publish_to_db(maint, [one], day, NSE_BHAVCOPY_SOURCE)
                raise AssertionError("Missing price sequence privilege was not blocked")
            except RuntimeError as exc:
                assert "attestation failed" in str(exc)
            assert ledger_count() == 0
            clone.execute("GRANT USAGE ON SEQUENCE price_history_id_seq TO indiscreener_maintenance")
            partial = publish_to_db(maint, [one], day, NSE_BHAVCOPY_SOURCE, "a"*64)
            assert (partial.written, partial.expected, partial.registry_advanced) == (1, 2, False)
            assert registry_date() == "2026-12-23"
            assert snapshot() == (Decimal(105), Decimal(115), Decimal(85), Decimal(1050), day)
            assert clone.execute("SELECT status,metadata->>'uncoveredCompanies' FROM ingestion_runs ORDER BY id DESC LIMIT 1").fetchone() == ("PARTIAL", "1")
            assert clone.execute("SELECT delivery_volume,delivery_percentage,as_of::text FROM price_history WHERE company_id=%s AND date=%s", (a, day)).fetchone() == (None, None, day)
            print("PASS partial coverage preserves registry; expired extrema roll off; null delivery and date preserved")

            full = publish_to_db(maint, [one, two], day, NSE_BHAVCOPY_SOURCE, "b"*64)
            assert (full.written, full.coverage_complete, full.registry_advanced) == (2, True, True)
            assert registry_date() == day
            assert clone.execute("SELECT delivery_volume,delivery_percentage FROM price_history WHERE company_id=%s AND date=%s", (b, day)).fetchone() == (0, Decimal(0))
            corrected = one | {"open": "102", "high": "112", "low": "88", "close": "106", "volume": "4321"}
            for _ in range(2):
                assert publish_to_db(maint, [corrected, two], day, NSE_BHAVCOPY_SOURCE).registry_advanced
            stored = clone.execute("SELECT open,high,low,close,volume,source,as_of::text FROM price_history WHERE company_id=%s AND date=%s", (a, day)).fetchall()
            assert stored == [(Decimal(102), Decimal(112), Decimal(88), Decimal(106), 4321, NSE_BHAVCOPY_SOURCE, day)]
            assert snapshot() == (Decimal(106), Decimal(112), Decimal(88), Decimal(1060), day)
            print("PASS full coverage, exact corrected tuple and idempotent replay")

            historical = bar("TESTA", "INE000A01001", trade_date="2026-12-23", high="120", low="80", close="99")
            result = publish_to_db(maint, [historical], "2026-12-23", NSE_BHAVCOPY_SOURCE)
            assert not result.registry_advanced and result.newer_master_count == 1
            assert registry_date() == day
            assert snapshot() == (Decimal(106), Decimal(120), Decimal(80), Decimal(1060), day)
            wrong = two | {"isin": "INE000Z01009", "close": "95"}
            assert publish_to_db(maint, [corrected, wrong], day, NSE_BHAVCOPY_SOURCE).written == 1
            assert clone.execute("SELECT current_price FROM companies WHERE id=%s", (b,)).fetchone()[0] == Decimal(105)
            print("PASS historical repair never regresses master/registry; mismatched ISIN excluded")

            # Fail after price insertion: master trigger interrupts the transaction.
            clone.execute("""
                CREATE FUNCTION public.test_publisher_reject() RETURNS trigger LANGUAGE plpgsql AS $$
                BEGIN RAISE EXCEPTION 'fixture interruption'; END $$;
                CREATE TRIGGER test_publisher_reject BEFORE UPDATE OF current_price ON companies
                  FOR EACH ROW EXECUTE FUNCTION public.test_publisher_reject();
            """)
            before = ledger_count()
            try:
                publish_to_db(maint, [corrected | {"open":"101"}, two], day, NSE_BHAVCOPY_SOURCE)
                raise AssertionError("Expected deliberate interruption")
            except psycopg.errors.RaiseException:
                pass
            assert ledger_count() == before
            assert clone.execute("SELECT open FROM price_history WHERE company_id=%s AND date=%s", (a, day)).fetchone()[0] == Decimal(102)
            assert snapshot() == (Decimal(106), Decimal(120), Decimal(80), Decimal(1060), day)
            print("PASS actual transaction rollback after price write; no false success record")
        print("PASS restricted real login, sequence ACL, exact issuer identity and all publisher scenarios")
    finally:
        if clone is not None:
            clone.close()
        if created_db:
            owner.execute(sql.SQL("DROP DATABASE {} WITH (FORCE)").format(sql.Identifier(db_name)))
        for role in reversed(created_roles):
            owner.execute(sql.SQL("DROP ROLE {}").format(sql.Identifier(role)))
        owner.close()


if __name__ == "__main__":
    run()
