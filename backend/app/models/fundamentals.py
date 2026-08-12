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
    # Added for Prompt 5 (quarterly financial trend chart needs Operating
    # Profit/OPM%, not just revenue/net_profit/eps) -- OperatingIncome was
    # already being fetched from /stock's stockFinancialMap for the ROCE
    # calc (see parsers.py::parse_stock_financials) but never persisted.
    # No new API call, just capturing more of an already-fetched response.
    operating_profit: Mapped[float | None] = mapped_column(Numeric(20, 2))
    opm_pct: Mapped[float | None] = mapped_column(Numeric(9, 4))

    # Added for Prompt 17 Slice A -- same reasoning as operating_profit
    # above: all confirmed present in /stock's stockFinancialMap.{INC,
    # BAL,CAS} (see migration 905a6386eb00 for the raw-field mapping and
    # the real per-sector spot-check). Nullable throughout: several are
    # legitimately absent for banks/NBFCs, not a data-quality gap.
    gross_profit: Mapped[float | None] = mapped_column(Numeric(20, 2))
    cost_of_revenue: Mapped[float | None] = mapped_column(Numeric(20, 2))
    depreciation_amortization: Mapped[float | None] = mapped_column(Numeric(20, 2))
    interest_expense: Mapped[float | None] = mapped_column(Numeric(20, 2))
    income_tax_expense: Mapped[float | None] = mapped_column(Numeric(20, 2))
    income_before_tax: Mapped[float | None] = mapped_column(Numeric(20, 2))
    total_assets: Mapped[float | None] = mapped_column(Numeric(20, 2))
    total_equity: Mapped[float | None] = mapped_column(Numeric(20, 2))
    total_debt: Mapped[float | None] = mapped_column(Numeric(20, 2))
    cash: Mapped[float | None] = mapped_column(Numeric(20, 2))
    total_current_assets: Mapped[float | None] = mapped_column(Numeric(20, 2))
    total_current_liabilities: Mapped[float | None] = mapped_column(Numeric(20, 2))
    total_inventory: Mapped[float | None] = mapped_column(Numeric(20, 2))
    accounts_receivable: Mapped[float | None] = mapped_column(Numeric(20, 2))
    accounts_payable: Mapped[float | None] = mapped_column(Numeric(20, 2))
    net_ppe: Mapped[float | None] = mapped_column(Numeric(20, 2))
    operating_cash_flow: Mapped[float | None] = mapped_column(Numeric(20, 2))
    capital_expenditures: Mapped[float | None] = mapped_column(Numeric(20, 2))
    ebitda: Mapped[float | None] = mapped_column(Numeric(20, 2))
    fcf: Mapped[float | None] = mapped_column(Numeric(20, 2))
    # For the academic composites (Piotroski/Altman/Graham) -- see
    # migration 76cdab6223dc.
    shares_outstanding: Mapped[float | None] = mapped_column(Numeric(20, 2))
    retained_earnings: Mapped[float | None] = mapped_column(Numeric(20, 2))
    total_liabilities: Mapped[float | None] = mapped_column(Numeric(20, 2))

    # Derived ratios -- computed once in the parser at ingestion time,
    # same established pattern as net_margin/asset_turnover/
    # equity_multiplier above (parser-computed, not query-time-computed).
    gross_margin: Mapped[float | None] = mapped_column(Numeric(9, 4))
    ebitda_margin: Mapped[float | None] = mapped_column(Numeric(9, 4))
    current_ratio: Mapped[float | None] = mapped_column(Numeric(9, 4))
    quick_ratio: Mapped[float | None] = mapped_column(Numeric(9, 4))
    inventory_days: Mapped[float | None] = mapped_column(Numeric(9, 4))
    receivable_days: Mapped[float | None] = mapped_column(Numeric(9, 4))
    payable_days: Mapped[float | None] = mapped_column(Numeric(9, 4))
    cash_conversion_cycle: Mapped[float | None] = mapped_column(Numeric(9, 4))
    fixed_asset_turnover: Mapped[float | None] = mapped_column(Numeric(9, 4))
    interest_coverage: Mapped[float | None] = mapped_column(Numeric(9, 4))
    net_debt_to_ebitda: Mapped[float | None] = mapped_column(Numeric(9, 4))
    roa: Mapped[float | None] = mapped_column(Numeric(9, 4))
    roic: Mapped[float | None] = mapped_column(Numeric(9, 4))
    ocf_to_net_profit: Mapped[float | None] = mapped_column(Numeric(9, 4))
    fcf_capex_intensity: Mapped[float | None] = mapped_column(Numeric(9, 4))

    # From IndianAPI's /historical_stats (stats=ratios) -- the one
    # metric among that endpoint's ratio set with no existing column;
    # see migration 9f2c6b418d3a. Only ever written by
    # ingest_annual_ratios_weekly, never by the /stock-derived
    # computation above.
    working_capital_days: Mapped[float | None] = mapped_column(Numeric(9, 4))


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
    # See Annual.operating_profit/opm_pct above -- same reasoning.
    operating_profit: Mapped[float | None] = mapped_column(Numeric(20, 2))
    opm_pct: Mapped[float | None] = mapped_column(Numeric(9, 4))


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
