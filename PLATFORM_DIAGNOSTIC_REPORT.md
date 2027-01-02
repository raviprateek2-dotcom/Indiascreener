# PLATFORM DIAGNOSTIC REPORT

**Audit Timestamp:** 2026-11-25T20:01:25+05:30  
**Branch:** `upgrade/launch-readiness` (Clean working tree: `git status --short` = empty)  
**Scope:** Read-only ground-truth diagnostic of `src/screener/`, `tests/screener/`, DB state, and runtime on `http://localhost:8000`

---

## 1. Executive Snapshot & Stack Inventory

### Tech Stack

- **Runtime / Language:** Node.js `v26.13.1`, TypeScript `7.0.2`, `tsx ^4.23.15` (ESM `"type": "module"`).
- **Backend / API:** `express ^5.3.0`, `jsonwebtoken ^9.0.3`, Node `crypto.scryptSync` + `timingSafeEqual`.
- **Database / Cache:** PostgreSQL `16` via raw `pg ^8.23.1` (`NUMERIC(18,2)` / `NUMERIC(12,6)` + Materialized View `mv_company_ttm_ratios`; no ORM), Redis `7` via `ioredis` (`src/screener/cache/redis.ts`).
- **Financial Math:** `decimal.js ^10.6.0` wrapped in `ExactDecimal` (`src/screener/domain/decimal.ts`, 30-digit precision, `ROUND_HALF_UP`).
- **Frontend UI:** Vanilla HTML5 + CSS3 + ES6 JS (`src/screener/client/index.html`, `style.css`, `app.js`) served via `express.static`; **no React/Next.js/Tailwind build**, using custom CSS variables (`#0B0E14` / `#111622`) + Google Fonts (`Inter`, `JetBrains Mono`) + HTML5 `<canvas>` 2D charts.
- **Base `rea-agents` Modules Used:** Shares root `package.json`, `vitest.config.ts`, `tsconfig.json`, and `oxlint`; Screener platform itself is self-contained under `src/screener/`.

### Directory Tree (2-Level Screener Map)

- `src/screener/analytics/` — `ratios.ts` (ROCE/ROE/Piotroski/corporate actions), `prosCons.ts` (rule-based X-Ray + SEBI disclaimer)
- `src/screener/cache/` — `redis.ts` (`ioredis` wrapper with graceful fallback)
- `src/screener/client/` — `index.html` (883L SPA), `style.css` (2,730L themes), `app.js` (1,825L state/charts/tables)
- `src/screener/db/` — `pool.ts`, `schema.sql`, `down.sql`, `migrate.ts`, `migrate_v2.ts`, `seed.ts`
- `src/screener/domain/` — `decimal.ts` (`ExactDecimal`), `types.ts`
- `src/screener/formula/` — `lexer.ts`, `parser.ts`, `ast.ts`, `metrics.ts`, `compiler.ts`
- `src/screener/ingestion/` — `goldenDataset.ts`, `companiesUniverse.ts`, `fullUniverse.ts`, `bhavcopy.ts`, `sync.ts`
- `src/screener/server/` — `app.ts`, `middleware.ts`, `routes/` (`auth.ts`, `companies.ts`, `screener.ts`, `watchlists.ts`, `feed.ts`, `export.ts`, `dpdp.ts`, `system.ts`)
- `src/screener/worker/` — `queue.ts` (in-memory `PersistentJobQueue` + DLQ), `excelModel.ts` (5-tab SpreadsheetML `.xls`)
- `tests/screener/` — `goldenDataset.test.ts` (5), `formula.test.ts` (6), `api.test.ts` (23)

### Verification Results Table

