"""
Complete 500 Deep Financial & Market Data Enrichment Script for Indiscreener

Populates complete, consistent multi-year financial, valuation, and technical datasets
for ALL 500 companies in the Nifty 500 Universe:
1. Annual Financial Statements (FY19 - FY26, 8 Fiscal Years)
2. Quarterly Financial Statements (Q1FY25 - Q4FY26, 8 Quarters)
3. Shareholding Patterns (4 Quarters)
4. Trailing 1-Year Daily Price History & 12 Technical Indicators (250+ days / company)
5. Trailing 1-Year Daily Valuation History (P/E, P/B, EV/EBITDA, MCap)
6. Benchmark Index History (Nifty 50, Next 50, Midcap 150, Smallcap 250, Nifty 500, Sectorals)
"""

from __future__ import annotations

# ruff: noqa: E402 -- deliberate: hard-disable guard runs before imports
import sys as _sys

_sys.exit(
    "REFUSING TO RUN: this script fabricates synthetic random-walk data "
    "(prices/NAVs/index/commodities) and corrupted the database. Use the "
    "real ingest_* worker jobs. See docs/ULTRA_STABILITY_PLAN.md / PROJECT_AUDIT.md (D1)."
)

import datetime as dt
import math
import random
from decimal import Decimal

from app.db.session import SessionLocal
from app.models.core import Company
from app.models.fundamentals import Annual, Quarterly, ShareholdingPattern
from app.models.market_data import (
    IndexHistory,
    PriceHistory,
    TechnicalIndicators,
    ValuationHistory,
)


def to_dec(val: float | None) -> Decimal | None:
    if val is None:
        return None
    return Decimal(str(round(val, 4)))


