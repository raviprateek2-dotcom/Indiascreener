"""
core: the company reference data every other schema hangs off of.
`symbol` is the natural key used throughout the rest of the schema —
see CLAUDE.md / docs/BUILD_PLAN.md Prompt 2.
"""

from __future__ import annotations

import datetime as dt

from sqlalchemy import Date, ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Company(Base):
    __tablename__ = "companies"
    __table_args__ = {"schema": "core"}

    symbol: Mapped[str] = mapped_column(String(32), primary_key=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    sector: Mapped[str | None] = mapped_column(String(128))
    industry: Mapped[str | None] = mapped_column(String(128))
    exchange_bse: Mapped[str | None] = mapped_column(String(16))
    exchange_nse: Mapped[str | None] = mapped_column(String(16))
    listing_date: Mapped[dt.date | None] = mapped_column(Date)
    ticker_id: Mapped[str | None] = mapped_column(String(16))


class IndexMembership(Base):
    __tablename__ = "index_membership"
    __table_args__ = (
        Index("ix_index_membership_symbol_index", "symbol", "index_name"),
        {"schema": "core"},
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    symbol: Mapped[str] = mapped_column(ForeignKey("core.companies.symbol"), nullable=False)
    index_name: Mapped[str] = mapped_column(String(64), nullable=False)
    effective_from: Mapped[dt.date] = mapped_column(Date, nullable=False)
    effective_to: Mapped[dt.date | None] = mapped_column(Date)
