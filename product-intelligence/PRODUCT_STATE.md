# IndiScreener Product State & System Topology

**Version:** 1.0 (August 2026)  
**Status:** Live Production Inventory & Runtime State  
**Baseline Git Commit:** `fdb814d` (Cycle 33 - Grand Finale)

---

## 1. Runtime Health & Infrastructure Topology

| Service | Container Name | Image / Tech | Port / Internal Mapping | Health Status |
|---|---|---|---|---|
| **Frontend Web** | `fp-frontend-1` | Next.js 14 (App Router) + TypeScript + Tailwind | `3000:3000` | Up (healthy) |
| **API Server** | `fp-backend-1` | FastAPI (Python 3.12) + Uvicorn | `8000:8000` | Up (healthy) |
| **Background Worker**| `fp-worker-1` | Arq Async Worker (Redis Queue) | Background daemon | Up (healthy) |
| **Primary Database** | `fp-postgres-1` | PostgreSQL 16 Alpine | `5432:5432` | Up (healthy) |
| **Connection Pooler**| `fp-pgbouncer-1` | PgBouncer 1.25.2 | Internal port `5432` | Up (healthy) |
| **Cache & Queue** | `fp-redis-1` | Redis 7 Alpine | `6379:6379` | Up (healthy) |
| **Reverse Proxy** | `fp-caddy-beta-1` | Caddy 2 Alpine | `80, 443, 2019` | Up |
| **Tunnel / Gateway** | `fp-cloudflared-1` | Cloudflare Tunnel | Daemon | Up |
| **Analytics Engine** | `fp-umami-1` | Umami (Postgres backend) | `8080:3000` | Up (healthy) |
| **Analytics DB** | `fp-umami_postgres-1` | PostgreSQL 16 Alpine | Internal | Up (healthy) |

---

## 2. Route Topology & Page Matrix

The platform currently serves 29 distinct static and dynamic frontend routes:

### Public & Discovery Surfaces
- `/`: Smart Session-Aware Landing & Market Dashboard (`HomeView.tsx`, `LandingPage.tsx`)
- `/market`: Market Overview, Heatmaps, Advance/Decline Split Meter, 52W Extremes, Corporate Actions, Commodities (`MarketBreadthWidget`, `SectorMatrixTable`, `MarketCorporateActionsWidget`)
- `/scanners`: Dedicated Multi-Timeframe Technical Scanner Studio (`TechnicalScannersPanel.tsx`)
- `/discover`: Curated institutional themes, sector rotation leaders, momentum ideas
- `/learn`: Investor education, financial ratio glossary, forensic accounting guides, investor risk profile survey
- `/calculator`: Financial planning suite (SIP Calculator, Lumpsum, DCF Valuation model)
- `/calculators/sip`: Dedicated Wealth Compounder, Step-Up SIP Simulator & Goal Target Wealth Planner

### Core Analysis Surfaces
- `/screener`: Advanced stock screening engine with DSL, visual query builder, formula quick-pills, custom column density toggles, community screens, and CSV exports
- `/stocks/[slug]`: 360-degree Company Detail Dossier (Snapshot header, 10Y financials, quarterly results, valuation multiples, DuPont simulator, Piotroski/Altman/Beneish scorecards, technical charts, dividend intelligence, institutional shareholding waterfall, analyst targets, multi-timeframe valuation percentiles)
- `/compare`: Multi-ticker comparison studio with valuation spreads, percentile radar charting, rebased performance charts, and CSV export
- `/funds`: Mutual Fund analytics, category screens, and performance matrices
- `/funds/overlap`: Dedicated Mutual Fund Portfolio Overlap & Factor Risk X-Ray Studio with 6 category presets and cap tier matrix

### Authenticated & Personalized Surfaces
- `/portfolio`: Portfolio management, Concentration Advisor, Portfolio Doctor 360° Health Diagnostic, FY26 Capital Gains Tax-Loss Harvesting Studio, Monte Carlo simulations, and Dividend Calendar
- `/watchlist`: Custom watchlists with real-time price telemetry and alert triggers
- `/alerts`: Price and fundamental event trigger configuration
- `/settings`: Profile, theme preferences, notifications, data export/deletion (DPDP compliant)
- `/admin`: Ingestion pipeline monitoring, worker telemetry, data quality flags, system health

---

## 3. Database Schema Architecture

PostgreSQL is partitioned into schema namespaces for strict data isolation and governance:

1. `core`: `companies`, `index_memberships`, `sectors`, `industries`, `exchanges`
2. `market_data`: `price_history`, `ohlc_daily`, `technical_indicators`, `market_breadth`, `commodities`
3. `fundamentals`: `annual_financials`, `quarterly_financials`, `shareholding_patterns`, `forensic_scores`, `valuation_history`
4. `users`: `user_accounts`, `sessions`, `subscriptions`, `user_preferences`
5. `portfolio`: `portfolios`, `holdings`, `transactions`, `tax_lots`
6. `screener`: `saved_screens`, `community_screens`, `screen_executions`
7. `alerts`: `alert_definitions`, `alert_history`, `notification_logs`
8. `ops`: `ingestion_logs`, `worker_jobs`, `api_budget_tracking`, `data_quality_flags`

---

## 4. Test & Verification Baseline

- **Frontend:** 113 test files, 707 passed (100% green), 0 lint warnings, 0 type errors.
- **Backend:** 728 tests passed (100% green), `ruff` clean, 0 syntax/lint errors.
- **Total Automated Passing Tests:** **1,435 passing tests** across the platform.
- **Accessibility:** Axe-core 15/15 automated checks green; manual keyboard navigation confirmed across modals, tabs, and command palette.