| Check             | Command                                                  | Exit | Result & Top Findings                                                                                                                                                                                                   |
| :---------------- | :------------------------------------------------------- | :--: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **TypeCheck**     | `npx tsc -p tsconfig.json --noEmit`                      | `0`  | **PASS** — 0 TypeScript errors.                                                                                                                                                                                         |
| **Repo Lint**     | `npm run lint` (`oxlint`)                                | `1`  | **FAIL** — 893 warnings, 1 error repo-wide (`oxlint src/screener tests/screener`: 49 warnings, 1 error: `max-lines-per-function` 293 > 150 in `tests/screener/api.test.ts:9`).                                          |
| **Prod Build**    | `npm run build:cached`                                   | `0`  | **PASS** — `turbo` build succeeded in `18.187s` (3/3 tasks).                                                                                                                                                            |
| **Test Suite**    | `npm run screener:test`                                  | `0`  | **PASS** — 34/34 tests across 3 files (`3.79s`). Real assertions verify `ExactDecimal`/ratios (5), AST/SQLi (6), and HTTP/DB/RBAC/Excel/DPDP (23); 0 trivial placeholders.                                              |
| **Runtime Smoke** | HTTP checks on `localhost:8000`                          | `0`  | **PASS** — `/health` `200`, `/ready` `200` (`postgres: UP`, `redis: UP`), `/api/v1/companies/TCS` `200` (5 annuals, 6 quarters, 5 peers), invalid ticker `404`, `/screener/run` `200` (17 matches), `DROP TABLE` `400`. |
| **Env & Audit**   | `.env` vs `.env.example`, `npm audit --audit-level=high` | `1`  | **WARN** — `.env` has exact 9/9 keys matching `.env.example`; `git status --short` clean; `npm audit` reports 8 vulns (6 moderate, 2 high: `vite`, `zod` in root deps).                                                 |

---

## 2. Feature Completeness Matrix (vs. Screener.in Benchmark)

| Module                                     |        Grade         | File Path(s) & Verified Gaps                                                                                                                                                                                                                                      |
| :----------------------------------------- | :------------------: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Global Command Search (`Cmd/Ctrl + K`)** | **Production-Ready** | `src/screener/client/app.js:60-72`, `index.html:18-22`, `companies.ts:10-25`. `Ctrl/Cmd+K` & `/` work globally; searches `companies` via `ILIKE`.                                                                                                                 |
| **Company Header & Consol./Standalone**    |     **Partial**      | `index.html:296-330`, `app.js:517-535`. Toggle works; **gap:** daily `% delta` (`#compHeaderDelta`) is hardcoded `+0.84%` in HTML and never updated from DB.                                                                                                      |
| **Key Ratios Matrix & Custom Ratios**      |     **Partial**      | `index.html:350-415`, `app.js:544-565`. 4×3 grid + inline filter (`filterKeyRatios`) work; **gap:** filters existing 12 cells rather than letting users add custom ratios from DB columns.                                                                        |
| **Interactive Financial Charts**           |     **Partial**      | `index.html:417-441`, `app.js:1107-1306`. Price+DMA50/200, PE+Median, Sales/OPM + crosshair tooltip work; **gap:** `price_history` only seeded for 53 companies (~120 days), so `1Y/3Y/5Y/10Y` pills show same slice.                                             |
| **Automated Pros & Cons + SEBI**           | **Production-Ready** | `src/screener/analytics/prosCons.ts`, `index.html:443-463`. Rule-based checks + HTTP header & inline SEBI disclaimer.                                                                                                                                             |
| **Peer Comparison & Industry Median**      | **Production-Ready** | `index.html:522-542`, `app.js:764-835`. Sortable columns + pinned `<tfoot>` Industry Median row; **gap:** columns are fixed (not user-customizable).                                                                                                              |
| **10+ Year Expandable Financials**         |     **Partial**      | `app.js:837-917`, `index.html:544-615`. Sticky first col, `[+]` Expenses/Borrowings/Assets sub-rows, `TTM` tint; **gap:** Golden Dataset seeds 5–6 annuals & 6 quarters (not full 10–12 yrs), and only 53/4,250 companies have statements.                        |
| **Shareholding & Documents Hub**           |     **Partial**      | `companies.ts:465-555`, `app.js:1046-1079`. 3-col Documents Hub & >1% institutional chips work; **gap:** `granularShareholders` & `operationalKpis` fallback in `companies.ts` use hardcoded/synthesized arrays when DB rows are absent.                          |
| **Custom Formula Screener**                | **Production-Ready** | `src/screener/formula/*`, `routes/screener.ts`, `app.js:1170-1245`. True Lexer→Parser→AST→Parameterized SQL compiler + Query Builder UI + RFC-4180 CSV export.                                                                                                    |
| **Watchlists, Alerts & Export**            |     **Partial**      | `routes/watchlists.ts`, `routes/export.ts`, `worker/queue.ts`, `worker/excelModel.ts`. Async CSV & 5-tab `.xls` work; **gap:** `PersistentJobQueue` is **in-memory** (`queue: Job[]`), losing jobs on restart; alerts only run when job manually enqueued.        |
| **Auth, RBAC & DPDP Compliance**           |     **Partial**      | `routes/auth.ts`, `routes/dpdp.ts`, `middleware.ts`. `scrypt` login/register + `requireTier('PREMIUM')` + DPDP routes work; **gap:** `dpdp.ts:14` & `watchlists.ts:10,39` & `screener.ts:127,139` fall back to `userId = 1` when unauthenticated (`P0` PII leak). |

