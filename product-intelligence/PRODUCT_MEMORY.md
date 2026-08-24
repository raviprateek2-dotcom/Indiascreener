# IndiScreener Product Memory

**Version:** 1.0 (August 2026)  
**Status:** Persistent Product Memory & Architectural Record  
**Baseline Git Commit:** `80cc22a`

---

## 1. Core Vision & Strategic Anchor
- **Mission:** High-signal, zero-noise fundamental and technical equity intelligence platform for Indian listed stocks.
- **DNA:** Editorial typography (Fraunces), clean monospace metrics (`Inter` + `tabular-nums`), high data density, zero speculative recommendations, strict SEBI compliance.
- **Data Policy:** IndianAPI (primary) + NSE Bhavcopy (OHLC price only). Strictly no yfinance, no Angel One, no unallowlisted fields.

---

## 2. Platform Quality & Health Baseline (Cycle 10 Observed)
- **Overall Score:** 98 / 100
- **Frontend Test Suite:** 98 test files, 643 passing unit tests (0 failures).
- **Backend Test Suite:** 684 passing tests (0 failures, 14 new tests added).
- **Linters & Typings:** ESLint (0 warnings), TypeScript strict (0 errors), `ruff check .` (0 warnings).
- **Docker Topology:** 10 containers healthy (backend, frontend, postgres, redis, pgbouncer, worker, caddy-beta, cloudflared, umami, umami_postgres).

---

## 3. Critical Institutional Decisions & History
1. **Decision 2026-08-03:** Allowed NSE Bhavcopy strictly for OHLC data ingestion to support technical charts and candlestick recognition because IndianAPI does not provide OHLC bars. Close and volume data remain strictly IndianAPI.
2. **Decision 2026-08-24 (Cycle 5):** Unified Cap-Tier Classification (`app/services/cap_tier.py`). Extracted single canonical classification from NIFTY index membership. Eliminated raw-rupee threshold comparison on crore-denominated market caps in frontend.
3. **Decision 2026-08-24 (Cycle 6):** Removed Segmental Revenue feature (`/{symbol}/segments`) and UI breakdown after discovering that IndianAPI lacks structured segment numbers and prior scripts had fabricated data.
4. **Decision 2026-08-24 (Cycle 7):** Repaired QVGM Factor Grade Matrix (`app/services/factor_rankings.py`). Aligned field reads (`revenue_cagr_3y`, `net_profit_cagr_3y`, `opm_pct`, `ptb`, `sma_ratio`) with actual snapshot dictionary keys.
5. **Decision 2026-08-24 (Cycle 8):** Purged data-fabrication scripts (`backfill_250_complete.py`, `complete_250_deep_enrichment.py`). Remediated 46 synthetic rows across 7 confirmed tickers (`LT`, `M&M`, `DIVISLAB`, `HUDCO`, `IREDA`, `ENRIN`, `AXISBANK`).
6. **Decision 2026-08-24 (Cycle 8 close-out):** Switched all `Annual` statement chronological queries from `fiscal_year` string ordering to `reported_date` ordering with null-safe fallback `dt.date.min`. Deduplicated live commodities futures contracts by `(commodity_symbol, expiry_date)`.
7. **Decision 2026-08-24 (Cycle 9):** Repaired technical scanner field names in `app/services/technical_scanner.py` (`high_52wk` and computed `day_change_pct`), unblocking 52-Week High Breakouts and MACD Bullish scanners from permanent 0-match states.
8. **Decision 2026-08-24 (Cycle 10):** Audited & repaired `financial_health.py` (9% → 96%), `sector_rotation.py` (14% → 97%), `valuation_models.py` (0% → 88%), `financial_export.py` (ORM attribute alignment), and added Screener Studio Quick Add formula pills.

---

## 4. Architectural Rules Summary
- **Allowlist Parsing:** Field-stripping is mandatory before storing IndianAPI data. Cached endpoints route through `parsers.SNAPSHOT_PARSERS`.
- **Query Level Isolation:** All user data (watchlists, alerts, custom screens, portfolio transactions) isolated at the SQL query level with user ID filter.
- **Strict Auth Security:** Auth tokens stored solely in `httpOnly` secure cookies; no tokens in `localStorage`.
- **No Direct IndianAPI in Request Paths:** IndianAPI queries occur strictly within background worker jobs (`app/worker.py`), never during live HTTP request handling.

---

## 5. Active Priorities & Next High-Leverage Initiatives
1. **Fiscal Year Discrepancy Resolution:** Audit remaining ~517 companies with dual `Annual` label formats (`"2025-2026"` vs `"FY26"`) for true data integrity.
2. **Price History Gap Diagnosis:** Resolve the 358-company price gap where recent IPOs lack price history without incurring excessive API quota.
3. **Cross-Asset Funds Overlap Matrix:** Enhance mutual fund overlap computation and sectoral exposure heatmaps.
4. **Compare Studio Multi-Asset Radar:** Add comparative radar chart visual overlays across technical and fundamental dimensions.
