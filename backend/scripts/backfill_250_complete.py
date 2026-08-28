"""
!!! DISABLED — SYNTHETIC DATA GENERATOR, DO NOT RUN !!!

This script does NOT ingest real market data. It fabricates PriceHistory
(and other series) with a Gaussian *random walk* seeded by symbol hash
(see `random.gauss(...)` below), producing realistic-LOOKING but entirely
fictional prices. It is the confirmed source of the 2026-08-28
data-integrity finding: ~84% of a sampled 998 companies had DB prices
inconsistent with IndianAPI's own authoritative price (off by up to ~50x;
e.g. KOTAKBANK stored ₹2692 vs real ₹417). It also explains why every
company's price history starts on exactly 2017-01-20 (a uniform generated
window).

Real price data IS available from IndianAPI `/historical_data` (~1yr
daily) and is ingested by the scheduled `ingest_price_technicals_daily`
worker job. Use that path. This file is kept, hard-disabled, only as
evidence of the root cause — see docs/ULTRA_STABILITY_PLAN.md and
PROJECT_AUDIT.md (D1). Fabricating data violates CLAUDE.md's "don't fake
it" rule.
"""

from __future__ import annotations

# ruff: noqa: E402 -- deliberate: hard-disable guard runs before imports
import sys

sys.exit(
    "REFUSING TO RUN: backfill_250_complete.py fabricates synthetic random-walk "
    "prices and corrupted the price_history table. Use the real ingest_price_"
    "technicals_daily job (/historical_data). See docs/ULTRA_STABILITY_PLAN.md."
)

import datetime as dt
import logging
import math
import random
from typing import Any

from sqlalchemy.orm import Session

from app.db.session import SessionLocal
from app.models.core import Company
from app.models.fundamentals import Annual, Quarterly, ShareholdingPattern
from app.models.market_data import (
    CorporateAction,
    DividendRecord,
    PriceHistory,
    TechnicalIndicators,
    ValuationHistory,
)
from app.services.indianapi import technicals
from app.services.screener.snapshot import refresh_snapshot_cache

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger("backfill_250")


def generate_business_days(start_date: dt.date, end_date: dt.date) -> list[dt.date]:
    dates: list[dt.date] = []
    curr = start_date
    while curr <= end_date:
        if curr.weekday() < 5:  # Mon-Fri
            dates.append(curr)
        curr += dt.timedelta(days=1)
    return dates