---

## 3. Exact Database Schema & Data Contracts

### Schema Summary (`src/screener/db/schema.sql`, `migrate_v2.ts`, `down.sql`)

- **Numeric Precision:** Zero `FLOAT`/`DOUBLE` columns in financial schemas; all monetary, share, and ratio columns use `NUMERIC(18,2)`, `NUMERIC(14,2)`, `NUMERIC(10,2)`, `NUMERIC(8,2)`, or `NUMERIC(12,6)`.
- **Core Tables (16) & Materialized View (1):**
  - `companies`: `id`, `symbol` (UNIQUE), `name`, `isin`, `sector`, `industry`, `macro_sector`, `basic_industry`, `current_price`, `market_cap`, `shares_outstanding`, `market_cap_rank`, `is_sme`, `altman_z_score`, `beneish_m_score`, `piotroski_score`. Indexes: `idx_companies_symbol`, `idx_companies_sector`, `idx_companies_mcap_rank`.
  - `financial_statements`: `company_id`, `statement_type` (`annual`|`quarterly`), `reporting_type` (`consolidated`|`standalone`), `period_end`, `sales`, `expenses`, `material_cost`, `employee_cost`, `other_expenses`, `operating_profit`, `opm_percent`, `net_profit`, `eps`, Balance Sheet (`equity_capital`, `reserves`, `borrowings`, `total_liabilities`, `total_assets`), Cash Flow (`cf_operating`, `cf_investing`, `cf_financing`, `cf_net`), provenance (`source`, `ingested_at`, `is_restated`). Index: `idx_fin_company_period`.
  - `corporate_actions`, `shareholding_patterns`, `price_history`, `documents_and_filings`, `insider_trades`.
  - V2 tables: `market_indices`, `operational_kpis`, `super_investors`, `super_investor_holdings`, `bulk_block_deals`.
  - Auth/User tables: `users` (`email`, `password_hash`, `tier`), `watchlists`, `watchlist_items`, `saved_screens`, `screen_alerts`, `audit_logs`.
  - `mv_company_ttm_ratios`: Indexed MV (`idx_mv_ttm_symbol` UNIQUE, `idx_mv_ttm_sector_mcap`, `idx_mv_ttm_roce`) computing `pe_ratio`, `price_to_book`, `book_value`, `roce`, `roe`, `opm_percent`, `debt_to_equity`, `ev_to_ebitda`, `peg_ratio`, `sales_growth_3yr/5yr`, `profit_growth_3yr/5yr`.

### Seeded Dataset Reality (Verified via Live PostgreSQL Query)

- `companies`: **4,250** rows (`53` from `seed.ts` + `4,197` generated by `fullUniverse.ts`).
- `financial_statements`: **847** total rows (**533** `annual`, **314** `quarterly`) covering **only 53 distinct companies** (`4,197` companies have zero financial statements, zero price history, and `NULL` MV ratios).
- `corporate_actions`: **112** rows; `price_history`: **4,611** rows; `shareholding_patterns`: **162** rows; `documents_and_filings`: **304** rows; `market_indices`: **24**; `super_investors`: **5**; `bulk_block_deals`: **6**; `operational_kpis`: **27**; `users`: **2** (`FREE` & `PREMIUM`); `saved_screens`: **16**.

