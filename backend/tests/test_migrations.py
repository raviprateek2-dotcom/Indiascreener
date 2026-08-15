import os
import re

import pytest
from sqlalchemy import create_engine, text

from alembic import command
from alembic.config import Config
from app.core.config import settings


def _direct_postgres_url(db_name: str) -> str:
    """Derive a direct-to-Postgres URL, bypassing PgBouncer.

    The app's DATABASE_URL goes through PgBouncer (pgbouncer:5432) which
    can't CREATE DATABASE.  Replace the host with the real Postgres
    container (postgres:5432) for maintenance operations.
    """
    url = settings.database_url
    url = re.sub(r"@pgbouncer:", "@postgres:", url)
    return url.rsplit("/", 1)[0] + f"/{db_name}"


def test_migrations_up_and_down():
    """
    Test that Alembic migrations can upgrade to head and downgrade to base.

    Uses a dedicated scratch database (suffixed _migration_test) so the
    round-trip never touches the live database's data.
    """
    scratch_db = "indiscreener_migration_test"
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
        command.upgrade(alembic_cfg, "head")
        command.downgrade(alembic_cfg, "base")
        command.upgrade(alembic_cfg, "head")
    except Exception as e:
        pytest.fail(f"Migration test failed: {e}")
    finally:
        cleanup_engine = create_engine(maint_url, isolation_level="AUTOCOMMIT")
        with cleanup_engine.connect() as conn:
            conn.execute(text(f"DROP DATABASE IF EXISTS {scratch_db}"))
        cleanup_engine.dispose()


def test_alembic_heads_is_single():
    """Ensure there is exactly one head (no diverging branches)."""
    backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    alembic_ini_path = os.path.join(backend_dir, "alembic.ini")

    if not os.path.exists(alembic_ini_path):
        pytest.skip(f"alembic.ini not found at {alembic_ini_path}")

    alembic_cfg = Config(alembic_ini_path)

    script_location = alembic_cfg.get_main_option("script_location")
    if script_location:
        alembic_cfg.set_main_option("script_location", os.path.join(backend_dir, script_location))

    from alembic.script import ScriptDirectory

    script_dir = ScriptDirectory.from_config(alembic_cfg)
    heads = script_dir.get_heads()
    assert len(heads) == 1, f"Expected 1 head, got {len(heads)}: {heads}"
