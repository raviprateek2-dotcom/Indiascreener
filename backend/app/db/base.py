"""
Shared declarative base. Prompt 2 adds the real schema models here (or in
modules imported by this file) — Alembic's autogenerate needs every model
imported somewhere reachable from `Base.metadata` to detect schema changes.
"""

from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    pass


# Prompt 2: import schema modules here once they exist, e.g.:
# from app.models import core, market_data, fundamentals, users, ops  # noqa