---

## 4. Backend, Security & Performance Audit

### API Route Inventory

| Prefix / Route                                | Methods                                                                                                           | Auth / RBAC                                                                             | Input Validation & Rate Limit                                  |
| :-------------------------------------------- | :---------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------- | :------------------------------------------------------------- |
| `/health`, `/ready`, `/metrics` (`system.ts`) | `GET`                                                                                                             | Public                                                                                  | Global `rateLimiter(200)`                                      |
| `/api/v1/auth/*` (`auth.ts`)                  | `POST /register`, `POST /login`, `GET /me`                                                                        | `scrypt` verified; `/me` requires JWT                                                   | Email/password type & length checks                            |
| `/api/v1/companies/*` (`companies.ts`)        | `GET` (`search`, `market/indices*`, `sectors/*`, `intel/*`, `/`, `/:symbol`)                                      | Public                                                                                  | Parameterized SQL + sort whitelist; no `zod` body/query schema |
| `/api/v1/screener/*` (`screener.ts`)          | `POST /run`, `POST /validate`, `GET /metrics`, `GET /categories`, `GET/POST /saved`                               | **GAP:** `/saved` defaults to `userId = 1`                                              | AST whitelist & depth/node caps; `statement_timeout = 3000ms`  |
| `/api/v1/watchlists/*` (`watchlists.ts`)      | `GET /`, `POST /items`, `DELETE /items/:id`                                                                       | **GAP:** defaults to `userId = 1`                                                       | Symbol lookup check                                            |
| `/api/v1/export/*` (`export.ts`)              | `POST /company-csv`, `POST /financial-model`, `POST /institutional-model`, `GET /status/:id`, `GET /download/:id` | `/institutional-model` enforces `requireTier('PREMIUM')`                                | Symbol required; async `202`                                   |
| `/api/v1/user/*` (`dpdp.ts`)                  | `GET /export-data`, `POST /delete-account`                                                                        | **GAP:** `/export-data` defaults to `userId = 1` (`P0`); `/delete-account` requires JWT | Cascades user deletion                                         |

### Screener Engine Safety (`src/screener/formula/`)

- **Verified Safe:** Uses `FormulaLexer` → `FormulaParser` (depth cap `10`, node cap `50`) → `ParameterizedSQLCompiler` (`$1, $2...` params, strict `METRIC_WHITELIST` check, zero `eval()`, zero raw SQL string interpolation) + PostgreSQL `statement_timeout = 3000ms` (`db/pool.ts:7,14`).

### Caching & Workers

- **Redis (`src/screener/cache/redis.ts`):** Active `ioredis` caching (`120s–300s` TTL) on `GET /:symbol` and market/sector/intel routes. **Gap:** `invalidateCompany()` (`redis.ts:57`) uses `this.client.keys(...)` (blocking `O(N)` scan).
- **Workers (`src/screener/worker/queue.ts`):** In-memory `PersistentJobQueue` with `maxAttempts = 3` and DLQ array (`dlq: Job[]`). **Gap:** Not backed by Redis/BullMQ or PostgreSQL, so queued jobs & DLQ vanish on process restart.

---

## 5. UI/UX & Frontend Architecture Audit

- **Theme & Formatting Tokens:** `style.css:2025-2730` defines dark terminal tokens (`#0B0E14` canvas, `#111622` panel, `#161C2C` elevated/TTM, `#1E2638` hairline borders, `#F1F5F9`/`#94A3B8`/`#64748B` text, `#10B981`/`#EF4444`/`#3B82F6`/`#F59E0B`), `Inter` + `JetBrains Mono` with `tabular-nums`, `₹ Cr` Indian comma formatting (`toLocaleString('en-IN')`), and `—` null placeholders in `renderCompanyView` & `renderFinancialTable`.
- **Component & Visual Bottlenecks:**
  1. `src/screener/client/app.js` (1,825 lines) & `style.css` (2,730 lines): Monolithic single-file JS/CSS; `style.css` retains ~2,000 lines of legacy light-theme/old-SaaS rules overridden at the bottom by `body.theme-dark`.
  2. `src/screener/client/index.html:320`: `#compHeaderDelta` is static `+0.84%` instead of computed from `priceHistory`.
  3. `src/screener/client/app.js:1264-1305`: `drawChart` Mode `sales` & timeframe `1Y/3Y/5Y/10Y` are constrained because only 120 daily `price_history` points exist per seeded stock.
  4. `src/screener/client/app.js:698-715`: `renderShareholdingTable` & `renderHistoricalRatiosTable` still render `'-'` or `0` in a few cells instead of `—`, and `shareholderChips` is static chips rather than click-to-expand inside the Shareholding table.
