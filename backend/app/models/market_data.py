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

from sqlalchemy import BigInteger, Date, ForeignKey, Index, Numeric, String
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
    volume: Mapped[int | None] = mapped_column(BigInteger)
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

    # Prompt 17 Slice A -- see app/services/indianapi/technicals.py's
    # module docstring for each formula and why ATR/ADX aren't here.
    ema_20: Mapped[float | None] = mapped_column(Numeric(18, 4))
    ema_50: Mapped[float | None] = mapped_column(Numeric(18, 4))
    ema_200: Mapped[float | None] = mapped_column(Numeric(18, 4))
    bollinger_pct_b: Mapped[float | None] = mapped_column(Numeric(9, 4))
    obv: Mapped[float | None] = mapped_column(Numeric(20, 0))
    volatility_20d: Mapped[float | None] = mapped_column(Numeric(9, 4))
    volume_ratio: Mapped[float | None] = mapped_column(Numeric(9, 4))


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


class DividendRecord(Base):
    """
    Clean, numeric per-share dividend records for yield calculations —
    deliberately separate from CorporateAction, and fed from a different
    source. Prompt 5 needed a numeric per-share rupee amount to compute
    dividend yield; the only other ingested dividend data
    (CorporateAction rows of type="dividend", from /corporate_actions)
    stores a percent-of-face-value string (e.g. "600%"), and real
    verification (scripts/verify_dividend_data.py, against BAJFINANCE and
    ITC) showed that table can split one announcement across multiple
    same-date rows that must be summed to get the true total — a real
    double-counting risk — while also needing face value (not ingested
    anywhere) to convert a percentage into rupees.

    /stock's embedded `stockCorporateActionData.dividend[]` field sidesteps
    both problems: each entry already carries a direct rupee-per-share
    `value` (confirmed real via the same verification script) with no
    face-value conversion needed, and (per the same real data) one entry
    already represents one full announcement, not a split component.
    Traded off against depth (CorporateAction's /corporate_actions source
    goes back further) since depth doesn't matter for a trailing-12-month
    yield calculation.
    """

    __tablename__ = "dividend_records"
    __table_args__ = (
        Index("ix_dividend_records_symbol_ex_date", "symbol", "ex_date"),
        {"schema": "market_data"},
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    symbol: Mapped[str] = mapped_column(ForeignKey("core.companies.symbol"), nullable=False)
    ex_date: Mapped[dt.date] = mapped_column(Date, nullable=False)
    amount_per_share: Mapped[float] = mapped_column(Numeric(12, 4), nullable=False)
    # "Final" | "Interim" | "Special" -- real observed values from
    # /stock's interimOrFinal field (see scripts/verify_dividend_data.py).
    dividend_type: Mapped[str | None] = mapped_column(String(32))


class IndexHistory(Base):
    """
    Resolved in Prompt 3 (docs/PROMPT3_DATA_DICTIONARY.md): IndianAPI has
    no Nifty index-level benchmark endpoint of any kind. No ingestion
    code writes to this table and none is planned — a synthetic benchmark
    computed from already-ingested constituent stocks was chosen instead
    of a real index series (see PROJECT_STATUS.md, Prompt 3 session).

    Left in the schema rather than dropped, in case IndianAPI adds a real
    index endpoint later, but currently and intentionally empty. Per
    BUILD_PLAN.md Prompt 5's own instruction ("if not [a genuine
    index-level source], don't fake it with a proxy — omit the feature
    and note why"), no page should read from this table expecting data.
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
