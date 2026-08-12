"""funds: mutual fund reference data, NAV history, and returns."""

from __future__ import annotations

import datetime as dt

from sqlalchemy import ForeignKey, Index, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class MutualFund(Base):
    __tablename__ = "mutual_funds"
    __table_args__ = {"schema": "funds"}

    id: Mapped[int] = mapped_column(primary_key=True)
    scheme_name: Mapped[str] = mapped_column(String(255), nullable=False)
    isin: Mapped[str | None] = mapped_column(String(16), unique=True)
    scheme_type: Mapped[str | None] = mapped_column(String(64))
    # Real /mutual_fund_search categoryId values are non-numeric codes
    # (e.g. "MFCAT002", live-tested) -- was modeled as Integer, which
    # could never have held a real value; fixed via migration
    # c5f8b2d61a7e (safe: this column had been NULL for every row).
    category_id: Mapped[str | None] = mapped_column(String(32))


class NavHistory(Base):
    __tablename__ = "nav_history"
    __table_args__ = (
        Index("ix_nav_history_fund_date", "fund_id", "date", unique=True),
        {"schema": "funds"},
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    fund_id: Mapped[int] = mapped_column(ForeignKey("funds.mutual_funds.id"), nullable=False)
    date: Mapped[dt.date] = mapped_column(nullable=False)
    nav: Mapped[float] = mapped_column(Numeric(12, 4), nullable=False)


class Returns(Base):
    __tablename__ = "returns"
    __table_args__ = (
        Index("ix_returns_fund_asof", "fund_id", "as_of_date", unique=True),
        {"schema": "funds"},
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    fund_id: Mapped[int] = mapped_column(ForeignKey("funds.mutual_funds.id"), nullable=False)
    as_of_date: Mapped[dt.date] = mapped_column(nullable=False)
    # "This is a backward-looking performance classification, not a
    # recommendation" — the label enforcing that lives in the frontend
    # wherever star_rating is rendered (Prompt 6), not in this schema.
    return_1m: Mapped[float | None] = mapped_column(Numeric(9, 4))
    return_3m: Mapped[float | None] = mapped_column(Numeric(9, 4))
    return_6m: Mapped[float | None] = mapped_column(Numeric(9, 4))
    return_1y: Mapped[float | None] = mapped_column(Numeric(9, 4))
    return_3y: Mapped[float | None] = mapped_column(Numeric(9, 4))
    return_5y: Mapped[float | None] = mapped_column(Numeric(9, 4))
    star_rating: Mapped[int | None] = mapped_column()
    # Both real /mutual_funds fields (asset_size, percentage_change),
    # parsed since parse_mutual_fund_item was written but never
    # persisted until migration d8a4c17e9f6b -- point-in-time figures
    # tied to as_of_date, same shape as every column above.
    asset_size: Mapped[float | None] = mapped_column(Numeric(18, 2))
    day_change_pct: Mapped[float | None] = mapped_column(Numeric(9, 4))
