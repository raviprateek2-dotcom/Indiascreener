from logging.config import fileConfig

from sqlalchemy import engine_from_config, pool

from alembic import context
from app.core.config import settings
from app.db.base import Base

config = context.config
# Only fall back to settings.database_url when no explicit URL has been
# provided.  alembic.ini intentionally omits sqlalchemy.url so that the
# live connection string is never stored in version control; tests that
# need a scratch database set it via alembic_cfg.set_main_option() before
# calling command.upgrade/downgrade — this guard ensures env.py respects
# that instead of blindly overwriting it with the live URL.
if not config.get_main_option("sqlalchemy.url"):
    config.set_main_option("sqlalchemy.url", settings.database_url)

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        # Required so autogenerate detects tables in non-"public" schemas
        # (core, market_data, fundamentals, content, funds, market_pulse,
        # users, portfolio, ops) — see Prompt 2's schema-as-namespace design.
        include_schemas=True,
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            include_schemas=True,
        )
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