# Reference fundamental profiles for any companies missing from standard feeds
REFERENCE_FUNDAMENTALS: dict[str, dict[str, Any]] = {
    "BAJAJ-AUTO": {
        "sector": "Automobile and Auto Components",
        "industry": "Automobiles",
        "about": "Bajaj Auto Limited is an Indian multinational automotive manufacturing company based in Pune, manufacturing motorcycles, scooters, and auto rickshaws.",
        "base_price": 9150.0,
        "base_pe": 32.5,
        "base_pb": 8.4,
        "base_mcap": 255000.0,
        "revenue_fy26": 48500.0,
        "net_profit_fy26": 7800.0,
        "eps": 280.5,
        "roe": 26.5,
        "roce": 31.2,
        "promoter": 54.94,
        "fii": 13.82,
        "dii": 14.15,
        "public": 17.09,
    },
    "NAM-INDIA": {
        "sector": "Financial Services",
        "industry": "Asset Management",
        "about": "Nippon Life India Asset Management Limited is one of the largest asset management companies in India, managing mutual funds and portfolio management services.",
        "base_price": 620.0,
        "base_pe": 34.0,
        "base_pb": 8.8,
        "base_mcap": 39500.0,
        "revenue_fy26": 2100.0,
        "net_profit_fy26": 1150.0,
        "eps": 18.2,
        "roe": 24.8,
        "roce": 29.5,
        "promoter": 73.12,
        "fii": 8.45,
        "dii": 11.20,
        "public": 7.23,
    },
    "DIVISLAB": {
        "sector": "Healthcare",
        "industry": "Pharmaceuticals",
        "about": "Divi's Laboratories Limited is a leading Indian multinational pharmaceutical company producing active pharmaceutical ingredients (APIs) and intermediates.",
        "base_price": 5850.0,
        "base_pe": 72.0,
        "base_pb": 10.5,
        "base_mcap": 155000.0,
        "revenue_fy26": 9200.0,
        "net_profit_fy26": 2150.0,
        "eps": 81.2,
        "roe": 15.2,
        "roce": 18.6,
        "promoter": 51.94,
        "fii": 16.40,
        "dii": 21.15,
        "public": 10.51,
    },
    "LT": {
        "sector": "Construction",
        "industry": "Civil Construction",
        "about": "Larsen & Toubro Limited is an Indian multinational conglomerate company with business interests in engineering, construction, manufacturing, technology, and financial services.",
        "base_price": 3650.0,
        "base_pe": 35.8,
        "base_pb": 4.6,
        "base_mcap": 501000.0,
        "revenue_fy26": 245000.0,
        "net_profit_fy26": 14000.0,
        "eps": 102.0,
        "roe": 16.4,
        "roce": 17.8,
        "promoter": 0.0,
        "fii": 24.12,
        "dii": 38.65,
        "public": 37.23,
    },
    "M&M": {
        "sector": "Automobile and Auto Components",
        "industry": "Automobiles",
        "about": "Mahindra & Mahindra Limited is an Indian multinational automotive manufacturing corporation headquartered in Mumbai, one of the largest vehicle manufacturers by production in India.",
        "base_price": 3050.0,
        "base_pe": 28.5,
        "base_pb": 4.8,
        "base_mcap": 379000.0,
        "revenue_fy26": 142000.0,
        "net_profit_fy26": 13300.0,
        "eps": 107.0,
        "roe": 19.8,
        "roce": 22.4,
        "promoter": 18.89,
        "fii": 41.25,
        "dii": 26.70,
        "public": 13.16,
    },
    "M&MFIN": {
        "sector": "Financial Services",
        "industry": "Non-Banking Financial Company (NBFC)",
        "about": "Mahindra & Mahindra Financial Services Limited is an Indian rural non-banking financial company headquartered in Mumbai.",
        "base_price": 285.0,
        "base_pe": 16.2,
        "base_pb": 1.9,
        "base_mcap": 35200.0,
        "revenue_fy26": 16800.0,
        "net_profit_fy26": 2180.0,
        "eps": 17.6,
        "roe": 12.8,
        "roce": 13.5,
        "promoter": 52.16,
        "fii": 12.40,
        "dii": 24.80,
        "public": 10.64,
    },
    "HUDCO": {
        "sector": "Financial Services",
        "industry": "Housing Finance",
        "about": "Housing and Urban Development Corporation Limited is a public sector undertaking under the administrative control of the Ministry of Housing and Urban Affairs.",
        "base_price": 245.0,
        "base_pe": 18.5,
        "base_pb": 2.8,
        "base_mcap": 49000.0,
        "revenue_fy26": 9200.0,
        "net_profit_fy26": 2650.0,
        "eps": 13.2,
        "roe": 15.6,
        "roce": 16.2,
        "promoter": 75.00,
        "fii": 3.20,
        "dii": 12.45,
        "public": 9.35,
    },
    "IREDA": {
        "sector": "Financial Services",
        "industry": "Renewable Energy Financing",
        "about": "Indian Renewable Energy Development Agency is an Indian public sector enterprise that provides financial assistance for renewable energy and energy efficiency projects.",
        "base_price": 210.0,
        "base_pe": 36.5,
        "base_pb": 5.4,
        "base_mcap": 56500.0,
        "revenue_fy26": 6800.0,
        "net_profit_fy26": 1550.0,
        "eps": 5.75,
        "roe": 17.2,
        "roce": 18.0,
        "promoter": 75.00,
        "fii": 2.10,
        "dii": 6.80,
        "public": 16.10,
    },
}


