"""
Pre-Release Database Migration Staging Health Gate Tests (Horizon 5.4)

Tests:
1. Single Alembic head consistency.
2. Full upgrade to HEAD -> downgrade to BASE -> re-upgrade to HEAD round-trip.
3. Schema structure & essential tables verification across logical Postgres namespaces.
"""

import os
import re
import pytest
from sqlalchemy import create_engine, text, inspect
from alembic import command
from alembic.config import Config
from alembic.script import ScriptDirectory
from app.core.config import settings


def _direct_postgres_url(db_name: str) -> str:
    url = settings.database_url
    url = re.sub(r"@pgbouncer:", "@postgres:", url)
    return url.rsplit("/", 1)[0] + f"/{db_name}"


def test_alembic_single_head_consistency():
    """Ensure there is exactly 1 head and no branching migration conflicts."""
    backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    alembic_ini_path = os.path.join(backend_dir, "alembic.ini")

    if not os.path.exists(alembic_ini_path):
        pytest.skip(f"alembic.ini not found at {alembic_ini_path}")

    alembic_cfg = Config(alembic_ini_path)
    script_location = alembic_cfg.get_main_option("script_location")
    if script_location:
        alembic_cfg.set_main_option("script_location", os.path.join(backend_dir, script_location))

    script_dir = ScriptDirectory.from_config(alembic_cfg)
    heads = script_dir.get_heads()
    assert len(heads) == 1, f"Expected exactly 1 Alembic head, got {len(heads)}: {heads}"


def test_migration_full_lifecycle_and_schema_integrity():
    """
    Execute full migration upgrade -> rollback -> re-upgrade cycle on scratch DB,
    then verify all logical schemas and core business tables are properly created.
    """
    scratch_db = "indiscreener_health_gate_test"
    scratch_url = _direct_postgres_url(scratch_db)
    maint_url = _direct_postgres_url("postgres")

    maint_engine = create_engine(maint_url, isolation_level="AUTOCOMMIT")
    with maint_engine.connect() as conn:
        conn.execute(text(f"DROP DATABASE IF EXISTS {scratch_db}"))
        conn.execute(text(f"CREATE DATABASE {scratch_db}"))
    maint_engine.dispose()

    backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    alembic_ini_path = os.path.join(backend_dir, "alembic.ini")

    if not os.path.exists(alembic_ini_path):
        pytest.skip(f"alembic.ini not found at {alembic_ini_path}")

    alembic_cfg = Config(alembic_ini_path)
    alembic_cfg.set_main_option("sqlalchemy.url", scratch_url)

    script_location = alembic_cfg.get_main_option("script_location")
    if script_location:
        alembic_cfg.set_main_option("script_location", os.path.join(backend_dir, script_location))

    try:
        # 1. Upgrade to head
        command.upgrade(alembic_cfg, "head")
        # 2. Downgrade to base (verify clean rollback)
        command.downgrade(alembic_cfg, "base")
        # 3. Re-upgrade to head (verify clean replay)
        command.upgrade(alembic_cfg, "head")

        # 4. Inspect tables
        engine = create_engine(scratch_url)
        inspector = inspect(engine)

        schemas = set(inspector.get_schema_names())
        assert "core" in schemas
        assert "fundamentals" in schemas
        assert "users" in schemas
        assert "content" in schemas
        assert "market_data" in schemas

        core_tables = set(inspector.get_table_names(schema="core"))
        assert "companies" in core_tables

        fund_tables = set(inspector.get_table_names(schema="fundamentals"))
        assert "annual" in fund_tables
        assert "quarterly" in fund_tables
        assert "shareholding_pattern" in fund_tables

        users_tables = set(inspector.get_table_names(schema="users"))
        assert "accounts" in users_tables
        assert "alerts" in users_tables

        # Clean up connection pools before drop
        engine.dispose()
    finally:
        try:
            cleanup_engine = create_engine(maint_url, isolation_level="AUTOCOMMIT")
            with cleanup_engine.connect() as conn:
                conn.execute(
                    text(
                        f"SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '{scratch_db}' AND pid <> pg_backend_pid();"
                    )
                )
                conn.execute(text(f"DROP DATABASE IF EXISTS {scratch_db} WITH (FORCE);"))
            cleanup_engine.dispose()
        except Exception:
            pass


