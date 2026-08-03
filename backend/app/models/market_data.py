"""
market_data: price/technical/valuation time series and corporate actions.
Every time-series table gets a composite (symbol, date) index per
docs/BUILD_PLAN.md Prompt 2's key conventions.

Whether `/stock` and `/historical_data` return split-adjusted or raw
prices is an open question resolved in Prompt 3 (IndianAPI integration) —
`split_adjusted` on price_history exists so that answer has somewhere to
be recorded once it's known, not to imply it's already handled.
"""

from __future__ import annotations

import datetime as dt

from sqlalchemy import Date, ForeignKey, Index, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class PriceHistory(Base):
    __tablename__ = "price_history"
    __table_args__ = (
        Index("ix_price_history_symbol_date", "symbol", "date", unique=True),
        {"schema": "market_data"},
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    symbol: Mapped[str] = mapped_column(ForeignKey("core.companies.symbol"), nullable=False)
    date: Mapped[dt.date] = mapped_column(Date, nullable=False)
    open: Mapped[float | None] = mapped_column(Numeric(18, 4))
    high: Mapped[float | None] = mapped_column(Numeric(18, 4))
    low: Mapped[float | None] = mapped_column(Numeric(18, 4))
    close: Mapped[float | None] = mapped_column(Numeric(18, 4))
    volume: Mapped[int | None] = mapped_column()
    split_adjusted: Mapped[bool] = mapped_column(default=False)


class TechnicalIndicators(Base):
    __tablename__ = "technical_indicators"
    __table_args__ = (
        Index("ix_technical_indicators_symbol_date", "symbol", "date", unique=True),
        {"schema": "market_data"},
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    symbol: Mapped[str] = mapped_column(ForeignKey("core.companies.symbol"), nullable=False)
    date: Mapped[dt.date] = mapped_column(Date, nullable=False)
    sma_50: Mapped[float | None] = mapped_column(Numeric(18, 4))
    sma_200: Mapped[float | None] = mapped_column(Numeric(18, 4))
    rsi_14: Mapped[float | None] = mapped_column(Numeric(9, 4))
    macd: Mapped[float | None] = mapped_column(Numeric(18, 4))
    macd_signal: Mapped[float | None] = mapped_column(Numeric(18, 4))


class ValuationHistory(Base):
    __tablename__ = "valuation_history"
    __table_args__ = (
        Index("ix_valuation_history_symbol_date", "symbol", "date", unique=True),
        {"schema": "market_data"},
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    symbol: Mapped[str] = mapped_column(ForeignKey("core.companies.symbol"), nullable=False)
    date: Mapped[dt.date] = mapped_column(Date, nullable=False)
    pe: Mapped[float | None] = mapped_column(Numeric(12, 4))
    # No verified IndianAPI field for EV/EBITDA (no direct field, and
    # estimating it from net-debt + per-share EBITDA figures would be a
    # fabrication rather than a real number) — left null rather than
    # guessed at. See docs/PROMPT3_DATA_DICTIONARY.md.
    ev_ebitda: Mapped[float | None] = mapped_column(Numeric(12, 4))
    ptb: Mapped[float | None] = mapped_column(Numeric(12, 4))
    # Added for Prompt 4 (screening needs a market-cap filter) — real
    # field confirmed at /stock's keyMetrics.priceandVolume.marketCap.
    market_cap: Mapped[float | None] = mapped_column(Numeric(20, 2))


class CorporateAction(Base):
    __tablename__ = "corporate_actions"
    __table_args__ = (
        Index("ix_corporate_actions_symbol_date", "symbol", "action_date"),
        {"schema": "market_data"},
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    symbol: Mapped[str] = mapped_column(ForeignKey("core.companies.symbol"), nullable=False)
    action_date: Mapped[dt.date] = mapped_column(Date, nullable=False)
    type: Mapped[str] = mapped_column(String(32), nullable=False)
    ratio_or_amount: Mapped[str | None] = mapped_column(String(64))


class IndexHistory(Base):
    """
    Whether IndianAPI actually provides genuine index-level data at all is
    an open question for Prompt 3 — this table exists to receive that data
    if a real source is found, per BUILD_PLAN.md's note on this table.
    """

    __tablename__ = "index_history"
    __table_args__ = (
        Index("ix_index_history_name_date", "index_name", "date", unique=True),
        {"schema": "market_data"},
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    index_name: Mapped[str] = mapped_column(String(64), nullable=False)
    date: Mapped[dt.date] = mapped_column(Date, nullable=False)
    close: Mapped[float | None] = mapped_column(Numeric(18, 4))
