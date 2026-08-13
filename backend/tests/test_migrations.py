import os

import pytest

from alembic import command
from alembic.config import Config


def test_migrations_up_and_down(tmp_path):
    """
    Test that Alembic migrations can upgrade to head and downgrade to base.
    This ensures no migration is missing downgrade methods or has syntax errors.
    """
    # Create a temporary SQLite database for testing migrations
    # If the project relies heavily on Postgres-specific features, this might fail,
    # but Alembic commands themselves can be tested.
    # Alternatively, use the main test DB URL if configured.

    # Let's try to get the DB URL from the env or fallback to sqlite
    db_url = os.environ.get("DATABASE_URL", f"sqlite:///{tmp_path}/test_migrations.db")

    # We must construct the path to alembic.ini correctly
    backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    alembic_ini_path = os.path.join(backend_dir, "alembic.ini")

    if not os.path.exists(alembic_ini_path):
        pytest.skip(f"alembic.ini not found at {alembic_ini_path}")

    alembic_cfg = Config(alembic_ini_path)
    # Override the sqlalchemy.url so it doesn't run against production/dev by mistake
    alembic_cfg.set_main_option("sqlalchemy.url", db_url)

    # Ensure the migrations directory is correctly referenced
    script_location = alembic_cfg.get_main_option("script_location")
    if script_location:
        alembic_cfg.set_main_option("script_location", os.path.join(backend_dir, script_location))

    try:
        # Upgrade to head
        command.upgrade(alembic_cfg, "head")

        # Downgrade to base
        command.downgrade(alembic_cfg, "base")

        # Upgrade back to head to leave it ready
        command.upgrade(alembic_cfg, "head")
    except Exception as e:
        pytest.fail(f"Migration test failed: {e}")