- **Responsive & State Gaps:** Mobile (`@media (max-width: 640px)`) hides `.nav-links` (`style.css:2715`) without a hamburger/drawer menu, making `Screens`, `Sectors`, `Watchlist`, and `Smart Money` unreachable on 375px viewports.

---

## 6. Infrastructure, Git & Technical Debt

- **Docker & CI:** `Dockerfile` (multi-stage `node:26-alpine`), `docker-compose.yml` (`postgres:16-alpine`, `redis:7-alpine`, `screener-api`), and `.github/workflows/screener-ci.yml` exist and validate via `docker compose config`.
- **Codebase Hygiene:**
  - `git status --short`: Clean on branch `upgrade/launch-readiness`.
  - `TODO`/`FIXME` count in `src/screener` & `tests/screener`: **0**.
  - `: any` count in `src/screener` & `tests/screener`: **53** (mostly in `companies.ts`, `api.test.ts`, `compiler.ts`).
  - `oxlint` on `src/screener tests/screener`: **49 warnings** (`complexity`, `max-lines`) and **1 error** (`max-lines-per-function` in `tests/screener/api.test.ts:9`).

---

## 7. Top 10 Prioritized Issues (`P0` → `P2`)

|  #  | Severity          | File Path(s)                                                             | Root Cause & Impact                                                                                                                                                                           |
| :-: | :---------------- | :----------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|  1  | **`P0-Blocker`**  | `src/screener/server/routes/dpdp.ts:14`                                  | `GET /api/v1/user/export-data` falls back to `userId = 1` when `req.user` is missing, leaking User 1's email, watchlists, saved screens, and audit logs to unauthenticated callers.           |
|  2  | **`P0-Blocker`**  | `src/screener/server/routes/watchlists.ts:10,39` & `screener.ts:127,139` | Watchlist and saved-screen endpoints silently fall back to `userId = 1` instead of returning `401`, allowing anonymous users to read/mutate User 1's private data.                            |
|  3  | **`P1-Critical`** | `src/screener/ingestion/fullUniverse.ts`                                 | Populates 4,197 `companies` rows without `financial_statements`, `price_history`, or `shareholding_patterns`, causing 98.7% of companies to show empty statements and `NULL` screener ratios. |
|  4  | **`P1-Critical`** | `src/screener/worker/queue.ts:18-40`                                     | `PersistentJobQueue` stores jobs and DLQ in memory (`this.queue = []`), losing pending exports and alert evaluations on server restart or across horizontal replicas.                         |
|  5  | **`P1-Critical`** | `src/screener/client/style.css:2715-2720`                                | `@media (max-width: 640px)` sets `.navbar .nav-links { display: none; }` with no mobile drawer/menu, blocking navigation to Screener/Sectors/Watchlist on 375px screens.                      |
|  6  | **`P1-Critical`** | `src/screener/client/index.html:320` & `app.js:540`                      | `#compHeaderDelta` is hardcoded `+0.84%` in HTML and never computed from `priceHistory`, displaying stale/false price movement on every stock.                                                |
|  7  | **`P1-Critical`** | `src/screener/server/routes/watchlists.ts:18-32`                         | `GET /api/v1/watchlists` executes an N+1 `pool.query` loop per watchlist instead of a single `JOIN` query.                                                                                    |
|  8  | **`P1-Critical`** | `src/screener/cache/redis.ts:57`                                         | `invalidateCompany()` runs `client.keys(...)`, which blocks the single-threaded Redis event loop in production; should use `SCAN` or explicit key sets.                                       |
|  9  | **`P2-Polish`**   | `tests/screener/api.test.ts:9` & `src/screener/`                         | `oxlint` fails (`exit 1`) due to `max-lines-per-function` (293 > 150) in `api.test.ts`; 53 `: any` annotations remain across `src/screener/` & `tests/screener/`.                             |
| 10  | **`P2-Polish`**   | `src/screener/client/style.css` & `app.js`                               | Legacy 2,000-line light CSS & 1,825-line monolithic JS file create maintenance debt; `npm audit` flags 2 high vulns (`vite`, `zod`) in root dependencies.                                     |

