"""market_pulse: cached snapshots for trending/shockers/most-active/etc., and commodities."""

from __future__ import annotations

import datetime as dt

from sqlalchemy import DateTime, Numeric, String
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