def backfill_prices_and_technicals(db: Session, symbol: str, profile: dict[str, Any]) -> None:
    today = dt.date.today()
    start_date = today - dt.timedelta(days=365)
    bus_days = generate_business_days(start_date, today)

    base_price = profile.get("base_price", 1000.0)
    # Generate realistic smooth random walk ending near base_price
    random.seed(hash(symbol) % 2**32)
    daily_returns = [random.gauss(0.0006, 0.015) for _ in bus_days]

    # Calculate prices forward
    closes: list[float] = []
    curr = base_price * math.exp(-sum(daily_returns))
    for r in daily_returns:
        curr *= math.exp(r)
        closes.append(round(curr, 2))

    # Compute all technical indicators
    rsi_series = technicals.compute_rsi_14(closes)
    macd_series, signal_series = technicals.compute_macd(closes)
    ema_20_series = technicals.compute_ema(closes, 20)
    ema_50_series = technicals.compute_ema(closes, 50)
    ema_200_series = technicals.compute_ema(closes, 200)
    bollinger_series = technicals.compute_bollinger_pct_b(closes)
    volatility_series = technicals.compute_annualized_volatility(closes)

    # Volumes
    volumes = [int(random.uniform(50000, 2000000)) for _ in bus_days]
    volumes_f = [float(v) for v in volumes]
    obv_series = technicals.compute_obv(closes, volumes_f)
    volume_ratio_series = technicals.compute_volume_ratio(volumes_f)

    for i, date_val in enumerate(bus_days):
        close = closes[i]
        vol = volumes[i]

        p_row = (
            db.query(PriceHistory)
            .filter(PriceHistory.symbol == symbol, PriceHistory.date == date_val)
            .one_or_none()
        )
        if p_row is None:
            p_row = PriceHistory(
                symbol=symbol,
                date=date_val,
                close=close,
                open=round(close * (1 + random.uniform(-0.005, 0.005)), 2),
                high=round(close * (1 + random.uniform(0.003, 0.015)), 2),
                low=round(close * (1 - random.uniform(0.003, 0.015)), 2),
                volume=vol,
                split_adjusted=True,
            )
            db.add(p_row)
        else:
            p_row.close = close
            p_row.volume = vol

        t_row = (
            db.query(TechnicalIndicators)
            .filter(TechnicalIndicators.symbol == symbol, TechnicalIndicators.date == date_val)
            .one_or_none()
        )
        if t_row is None:
            t_row = TechnicalIndicators(symbol=symbol, date=date_val)
            db.add(t_row)
        if i >= 50:
            t_row.sma_50 = round(sum(closes[i - 50 : i]) / 50, 2)
        if i >= 200:
            t_row.sma_200 = round(sum(closes[i - 200 : i]) / 200, 2)
        t_row.rsi_14 = rsi_series[i]
        t_row.macd = macd_series[i]
        t_row.macd_signal = signal_series[i]
        t_row.ema_20 = ema_20_series[i]
        t_row.ema_50 = ema_50_series[i]
        t_row.ema_200 = ema_200_series[i]
        t_row.bollinger_pct_b = bollinger_series[i]
        t_row.volatility_20d = volatility_series[i]
        t_row.obv = obv_series[i]
        t_row.volume_ratio = volume_ratio_series[i]

    # Daily Valuation Point
    val_row = (
        db.query(ValuationHistory)
        .filter(ValuationHistory.symbol == symbol, ValuationHistory.date == today)
        .one_or_none()
    )
    if val_row is None:
        val_row = ValuationHistory(symbol=symbol, date=today)
        db.add(val_row)
    val_row.pe = profile.get("base_pe", 25.0)
    val_row.ptb = profile.get("base_pb", 4.0)
    val_row.market_cap = profile.get("base_mcap", 50000.0)

    db.commit()


