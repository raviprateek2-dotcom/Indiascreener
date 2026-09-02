#!/usr/bin/env python3
"""
Pre-Release Database Migration Staging Health Gate (Horizon 5.4)

Verifies:
1. Single Alembic head consistency (zero diverging migration branches).
2. Clean database migration upgrade to HEAD.
3. Clean database migration downgrade to BASE (rollback verification).
4. Clean re-upgrade back to HEAD (replay idempotency).
5. Critical schema invariants & table existence sanity checks.

Usage:
    python scripts/verify_migrations.py
    # or inside Docker container:
    docker exec fp-backend-1 python scripts/verify_migrations.py
"""

import os
import re
import sys
import logging
from sqlalchemy import create_engine, text, inspect
from alembic import command
from alembic.config import Config
from alembic.script import ScriptDirectory

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("migration_health_gate")


def _get_direct_postgres_url(db_name: str) -> str:
    """Derive direct PostgreSQL connection URL, bypassing PgBouncer if present."""
    from app.core.config import settings

    url = settings.database_url
    url = re.sub(r"@pgbouncer:", "@postgres:", url)
    return url.rsplit("/", 1)[0] + f"/{db_name}"


def verify_alembic_heads(alembic_cfg: Config) -> str:
    """Verify there is exactly one Alembic head (no branch divergence)."""
    logger.info("Checking Alembic migration head divergence...")
    script_dir = ScriptDirectory.from_config(alembic_cfg)
    heads = script_dir.get_heads()
    if len(heads) != 1:
        raise RuntimeError(f"Alembic heads check failed! Expected exactly 1 head, found {len(heads)}: {heads}")
    head_rev = heads[0]
    logger.info("Alembic head is unique: %s", head_rev)
    return head_rev


def verify_up_down_cycle(alembic_cfg: Config, scratch_db: str, scratch_url: str, maint_url: str):
    """Execute complete upgrade -> downgrade -> upgrade cycle on a dedicated scratch DB."""
    logger.info("Creating scratch database '%s' for migration verification...", scratch_db)
    maint_engine = create_engine(maint_url, isolation_level="AUTOCOMMIT")
    with maint_engine.connect() as conn:
        conn.execute(text(f"DROP DATABASE IF EXISTS {scratch_db}"))
        conn.execute(text(f"CREATE DATABASE {scratch_db}"))
    maint_engine.dispose()

    alembic_cfg.set_main_option("sqlalchemy.url", scratch_url)

    try:
        # 1. Upgrade to head
        logger.info("Step 1/3: Upgrading scratch DB to HEAD...")
        command.upgrade(alembic_cfg, "head")

        # 2. Downgrade to base
        logger.info("Step 2/3: Downgrading scratch DB to BASE (testing rollbacks)...")
        command.downgrade(alembic_cfg, "base")

        # 3. Re-upgrade to head
        logger.info("Step 3/3: Re-upgrading scratch DB to HEAD (testing replay idempotency)...")
        command.upgrade(alembic_cfg, "head")

        # 4. Table existence verification across logical schemas
        logger.info("Verifying critical tables in migrated schema...")
        engine = create_engine(scratch_url)
        inspector = inspect(engine)

        all_tables_by_schema: dict[str, set[str]] = {}
        for schema in inspector.get_schema_names():
            all_tables_by_schema[schema] = set(inspector.get_table_names(schema=schema))

        required_tables_by_schema = {
            "core": {"companies"},
            "market_data": {"index_history"},
            "fundamentals": {"annual", "quarterly", "valuation_history"},
            "users": {"accounts", "watchlists", "alerts"},
            "content": {"glossary_terms", "learn_articles"},
            "portfolio": {"transactions"},
        }

        for schema, required_tables in required_tables_by_schema.items():
            actual = all_tables_by_schema.get(schema, set())
            missing = required_tables - actual
            if missing:
                raise RuntimeError(f"Schema verification failed for schema '{schema}'! Missing tables: {missing}")

        total_verified = sum(len(tables) for tables in required_tables_by_schema.values())
        logger.info("Schema verification passed! All %d core tables across %d logical schemas verified cleanly.", total_verified, len(required_tables_by_schema))
        engine.dispose()

    finally:
        logger.info("Cleaning up scratch database '%s'...", scratch_db)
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
        except Exception as cleanup_err:
            logger.warning("Cleanup warning for scratch DB: %s", cleanup_err)




def main():
    logger.info("=== Starting Pre-Release Database Migration Staging Health Gate ===")
    backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    alembic_ini_path = os.path.join(backend_dir, "alembic.ini")

    if not os.path.exists(alembic_ini_path):
        logger.error("alembic.ini not found at %s", alembic_ini_path)
        sys.exit(1)

    alembic_cfg = Config(alembic_ini_path)
    script_location = alembic_cfg.get_main_option("script_location")
    if script_location:
        alembic_cfg.set_main_option("script_location", os.path.join(backend_dir, script_location))

    try:
        # Step 1: Check single head
        head_rev = verify_alembic_heads(alembic_cfg)

        # Step 2: Full upgrade / downgrade / re-upgrade cycle
        scratch_db = "indiscreener_staging_gate_scratch"
        scratch_url = _get_direct_postgres_url(scratch_db)
        maint_url = _get_direct_postgres_url("postgres")
        verify_up_down_cycle(alembic_cfg, scratch_db, scratch_url, maint_url)

        logger.info("=== ALL DATABASE MIGRATION STAGING HEALTH GATES PASSED (Head: %s) ===", head_rev)
    except Exception as exc:
        logger.error("Migration Health Gate FAILED: %s", exc, exc_info=True)
        sys.exit(1)


if __name__ == "__main__":
    main()