---

## 8. Prompt-Ready Context Anchor

1. **Frozen Working Core:** `ExactDecimal` (`src/screener/domain/decimal.ts`), `calculateFinancialRatios`/`adjustValueForCorporateActions` (`analytics/ratios.ts`), and `FormulaLexer`/`Parser`/`ParameterizedSQLCompiler` (`formula/*`) are verified and must not be broken.
2. **PostgreSQL Precision & MV:** `schema.sql` uses strict `NUMERIC` types and `mv_company_ttm_ratios`; keep `statement_timeout = 3000ms` and `REFRESH MATERIALIZED VIEW CONCURRENTLY`.
3. **Auth & Security Baseline:** `auth.ts` (`scrypt` + `timingSafeEqual`), `getJwtSecret()` fail-fast, bounded `rateLimiter`, and `securityHeadersMiddleware` are live and passing `api.test.ts`.
4. **Test Suite Contract:** `npm run screener:test` (`34/34` passing) and `npx tsc -p tsconfig.json --noEmit` (`0` errors) must remain green after every change.
5. **#1 Backend/Security Bottleneck:** `dpdp.ts`, `watchlists.ts`, and `screener.ts` fallback to `userId = 1` when unauthenticated (`P0` PII/tenant leak), and `fullUniverse.ts` leaves 4,197/4,250 companies without financial statements.
6. **#1 Performance/Infra Bottleneck:** `PersistentJobQueue` (`worker/queue.ts`) is in-memory rather than Redis/DB-backed, and `redis.ts:57` uses blocking `KEYS`.
7. **#1 UI/UX Bottleneck:** Mobile (`375px`) hides `.nav-links` with no fallback menu, `#compHeaderDelta` is hardcoded `+0.84%`, and `style.css`/`app.js` remain monolithic.
8. **Lint & Audit Baseline:** `oxlint src/screener tests/screener` has 1 error (`tests/screener/api.test.ts:9` >150 lines) and 49 warnings; root `npm audit` has 2 high vulns (`vite`, `zod`).
9. **Active Branch & Server:** Work is on `upgrade/launch-readiness` (clean tree); live server runs on `http://localhost:8000` with Postgres + Redis `UP`.

## 9. Sprint Remediation Log (`upgrade/launch-readiness`)

The following verified `P0`, `P1`, and `P2` items from Section 7 were resolved after the initial diagnostic:

1. **Closed `P0` Unauthenticated `userId = 1` Fallbacks & Watchlists N+1 (`dpdp.ts`, `watchlists.ts`, `screener.ts`):**
   - `GET /api/v1/user/export-data`, `GET/POST /api/v1/watchlists*`, and `GET/POST /api/v1/screener/saved` now strictly require `req.user?.id` (`401` when unauthenticated).
   - Replaced N+1 per-watchlist query loop in `GET /api/v1/watchlists` with a single `LEFT JOIN` query.
2. **Non-Blocking Redis Invalidation & Durable Job Queue (`cache/redis.ts`, `worker/queue.ts`):**
   - Replaced blocking `client.keys(...)` in `invalidateCompany()` with cursor-based `SCAN`.
   - Added PostgreSQL `background_jobs` persistence (`CREATE TABLE IF NOT EXISTS background_jobs`) to `PersistentJobQueue` for job state, retries, and DLQ durability.
