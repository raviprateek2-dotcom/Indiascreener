"""market_pulse: cached snapshots for trending/shockers/most-active/etc., and commodities."""

from __future__ import annotations

import datetime as dt

from sqlalchemy import Date, DateTime, Numeric, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class SnapshotCache(Base):
    __tablename__ = "snapshot_cache"
    __table_args__ = {"schema": "market_pulse"}

    id: Mapped[int] = mapped_column(primary_key=True)
    # trending | shockers | most_active_bse | most_active_nse | 52wk_hilo
    type: Mapped[str] = mapped_column(String(32), nullable=False, unique=True)
    data_json: Mapped[dict] = mapped_column(JSONB, nullable=False)
    refreshed_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class Commodity(Base):
    __tablename__ = "commodities"
    __table_args__ = {"schema": "market_pulse"}

    id: Mapped[int] = mapped_column(primary_key=True)
    commodity_symbol: Mapped[str] = mapped_column(String(32), nullable=False)
    timestamp: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    price: Mapped[float | None] = mapped_column(Numeric(18, 4))
    volume: Mapped[int | None] = mapped_column()
    # Distinguishes multiple futures contracts sharing one
    # commodity_symbol within a single ingestion run (see migration
    # b3e7a1f92c4d) -- without it, build_commodities() has no way to
    # tell same-symbol rows apart.
    expiry_date: Mapped[dt.date | None] = mapped_column(Date)
