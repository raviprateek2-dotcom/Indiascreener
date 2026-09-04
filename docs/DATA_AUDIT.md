# DATA AUDIT: SOURCES, LINEAGE & QUALITY SAFEGUARDS
**TheScreener: Data Governance, Coverage & Ingestion Protocols**  
**Document Status:** Complete Data Audit  
**Audit Date:** September 4, 2026  
**Repository Source of Truth:** `indiscreener` (`main` / `feat/investment-intelligence-os`)

---

## 1. Official Data Sources & Permitted Ingestion Channels

Under the strict terms of `CLAUDE.md`, data ingestion is constrained to authorized primary sources with explicit boundaries:

1. **IndianAPI (Primary Provider):**
   - Ingests audited annual filings, quarterly earnings, balance sheet line items, cash flows, shareholding patterns, analyst consensus, target prices, and index memberships.
   - **Allowed Endpoints:** `/stock`, `/historical_stats`, `/stock_forecasts`, `/stock_target_price`, `/trending`, `/NSE_most_active`, `/BSE_most_active`, `/price_shockers`.
   - **Asynchronous Execution Only:** IndianAPI is called strictly from background scheduled workers (`app/worker.py`), never on a live user request path.
2. **NSE Bhavcopy (Permitted OHLC Exception):**
   - Granted specifically for daily Open, High, Low, Close, and Volume to unblock candlestick pattern detection, moving averages, and technical indicators.
   - Bhavcopy must never overwrite IndianAPI's consolidated financial statement data.
3. **Prohibited Sources:** No scrapers, no `yfinance`, no unauthorized third-party APIs.

---

## 2. Ingestion Schedule & Processing Topology

```
 DAILY / REAL-TIME SCHEDULE
 06:00 IST  ──► Ingest Daily Price History & OHLC Bhavcopy
 07:30 IST  ──► Compute Moving Averages (20, 50, 200 DMA), RSI, MACD
 08:30 IST  ──► Ingest Market-Wide Trending & Active Volume
 18:30 IST  ──► Ingest Corporate Actions, Dividends, and Splits
 21:00 IST  ──► Rebuild Redis In-Memory Screener Snapshot (998 Companies)

 WEEKLY / QUARTERLY SCHEDULE
 Sunday 02:00 IST ──► Synchronize Shareholding Patterns & Promoter Pledges
 Earnings Season  ──► Ingest Audited Annual/Quarterly Consolidated Filings
```

---

## 3. Universe Coverage & Data Completeness Metrics

Based on the verified database health audit across the **998 NIFTY1000 equity universe**:

| Data Domain | Tracked Universe | Records Available | Completeness % | Graceful Degradation Protocol |
|---|---|---|---|---|
| **Core Metadata** | 998 Companies | 998 Records | **100.0%** | Full symbol, industry, exchange listing coverage. |
| **Annual Statements** | 998 Companies | 974 Companies | **97.6%** | Missing companies show "Awaiting Annual Filing". |
| **Valuation History** | 998 Companies | 990 Companies | **99.2%** | PE/PB historical series available. |
| **Daily Price Series** | 998 Companies | 640 Companies | **64.1%** | 358 recent IPOs (e.g. Aeroflex, Akums) lack IndianAPI price history; UI degrades gracefully with `—` for CMP without crashing. |
| **Shareholding Patterns** | 998 Companies | 962 Companies | **96.4%** | Displays promoter, FII, DII, and retail distributions. |
| **Corporate Actions** | 998 Companies | 73,852 Records | **100.0%** | Complete historical and upcoming dividends, splits, bonus issues. |

---

## 4. Non-Negotiable Data Quality Rules

1. **Zero Silent Fabrication:** Never synthesize or backfill financial metrics with mathematical mocks. If a company lacks an operating cash flow or debt record, it must be stored as `NULL` and displayed as `—` (Unavailable).
2. **Zero-Denominator & Negative Value Safeguards:**
   - Return on Capital Employed (ROCE) and P/E ratios must check for zero or negative denominators before dividing.
   - A negative P/E is displayed as `—` (Loss Making), never as an arbitrarily distorted positive ratio.
3. **Consolidated vs Standalone Priority:**
   - Financial analysis strictly prioritizes **Consolidated** statements to capture the full economic reality of subsidiaries and joint ventures.
4. **Validation Before Storage:**
   - Third-party API responses must pass through Pydantic allowlist models (`parsers.SNAPSHOT_PARSERS`) before database insertion. Unrecognized keys are discarded.
