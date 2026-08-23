"""
Shared declarative base. Prompt 2 adds the real schema models here (or in
modules imported by this file) — Alembic's autogenerate needs every model
imported somewhere reachable from `Base.metadata` to detect schema changes.
"""

from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    pass


# Imported for its side effect: pulling every model module into
# Base.metadata so Alembic's autogenerate (and `Base.metadata.create_all`
# in tests) sees the full schema. Import placed at the bottom to avoid a
# circular import (app.models.* imports Base from this module).
from app.models import (  # noqa: E402,F401
    content,
    core,
    fundamentals,
    funds,
    market_data,
    market_pulse,
    ops,
    payments,
    portfolio,
    users,
)