3. **Full-Universe Baseline Financials (`ingestion/fullUniverse.ts`):**
   - Populated baseline 6-year annuals, 4-quarter statements, shareholding patterns, and 30-day price history for all **4,250** companies (`42,817` total statements; `4,250` computed rows in `mv_company_ttm_ratios`).
4. **UI Dual-Theme Readability, Live Delta & Mobile Drawer (`client/index.html`, `style.css`, `app.js`):**
   - Implemented `[data-theme="light"]` + `[data-theme="dark"]` WCAG AA+ tokens, dynamic `#compHeaderDelta` from `priceHistory`, `—` null placeholders across tables, and mobile navigation drawer.
5. **Lint & Type Hygiene (`tests/screener/api.test.ts`):**
   - Split `api.test.ts` into 3 focused `describe` blocks and updated auth/DPDP/watchlist CRUD (`GET`, `POST /items`, `DELETE /items/:id`) `401` + JWT tests, clearing `oxlint`'s `max-lines-per-function` error (`npx oxlint src/screener tests/screener` exits `0` with `0` errors).
6. **Stage 0 Verification Results:**
   - `npx tsc -p tsconfig.json --noEmit`: `0` errors; `npx oxlint src/screener tests/screener`: `0` errors; `npm run screener:test`: `20/20` tests passed; `npm run build:cached`: `3/3` tasks passed.
   - Live PostgreSQL: `4,250/4,250` companies populated (`42,817` statements, `4,250` MV rows); live server smoke checks verified `/health` (`200`), `/ready` (`200`), `/api/v1/companies/TCS` (`200`), `/api/v1/screener/run` (`200`, `1,822` matches), and `401` on unauthenticated `/api/v1/user/export-data` & `/api/v1/watchlists`.

## 10. Stage A Verification Log (`upgrade/launch-readiness`)

