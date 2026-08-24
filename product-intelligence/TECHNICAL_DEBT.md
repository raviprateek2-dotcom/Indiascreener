# IndiScreener Technical Debt & Architectural Ledger

**Version:** 1.0 (August 2026)  
**Status:** Canonical Technical Debt Inventory  
**Classification:** P0 (Critical/Blocking), P1 (High Severity), P2 (Medium/Optimization), P3 (Low/Cleanup)

---

## 1. Active Technical Debt Matrix

| ID | Domain | Severity | Description | Root Cause | Remediation Plan |
|---|---|---|---|---|---|
| **DEBT-01** | Database / Data | **P1 (High)** | ~517 companies have duplicate `Annual` row sets with conflicting fiscal-year label formats (`"2025-2026"` vs `"FY26"`). | Untraceable external manual DB edit or uncommitted script wrote dual formats. Defensive ordering by `reported_date` handles differing dates, but true ties (same date) need per-company verification. | Perform systematic row audit on tie cases, verify real audited numbers, and clean up duplicate rows. |
| **DEBT-02** | Data Completeness | **P1 (High)** | 358 / 998 companies (36%) have never received a single price history row. | All 358 are NIFTY1000 members (mostly recent IPOs). Upstream IndianAPI `/historical_data` returned empty responses; ingestion job previously logged them as successes without flagging gaps. | Scheduled backfill job with retry logic to check if IndianAPI has seeded recent IPO tickers. |
| **DEBT-03** | Backend Testing | **P2 (Medium)** | Several backend services remain below the 80% coverage threshold: `financial_health.py` (9%), `sector_rotation.py` (14%), `worker.py` (21%). | Fast early sprint velocity left background worker routines and auxiliary services with low unit test coverage. | Systematically audit each service, verify field names against real schemas, and add unit test suites. |
| **DEBT-04** | Test Infra / Flake | **P2 (Medium)** | Low-frequency rate-limit test failure under full-suite load (`test_run_rate_limit_returns_429_for_unauthenticated`). | Fixed-window rate-limit bucket keyed by `int(time.time())//60` can experience resource contention when full 670-test suite runs concurrently. | Transition rate-limiter test harness to fully isolated mock clock or sliding-window fixture. |
| **DEBT-05** | Dev Environment | **P3 (Low)** | Backend hot-reload does not trigger automatically in the development Docker container despite `WATCHFILES_FORCE_POLLING=true`. | Docker volume file-change notification polling limitations on certain Windows host mount topologies. | Documented workaround: `docker compose restart backend`. Investigate inotify/polling container mount flags. |
| **DEBT-06** | Frontend Bundles | **P3 (Low)** | Next.js route-typegen can occasionally write duplicate type entries in `.next/dev/types/routes.d.ts`. | Upstream Next.js dev server typegen edge-case during hot reloads. | Documented workaround: `rm -rf .next/dev/types`. Add clean script to package.json. |

---

## 2. Remediated Technical Debt (Historical Proof)

- **Cap-Tier Crore/Rupee Unit Mismatch (Fixed Cycle 5):** Replaced duplicate frontend threshold logic with canonical backend service `app/services/cap_tier.py`.
- **Fabricated Segment Revenue (Fixed Cycle 6):** Unwired feature from live API paths and UI after confirming IndianAPI lacked structured segment data.
- **Portfolio Doctor 500 Crash (Fixed Cycle 6):** Fixed broken imports, method calls, and attribute reads; raised coverage from 0% to 92%.
- **QVGM Factor Score Field Mismatch (Fixed Cycle 7):** Aligned dictionary key reads (`revenue_cagr_3y`, `net_profit_cagr_3y`, `ptb`, `opm_pct`); raised coverage from 9% to 95%.
- **Fabricated Statement Ingestion (Fixed Cycle 8):** Purged `backfill_250_complete.py` and `complete_250_deep_enrichment.py`; deleted 46 synthetic rows across 7 confirmed companies.
- **Commodities Futures Ingestion Deduplication (Fixed Cycle 8 close-out):** Deduplicated live commodities futures contracts by `(commodity_symbol, expiry_date)`.
- **Technical Scanner 0-Match Field Mismatch (Fixed Cycle 9):** Repaired `high_52wk` and computed `day_change_pct` in `technical_scanner.py`; raised coverage from 11% to 94%.