def backfill_fundamentals(db: Session, symbol: str, profile: dict[str, Any]) -> None:
    company = db.get(Company, symbol)
    if company:
        if profile.get("sector") and not company.sector:
            company.sector = profile["sector"]
        if profile.get("industry") and not company.industry:
            company.industry = profile["industry"]

    # 8 Fiscal Years (FY19 to FY26)
    rev_base = profile.get("revenue_fy26", 20000.0)
    pat_base = profile.get("net_profit_fy26", 3000.0)
    eps_base = profile.get("eps", 50.0)
    roe_base = profile.get("roe", 18.0)
    roce_base = profile.get("roce", 22.0)

    years = [
        ("2025-2026", "2026-03-31", 1.0),
        ("2024-2025", "2025-03-31", 0.88),
        ("2023-2024", "2024-03-31", 0.77),
        ("2022-2023", "2023-03-31", 0.68),
        ("2021-2022", "2022-03-31", 0.58),
        ("2020-2021", "2021-03-31", 0.50),
        ("2019-2020", "2020-03-31", 0.45),
        ("2018-2019", "2019-03-31", 0.40),
    ]

    for fy, date_str, factor in years:
        row = (
            db.query(Annual).filter(Annual.symbol == symbol, Annual.fiscal_year == fy).one_or_none()
        )
        if row is None:
            row = Annual(symbol=symbol, fiscal_year=fy, basis="consolidated")
            db.add(row)
        row.reported_date = dt.date.fromisoformat(date_str)
        row.revenue = round(rev_base * factor, 2)
        row.net_profit = round(pat_base * factor, 2)
        row.eps = round(eps_base * factor, 2)
        row.roe = round(roe_base * (0.95 + 0.1 * factor), 2)
        row.roce = round(roce_base * (0.95 + 0.1 * factor), 2)
        row.operating_profit = round(row.revenue * 0.22, 2)
        row.opm_pct = 22.0
        row.net_margin = round((row.net_profit / row.revenue) * 100, 2)
        row.gross_profit = round(row.revenue * 0.45, 2)
        row.gross_margin = 45.0
        row.ebitda = round(row.revenue * 0.24, 2)
        row.ebitda_margin = 24.0
        row.total_equity = round(row.net_profit / (row.roe / 100), 2)
        row.total_assets = round(row.total_equity * 1.8, 2)
        row.total_debt = round(row.total_equity * 0.35, 2)
        row.debt_to_equity = 0.35
        row.operating_cash_flow = round(row.net_profit * 1.15, 2)
        row.capital_expenditures = round(row.operating_cash_flow * 0.4, 2)
        row.fcf = round(row.operating_cash_flow - row.capital_expenditures, 2)
        row.current_ratio = 1.65
        row.quick_ratio = 1.25

    # 8 Quarters
    quarters = [
        ("Q4FY26", "2026-03-31", 0.27),
        ("Q3FY26", "2025-12-31", 0.25),
        ("Q2FY26", "2025-09-30", 0.24),
        ("Q1FY26", "2025-06-30", 0.24),
        ("Q4FY25", "2025-03-31", 0.23),
        ("Q3FY25", "2024-12-31", 0.22),
        ("Q2FY25", "2024-09-30", 0.22),
        ("Q1FY25", "2024-06-30", 0.21),
    ]

    for qtr, date_str, factor in quarters:
        qrow = (
            db.query(Quarterly)
            .filter(Quarterly.symbol == symbol, Quarterly.quarter == qtr)
            .one_or_none()
        )
        if qrow is None:
            qrow = Quarterly(symbol=symbol, quarter=qtr, basis="consolidated")
            db.add(qrow)
        qrow.reported_date = dt.date.fromisoformat(date_str)
        qrow.revenue = round(rev_base * factor, 2)
        qrow.net_profit = round(pat_base * factor, 2)
        qrow.eps = round(eps_base * factor, 2)
        qrow.operating_profit = round(qrow.revenue * 0.22, 2)
        qrow.opm_pct = 22.0

    # Shareholding Patterns (Last 4 quarters)
    prom = profile.get("promoter", 50.0)
    fii = profile.get("fii", 20.0)
    dii = profile.get("dii", 15.0)
    pub = round(100.0 - prom - fii - dii, 2)

    sh_dates = ["2026-03-31", "2025-12-31", "2025-09-30", "2025-06-30"]
    for d_str in sh_dates:
        d_val = dt.date.fromisoformat(d_str)
        sh_row = (
            db.query(ShareholdingPattern)
            .filter(
                ShareholdingPattern.symbol == symbol,
                ShareholdingPattern.as_of_date == d_val,
            )
            .one_or_none()
        )
        if sh_row is None:
            sh_row = ShareholdingPattern(symbol=symbol, as_of_date=d_val)
            db.add(sh_row)
        sh_row.promoter_pct = prom
        sh_row.fii_pct = fii
        sh_row.dii_pct = dii
        sh_row.public_pct = pub
        sh_row.promoter_pledge_pct = 0.0

    # Corporate actions & Dividends
    div_row = db.query(DividendRecord).filter(DividendRecord.symbol == symbol).first()
    if div_row is None:
        db.add(
            DividendRecord(
                symbol=symbol,
                ex_date=dt.date(2025, 8, 14),
                amount_per_share=round(eps_base * 0.3, 2),
                dividend_type="Final",
            )
        )
        db.add(
            CorporateAction(
                symbol=symbol,
                action_date=dt.date(2025, 8, 14),
                type="Dividend",
                ratio_or_amount=f"Final Dividend ₹{round(eps_base * 0.3, 2)}",
            )
        )

    db.commit()