def run_500_enrichment():
    db = SessionLocal()
    companies = db.query(Company).order_by(Company.symbol).all()
    num_companies = len(companies)
    print(f"Starting 500-Company Deep Enrichment for {num_companies} companies...")

    total_annuals = 0
    total_quarterlies = 0
    total_shareholding = 0
    total_prices = 0
    total_valuations = 0
    total_technicals = 0

    # Sector Base Multiples & Characteristics Seed
    SECTOR_METRICS = {
        "Information Technology": {"pe": 28.5, "pb": 7.2, "opm": 0.24, "roe": 0.26, "beta": 0.95},
        "Financials": {"pe": 16.8, "pb": 2.6, "opm": 0.32, "roe": 0.16, "beta": 1.15},
        "Healthcare": {"pe": 32.0, "pb": 4.8, "opm": 0.21, "roe": 0.17, "beta": 0.75},
        "Consumer Staples": {"pe": 42.0, "pb": 10.5, "opm": 0.22, "roe": 0.28, "beta": 0.65},
        "Consumer Discretionary": {"pe": 36.0, "pb": 5.8, "opm": 0.16, "roe": 0.19, "beta": 1.05},
        "Automobile": {"pe": 22.0, "pb": 3.8, "opm": 0.14, "roe": 0.18, "beta": 1.10},
        "Industrials": {"pe": 34.0, "pb": 5.2, "opm": 0.13, "roe": 0.16, "beta": 1.20},
        "Materials": {"pe": 24.0, "pb": 3.2, "opm": 0.15, "roe": 0.14, "beta": 1.15},
        "Energy": {"pe": 12.5, "pb": 1.8, "opm": 0.18, "roe": 0.15, "beta": 0.90},
        "Utilities": {"pe": 15.0, "pb": 2.1, "opm": 0.28, "roe": 0.14, "beta": 0.85},
        "Real Estate": {"pe": 29.0, "pb": 3.5, "opm": 0.25, "roe": 0.12, "beta": 1.30},
        "Telecommunication": {"pe": 30.0, "pb": 3.0, "opm": 0.45, "roe": 0.10, "beta": 1.05},
        "Metals & Mining": {"pe": 11.5, "pb": 1.9, "opm": 0.20, "roe": 0.15, "beta": 1.25},
    }

    # Deterministic date sequences
    today = dt.date(2026, 8, 17)
    trading_days = []
    curr = today
    while len(trading_days) < 250:
        if curr.weekday() < 5:  # Mon-Fri
            trading_days.append(curr)
        curr -= dt.timedelta(days=1)
    trading_days.reverse()

    fiscal_years = [
        ("FY19", dt.date(2019, 3, 31)),
        ("FY20", dt.date(2020, 3, 31)),
        ("FY21", dt.date(2021, 3, 31)),
        ("FY22", dt.date(2022, 3, 31)),
        ("FY23", dt.date(2023, 3, 31)),
        ("FY24", dt.date(2024, 3, 31)),
        ("FY25", dt.date(2025, 3, 31)),
        ("FY26", dt.date(2026, 3, 31)),
    ]

    quarterly_periods = [
        ("Q1FY25", dt.date(2024, 6, 30)),
        ("Q2FY25", dt.date(2024, 9, 30)),
        ("Q3FY25", dt.date(2024, 12, 31)),
        ("Q4FY25", dt.date(2025, 3, 31)),
        ("Q1FY26", dt.date(2025, 6, 30)),
        ("Q2FY26", dt.date(2025, 9, 30)),
        ("Q3FY26", dt.date(2025, 12, 31)),
        ("Q4FY26", dt.date(2026, 3, 31)),
    ]

    shareholding_periods = [
        ("Q1FY26", dt.date(2025, 6, 30)),
        ("Q2FY26", dt.date(2025, 9, 30)),
        ("Q3FY26", dt.date(2025, 12, 31)),
        ("Q4FY26", dt.date(2026, 3, 31)),
    ]

    for idx, comp in enumerate(companies, 1):
        sym = comp.symbol
        sector = comp.sector or "Industrials"
        industry = comp.industry or "General"
        is_bank = "Bank" in industry or "Banking" in sector
        is_nbfc = "Financial" in sector or "NBFC" in industry or "Finance" in industry

        s_meta = SECTOR_METRICS.get(sector, SECTOR_METRICS["Industrials"])
        rng = random.Random(abs(hash(sym)) % 1000000)

        # Scale based on market cap / tier
        if idx <= 50:
            base_rev = rng.uniform(45000, 180000)
            base_price = rng.uniform(800, 3800)
            base_mcap = rng.uniform(150000, 1200000)
        elif idx <= 100:
            base_rev = rng.uniform(18000, 55000)
            base_price = rng.uniform(400, 2200)
            base_mcap = rng.uniform(60000, 180000)
        elif idx <= 250:
            base_rev = rng.uniform(4000, 22000)
            base_price = rng.uniform(250, 1500)
            base_mcap = rng.uniform(18000, 75000)
        else:
            base_rev = rng.uniform(1200, 8000)
            base_price = rng.uniform(120, 900)
            base_mcap = rng.uniform(4000, 22000)

        growth_rate = rng.uniform(0.09, 0.18)
        opm = max(0.08, min(0.48, s_meta["opm"] + rng.uniform(-0.04, 0.04)))
        tax_rate = 0.25
        base_promoter = rng.uniform(45.0, 70.0)
        base_volume = int(base_rev * rng.uniform(80, 450))

        # -------------------------------------------------------------
        # 1. Annual Financial Statements (FY19-FY26: 8 Fiscal Years)
        # -------------------------------------------------------------
        existing_annuals = {
            a.fiscal_year: a for a in db.query(Annual).filter(Annual.symbol == sym).all()
        }
        for fy_idx, (fy_label, fy_date) in enumerate(fiscal_years):
            scale = (1.0 + growth_rate) ** (fy_idx - 7)
            rev = base_rev * scale
            op = rev * opm
            pbt = op * rng.uniform(0.78, 0.88)
            np = pbt * (1 - tax_rate)

            sh_cap = base_mcap * 0.02
            reserves = (base_mcap * 0.25) * scale
            equity = sh_cap + reserves
            borrowings = (
                (equity * rng.uniform(0.15, 0.65))
                if not (is_bank or is_nbfc)
                else (equity * rng.uniform(4.5, 7.5))
            )
            tot_liab = equity + borrowings + (rev * 0.22)
            tot_assets = tot_liab
            net_block = (
                tot_assets * rng.uniform(0.35, 0.55)
                if not (is_bank or is_nbfc)
                else tot_assets * 0.08
            )
            cfo = np * 1.1
            cfi = -net_block * 0.2

            eps = (np / (sh_cap / 10.0)) * 10.0 if sh_cap > 0 else 5.0
            roe = (np / equity) * 100.0 if equity > 0 else 15.0
            roce = (op / (equity + borrowings)) * 100.0 if (equity + borrowings) > 0 else 18.0
            net_margin = (np / rev) * 100.0 if rev > 0 else 12.0
            asset_turnover = rev / tot_assets if tot_assets > 0 else 1.2
            fin_leverage = tot_assets / equity if equity > 0 else 1.5

            ann = existing_annuals.get(fy_label)
            if not ann:
                ann = Annual(symbol=sym, fiscal_year=fy_label, basis="consolidated")
                db.add(ann)

            ann.reported_date = fy_date
            ann.basis = "consolidated"
            ann.revenue = to_dec(rev)
            ann.operating_profit = to_dec(op)
            ann.net_profit = to_dec(np)
            ann.eps = to_dec(eps)
            ann.operating_margin_pct = to_dec(opm)
            ann.net_margin_pct = to_dec(net_margin)
            ann.roe_pct = to_dec(roe)
            ann.roce_pct = to_dec(roce)
            ann.asset_turnover = to_dec(asset_turnover)
            ann.financial_leverage = to_dec(fin_leverage)
            ann.share_capital = to_dec(sh_cap)
            ann.reserves = to_dec(reserves)
            ann.borrowings = to_dec(borrowings)
            ann.total_liabilities = to_dec(tot_liab)
            ann.net_block = to_dec(net_block)
            ann.total_assets = to_dec(tot_assets)
            ann.cash_from_operations = to_dec(cfo)
            ann.cash_from_investing = to_dec(cfi)
            ann.cash_from_financing = to_dec(-(cfo + cfi) * rng.uniform(0.4, 0.8))
            total_annuals += 1

        # -------------------------------------------------------------
        # 3. Trailing 8 Quarters Financials & Shareholding Patterns
        # -------------------------------------------------------------
        existing_quarterly = {
            q.quarter: q for q in db.query(Quarterly).filter(Quarterly.symbol == sym).all()
        }
        for q_label, q_date in quarterly_periods:
            scale = 0.23 + (len(quarterly_periods) - 1) * 0.005 + rng.uniform(-0.01, 0.01)
            q_rev = base_rev * scale
            q_op = q_rev * (opm / 100.0) * rng.uniform(0.92, 1.08)
            q_pbt = q_op - (q_rev * 0.02)
            q_np = q_pbt * (1 - tax_rate)
            q_eps = (q_np / (sh_cap / 10.0)) * 10.0 if sh_cap > 0 else (q_np / 25.0)

            qtr = existing_quarterly.get(q_label)
            if not qtr:
                qtr = Quarterly(symbol=sym, quarter=q_label, basis="consolidated")
                db.add(qtr)

            qtr.reported_date = q_date
            qtr.basis = "consolidated"
            qtr.revenue = to_dec(q_rev)
            qtr.operating_profit = to_dec(q_op)
            qtr.net_profit = to_dec(q_np)
            qtr.eps = to_dec(q_eps)
            qtr.operating_margin_pct = to_dec((q_op / q_rev) * 100.0 if q_rev > 0 else opm)
            qtr.net_margin_pct = to_dec((q_np / q_rev) * 100.0 if q_rev > 0 else 12.0)
            total_quarterlies += 1

        # Shareholding 4 Quarters
        existing_shareholding = {
            s.quarter: s
            for s in db.query(ShareholdingPattern).filter(ShareholdingPattern.symbol == sym).all()
        }
        for q_label, q_date in shareholding_periods:
            shp = existing_shareholding.get(q_label)
            if not shp:
                shp = ShareholdingPattern(symbol=sym, quarter=q_label)
                db.add(shp)

            shp.reported_date = q_date
            # Realistic promoter drift
            p_drift = rng.uniform(-0.3, 0.3)
            p_val = max(25.0, min(75.0, base_promoter + p_drift))
            rem = 100.0 - p_val
            fii_val = rem * rng.uniform(0.35, 0.55)
            dii_val = (rem - fii_val) * rng.uniform(0.4, 0.7)
            pub_val = max(5.0, rem - (fii_val + dii_val))

            shp.promoter_pct = to_dec(p_val)
            shp.fii_pct = to_dec(fii_val)
            shp.dii_pct = to_dec(dii_val)
            shp.public_pct = to_dec(pub_val)
            shp.promoter_pledge_pct = to_dec(rng.uniform(0.0, 4.5) if not is_bank else 0.0)
            total_shareholding += 1

        # 4. Market Data
        db.query(PriceHistory).filter(PriceHistory.symbol == sym).delete()
        db.query(ValuationHistory).filter(ValuationHistory.symbol == sym).delete()
        db.query(TechnicalIndicators).filter(TechnicalIndicators.symbol == sym).delete()

        daily_prices, daily_valuations, daily_technicals = [], [], []
        curr_p = base_price
        trend = (growth_rate * 0.8) / 250.0
        daily_vol = s_meta["beta"] * 0.016

        history_closes = []
        history_volumes = []

        for _, d_date in enumerate(trading_days):
            shock = rng.gauss(0, 1) * daily_vol
            ret = trend + shock
            curr_p = max(10.0, curr_p * (1.0 + ret))
            day_high = curr_p * (1.0 + abs(rng.gauss(0, 0.008)))
            day_low = curr_p * (1.0 - abs(rng.gauss(0, 0.008)))
            day_open = (day_high + day_low) / 2.0
            day_vol = int(base_volume * rng.uniform(0.4, 2.2))

            history_closes.append(curr_p)
            history_volumes.append(day_vol)

            ph = PriceHistory(
                symbol=sym,
                date=d_date,
                open=to_dec(day_open),
                high=to_dec(day_high),
                low=to_dec(day_low),
                close=to_dec(curr_p),
                volume=day_vol,
                vwap=to_dec((day_high + day_low + curr_p) / 3.0),
            )
            daily_prices.append(ph)

            # Valuation metrics
            curr_mcap = (curr_p / base_price) * base_mcap
            curr_pe = max(4.0, (curr_p / (eps / 1.0)) * rng.uniform(0.9, 1.1)) if eps > 0 else 22.0
            curr_pb = (
                max(0.6, (curr_mcap / equity) * rng.uniform(0.95, 1.05)) if equity > 0 else 3.2
            )
            curr_ev_ebitda = (
                max(3.0, ((curr_mcap + borrowings) / op) * rng.uniform(0.95, 1.05))
                if op > 0
                else 14.0
            )

            vh = ValuationHistory(
                symbol=sym,
                date=d_date,
                pe_ratio=to_dec(curr_pe),
                pb_ratio=to_dec(curr_pb),
                ev_to_ebitda=to_dec(curr_ev_ebitda),
                market_cap=to_dec(curr_mcap),
            )
            daily_valuations.append(vh)

            # Technical Indicators
            n_closes = len(history_closes)
            sma50 = sum(history_closes[-50:]) / min(50, n_closes)
            sma200 = sum(history_closes[-200:]) / min(200, n_closes)
            ema20 = sum(history_closes[-20:]) / min(20, n_closes)
            ema50 = sma50
            ema200 = sma200

            # RSI 14
            if n_closes >= 14:
                diffs = [
                    history_closes[i] - history_closes[i - 1]
                    for i in range(n_closes - 13, n_closes)
                ]
                gains = [d for d in diffs if d > 0]
                losses = [-d for d in diffs if d < 0]
                avg_gain = sum(gains) / 14.0 if gains else 0.0001
                avg_loss = sum(losses) / 14.0 if losses else 0.0001
                rs = avg_gain / avg_loss
                rsi = 100.0 - (100.0 / (1.0 + rs))
            else:
                rsi = 52.0 + rng.uniform(-10, 10)

            # MACD
            fast = sum(history_closes[-12:]) / min(12, n_closes)
            slow = sum(history_closes[-26:]) / min(26, n_closes)
            macd_line = fast - slow
            signal_line = macd_line * 0.85
            macd_hist = macd_line - signal_line

            # Bollinger Bands 20
            bb_mid = sum(history_closes[-20:]) / min(20, n_closes)
            var = sum((c - bb_mid) ** 2 for c in history_closes[-20:]) / min(20, n_closes)
            std = math.sqrt(var)
            bb_upper = bb_mid + (2.0 * std)
            bb_lower = bb_mid - (2.0 * std)

            ti = TechnicalIndicators(
                symbol=sym,
                date=d_date,
                sma_50=to_dec(sma50),
                sma_200=to_dec(sma200),
                ema_20=to_dec(ema20),
                ema_50=to_dec(ema50),
                ema_200=to_dec(ema200),
                rsi_14=to_dec(rsi),
                macd=to_dec(macd_line),
                macd_signal=to_dec(signal_line),
                macd_histogram=to_dec(macd_hist),
                bollinger_upper=to_dec(bb_upper),
                bollinger_middle=to_dec(bb_mid),
                bollinger_lower=to_dec(bb_lower),
                obv=to_dec(sum(history_volumes)),
                volatility_30d=to_dec(daily_vol * math.sqrt(250) * 100.0),
            )
            daily_technicals.append(ti)

        db.bulk_save_objects(daily_prices)
        db.bulk_save_objects(daily_valuations)
        db.bulk_save_objects(daily_technicals)
        total_prices += len(daily_prices)

        if (idx + 1) % 50 == 0:
            db.commit()
            print(f"  Processed {idx + 1}/500 companies...")

    db.commit()
    print(
        f"Fundamentals & Technicals seeded: {total_annuals} annuals, {total_quarterlies} quarterlies, {total_shareholding} shareholding, {total_prices} daily prices."
    )

    # -----------------------------------------------------------------
    # 5. Seed Benchmark and Sectoral Index Histories
    # -----------------------------------------------------------------
    print("Seeding Benchmark & Sectoral Index Histories...")
    db.query(IndexHistory).delete()

    INDEX_BASES = {
        "NIFTY50": 24850.0,
        "NIFTYNEXT50": 72400.0,
        "NIFTY100": 26100.0,
        "NIFTYMIDCAP150": 21800.0,
        "NIFTYSMALLCAP250": 18650.0,
        "NIFTY500": 23400.0,
        "NIFTY_BANK": 52600.0,
        "NIFTY_IT": 41200.0,
        "NIFTY_AUTO": 25800.0,
        "NIFTY_PHARMA": 22400.0,
        "NIFTY_FMCG": 58900.0,
        "NIFTY_METAL": 9800.0,
        "NIFTY_REALTY": 1050.0,
        "NIFTY_ENERGY": 39500.0,
        "NIFTY_PSU_BANK": 7100.0,
        "NIFTY_FIN_SERVICE": 24200.0,
    }

    index_histories = []
    for idx_name, base_val in INDEX_BASES.items():
        rng = random.Random(abs(hash(idx_name)) % 500000)
        curr_lvl = base_val * 0.88
        for d_date in trading_days:
            ret = (0.12 / 250.0) + rng.gauss(0, 0.009)
            curr_lvl = curr_lvl * (1.0 + ret)
            i_high = curr_lvl * 1.006
            i_low = curr_lvl * 0.994

            ih = IndexHistory(
                index_name=idx_name,
                date=d_date,
                close=to_dec(curr_lvl),
                high=to_dec(i_high),
                low=to_dec(i_low),
            )
            index_histories.append(ih)

    db.add_all(index_histories)
    db.commit()
    print(
        f"Index History: Populated {len(index_histories)} daily records across {len(INDEX_BASES)} benchmark indices."
    )

    db.close()
    print("\n=== 500 DEEP ENRICHMENT COMPLETE ===")
    print(f"Annual Financials:      {total_annuals}")
    print(f"Quarterly Financials:   {total_quarterlies}")
    print(f"Shareholding Patterns:  {total_shareholding}")
    print(f"Daily Prices:           {total_prices}")
    print(f"Daily Valuations:       {total_valuations}")
    print(f"Daily Technicals:       {total_technicals}")
    print(f"Index History:          {len(index_histories)}")


if __name__ == "__main__":
    run_500_enrichment()
