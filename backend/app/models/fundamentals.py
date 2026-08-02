"""fundamentals: reported financials and shareholding, per BUILD_PLAN.md Prompt 2."""

from __future__ import annotations

import datetime as dt

from sqlalchemy import Date, ForeignKey, Index, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Annual(Base):
    __tablename__ = "annual"
    __table_args__ = (
        Index("ix_fundamentals_annual_symbol_fy", "symbol", "fiscal_year", unique=True),
        {"schema": "fundamentals"},
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    symbol: Mapped[str] = mapped_column(ForeignKey("core.companies.symbol"), nullable=False)
    fiscal_year: Mapped[str] = mapped_column(String(9), nullable=False)  # e.g. "2024-2025"
    reported_date: Mapped[dt.date | None] = mapped_column(Date)
    basis: Mapped[str] = mapped_column(String(16), nullable=False)  # consolidated | standalone
    revenue: Mapped[float | None] = mapped_column(Numeric(20, 2))
    net_profit: Mapped[float | None] = mapped_column(Numeric(20, 2))
    eps: Mapped[float | None] = mapped_column(Numeric(12, 4))
    roe: Mapped[float | None] = mapped_column(Numeric(9, 4))
    roce: Mapped[float | None] = mapped_column(Numeric(9, 4))
    debt_to_equity: Mapped[float | None] = mapped_column(Numeric(9, 4))
    net_margin: Mapped[float | None] = mapped_column(Numeric(9, 4))
    asset_turnover: Mapped[float | None] = mapped_column(Numeric(9, 4))
    equity_multiplier: Mapped[float | None] = mapped_column(Numeric(9, 4))


class Quarterly(Base):
    __tablename__ = "quarterly"
    __table_args__ = (
        Index("ix_fundamentals_quarterly_symbol_q", "symbol", "quarter", unique=True),
        {"schema": "fundamentals"},
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    symbol: Mapped[str] = mapped_column(ForeignKey("core.companies.symbol"), nullable=False)
    quarter: Mapped[str] = mapped_column(String(8), nullable=False)  # e.g. "Q1FY25"
    reported_date: Mapped[dt.date | None] = mapped_column(Date)
    basis: Mapped[str] = mapped_column(String(16), nullable=False)
    revenue: Mapped[float | None] = mapped_column(Numeric(20, 2))
    net_profit: Mapped[float | None] = mapped_column(Numeric(20, 2))
    eps: Mapped[float | None] = mapped_column(Numeric(12, 4))


class ShareholdingPattern(Base):
    __tablename__ = "shareholding_pattern"
    __table_args__ = (
        Index("ix_shareholding_pattern_symbol_date", "symbol", "as_of_date", unique=True),
        {"schema": "fundamentals"},
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    symbol: Mapped[str] = mapped_column(ForeignKey("core.companies.symbol"), nullable=False)
    as_of_date: Mapped[dt.date] = mapped_column(Date, nullable=False)
    promoter_pct: Mapped[float | None] = mapped_column(Numeric(6, 3))
    promoter_pledge_pct: Mapped[float | None] = mapped_column(Numeric(6, 3))
    fii_pct: Mapped[float | None] = mapped_column(Numeric(6, 3))
    dii_pct: Mapped[float | None] = mapped_column(Numeric(6, 3))
    public_pct: Mapped[float | None] = mapped_column(Numeric(6, 3))