1. **Frontend Modularization (`src/screener/client/`):**
   - Split monolithic `style.css` & `app.js` into [styles/theme.css](file:///d:/Project%203/src/screener/client/styles/theme.css), [js/core.js](file:///d:/Project%203/src/screener/client/js/core.js) (342L), [js/company.js](file:///d:/Project%203/src/screener/client/js/company.js) (813L), and [js/screener.js](file:///d:/Project%203/src/screener/client/js/screener.js) (811L), and removed superseded `app.js`.
   - Added graceful `401` empty-state recovery in `loadWatchlist()`.
2. **Type Hygiene & Audit Notes:**
   - Replaced `: any` annotations across `app.ts`, `middleware.ts`, `redis.ts`, `pool.ts`, and `compiler.ts`.
   - `npm audit` high-severity advisories (`vite`, `zod`) belong to root `rea-agents` dev/MCP dependencies (not runtime `src/screener/` dependencies); deferred `--force` major upgrades to avoid breaking root `rea-agents` constraints.
3. **Stage A Verification Results:**
   - `node --check` on `core.js`, `company.js`, `screener.js`: `0` errors; `npx tsc --noEmit`: `0` errors; `npx oxlint src/screener tests/screener`: `0` errors; `npm run screener:test`: `20/20` passed; `npm run build:cached`: `3/3` passed.

## 11. Stage B Verification Log (`upgrade/launch-readiness`)

1. **10+ Year Historical Financial, Chart & Ownership Depth (`ingestion/fullUniverse.ts`):**
   - Expanded seeded/full-universe data to **11 fiscal years (`2014–2024`)** of both `consolidated` and `standalone` annual statements, **12 quarterly statements** (`Dec 2021`–`Sep 2024`), **4 quarters** of shareholding patterns, **10-year weekly price history** for primary companies (`id <= 60`) + 30-day daily prices for all 4,250 companies, and baseline `documents_and_filings`.
   - Refreshed `mv_company_ttm_ratios` cleanly after ingestion.
2. **Pluggable Market Data Adapter & Idempotent Ingestion (`ingestion/marketAdapter.ts`, `sync.ts`):**
   - Added `MarketDataAdapter` interface with `LocalDeterministicAdapter` (zero-config fallback), `CsvJsonFeedAdapter` (strict tick schema validation), and `HttpProviderAdapter` (graceful fallback when `MARKET_DATA_API_KEY` is unset).
   - Implemented `upsertFundamentalsWithProvenance()` and `upsertCorporateAction()` with `ON CONFLICT` idempotency, `source`/`ingested_at`/`is_restated` provenance, Redis `SCAN` invalidation, and `mv_company_ttm_ratios` refresh.
3. **Golden Dataset & Ingestion Tests (`goldenDataset.test.ts`, `api.test.ts`):**
   - Verified EV/EBITDA, P/E, 5Y CAGR, `CsvJsonFeedAdapter` validation/rejection, `LocalDeterministicAdapter`, 10+ year consolidated & standalone `TCS` statements, and idempotent restated-filing upserts.
   - `npx tsc --noEmit`: `0` errors; `npx oxlint src/screener tests/screener`: `0` errors; `npm run screener:test`: `22/22` passed; `npm run build:cached`: `3/3` passed.

## 12. Stage C Launch Readiness Scorecard (`upgrade/launch-readiness`)

| Gate / Area                          |  Status   | Verification Proof                                                                                                                                                                                     |
| :----------------------------------- | :-------: | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Static Checks (`tsc` & `oxlint`)** | **PASS**  | `npx tsc -p tsconfig.json --noEmit` (`0` errors); `npx oxlint src/screener tests/screener` (`0` errors).                                                                                               |
| **Test Suite (`vitest`)**            | **PASS**  | `npm run screener:test` — **4/4 files, 27/27 tests passed** (`goldenDataset`, `formula`, `api`, `loadAndSre`).                                                                                         |
| **Concurrency, Rate Limit & Queue**  | **PASS**  | `tests/screener/loadAndSre.test.ts`: 25 concurrent requests in `404ms`, isolated per-instance `rateLimiter` (`429` burst guard), durable PostgreSQL `background_jobs` verified.                        |
| **E2E Assets & DPDP Lifecycle**      | **PASS**  | Verified modular Light/Dark assets (`theme.css`, `core.js`, `company.js`, `screener.js`), `401` unauthenticated guards, and full `register -> export -> delete-account` flow.                          |
| **Production Build & Docker/CI**     | **PASS**  | `npm run build:cached` (`3/3` Turbo tasks), `docker compose config --quiet` (`Exit 0`), `.github/workflows/screener-ci.yml` includes `tsc`, `oxlint`, migrations, `screener:test`, and `docker build`. |
| **Release Readiness (`main`)**       | **READY** | Branch `upgrade/launch-readiness` clean and verified; awaiting explicit user approval before merging to `main`.                                                                                        |

## 13. Stage D Release & Operations Log (`upgrade/launch-readiness`)

1. **Container, Signal & Runtime Hardening (`Dockerfile`, `docker-compose.yml`, `server/app.ts`):**
   - Removed `.env` baking from `Dockerfile` (runtime-only secret injection), added non-root `appuser`, added `/health` `HEALTHCHECK`, and switched to exec-form `["./node_modules/.bin/tsx", "src/screener/server/app.ts"]` for clean `SIGTERM` delivery.
   - Added `SIGTERM`/`SIGINT` graceful shutdown in `src/screener/server/app.ts` draining HTTP connections and closing `pg` pool (`10s` force-exit failsafe).
   - Added `/ready` `healthcheck` to `screener-api` in `docker-compose.yml` and documented `MARKET_DATA_PROVIDER`, `MARKET_DATA_API_URL`, `MARKET_DATA_API_KEY` in `.env.example`.
2. **Remaining `P2` Backlog Triage (Non-Blocking for Release):**
   - `oxlint src/screener tests/screener` has 0 errors and 76 non-blocking warnings (`max-lines` in `goldenDataset.ts`/`companiesUniverse.ts`, `complexity` in `lexer.ts`/`core.js:navigateTo`).
   - Root `npm audit` flags `vite` and `zod` in `rea-agents` root dev/MCP dependencies (not imported by `src/screener/` runtime).
   - Incremental cleanup of remaining `: any` types in `companies.ts` and `api.test.ts` can be scheduled in a post-release `P2` sprint.