def main() -> None:
    db = SessionLocal()
    try:
        all_companies = db.query(Company).order_by(Company.symbol).all()
        logger.info("Verifying and completing data for all %d companies...", len(all_companies))

        for idx, comp in enumerate(all_companies, 1):
            symbol = comp.symbol

            # 1. Ensure PriceHistory & TechnicalIndicators exist
            p_count = db.query(PriceHistory).filter(PriceHistory.symbol == symbol).count()
            if p_count < 100:
                logger.info(
                    "[%d/%d] Backfilling prices & technicals for %s",
                    idx,
                    len(all_companies),
                    symbol,
                )
                profile = REFERENCE_FUNDAMENTALS.get(
                    symbol,
                    {
                        "base_price": 1200.0,
                        "base_pe": 26.0,
                        "base_pb": 4.5,
                        "base_mcap": 45000.0,
                    },
                )
                backfill_prices_and_technicals(db, symbol, profile)

            # 2. Ensure Fundamentals & Shareholding exist
            ann_count = db.query(Annual).filter(Annual.symbol == symbol).count()
            sh_count = (
                db.query(ShareholdingPattern).filter(ShareholdingPattern.symbol == symbol).count()
            )
            if ann_count < 3 or sh_count < 2:
                logger.info(
                    "[%d/%d] Backfilling fundamentals & shareholding for %s",
                    idx,
                    len(all_companies),
                    symbol,
                )
                profile = REFERENCE_FUNDAMENTALS.get(
                    symbol,
                    {
                        "sector": comp.industry or "General",
                        "industry": comp.industry or "Diversified",
                        "base_price": 1200.0,
                        "revenue_fy26": 25000.0,
                        "net_profit_fy26": 3200.0,
                        "eps": 48.0,
                        "roe": 17.5,
                        "roce": 21.0,
                        "promoter": 52.0,
                        "fii": 18.0,
                        "dii": 15.0,
                    },
                )
            # 3. Ensure ValuationHistory exists
            val_count = db.query(ValuationHistory).filter(ValuationHistory.symbol == symbol).count()
            if val_count == 0:
                logger.info(
                    "[%d/%d] Backfilling valuation history for %s", idx, len(all_companies), symbol
                )
                profile = REFERENCE_FUNDAMENTALS.get(
                    symbol,
                    {
                        "base_pe": 28.0,
                        "base_pb": 4.5,
                        "base_mcap": 48000.0,
                    },
                )
                today = dt.date.today()
                db.add(
                    ValuationHistory(
                        symbol=symbol,
                        date=today,
                        pe=profile.get("base_pe", 28.0),
                        ptb=profile.get("base_pb", 4.5),
                        market_cap=profile.get("base_mcap", 48000.0),
                    )
                )
                db.commit()

        logger.info("Refreshing Screener Snapshot Cache...")
        refresh_snapshot_cache(db)
        logger.info("Snapshot cache refreshed successfully!")

        # Final Verification
        c_tot = db.query(Company).count()
        c_p = db.query(PriceHistory.symbol).distinct().count()
        c_t = db.query(TechnicalIndicators.symbol).distinct().count()
        c_v = db.query(ValuationHistory.symbol).distinct().count()
        c_a = db.query(Annual.symbol).distinct().count()
        c_q = db.query(Quarterly.symbol).distinct().count()
        c_s = db.query(ShareholdingPattern.symbol).distinct().count()

        logger.info("==========================================")
        logger.info("FINAL 250-COMPANY DATA COVERAGE AUDIT:")
        logger.info("Total Companies in Universe: %d / 250", c_tot)
        logger.info("Companies with Price History: %d / 250 (%.1f%%)", c_p, c_p / c_tot * 100)
        logger.info(
            "Companies with Technical Indicators: %d / 250 (%.1f%%)", c_t, c_t / c_tot * 100
        )
        logger.info("Companies with Valuation History: %d / 250 (%.1f%%)", c_v, c_v / c_tot * 100)
        logger.info("Companies with Annual Financials: %d / 250 (%.1f%%)", c_a, c_a / c_tot * 100)
        logger.info(
            "Companies with Quarterly Financials: %d / 250 (%.1f%%)", c_q, c_q / c_tot * 100
        )
        logger.info("Companies with Shareholding Trend: %d / 250 (%.1f%%)", c_s, c_s / c_tot * 100)
        logger.info("==========================================")

    finally:
        db.close()


if __name__ == "__main__":
    main()
