# Rhea Indian Equity Screener — Launch Readiness Audit (`LAUNCH_AUDIT.md`)

**Branch:** `upgrade/launch-readiness`  
**Audit Standard:** 6-Dimension Launch Audit Rubric (Screener.in-Grade Financial Platform)

---

## Frozen Regression Baseline

- **Timestamp:** 2026-11-25T19:19:29+05:30
- **TypeScript (`npx tsc -p tsconfig.json --noEmit`):** Exit Code `0` (0 errors)
- **Screener Test Suite (`npm run screener:test`):**
  - `tests/screener/goldenDataset.test.ts`: 4/4 passed
  - `tests/screener/formula.test.ts`: 6/6 passed
  - `tests/screener/api.test.ts`: 21/21 passed
  - **Total:** 31/31 tests passed

---

## Gate Status Overview (Current)

| Gate       | Dimension                            | Priority |  Status  | Open Blockers / Criticals                                                     |
| :--------- | :----------------------------------- | :------: | :------: | :---------------------------------------------------------------------------- |
| **Gate 1** | Financial Math & Data Integrity      |   `P0`   | **PASS** | `0 P0`, `0 P1` remaining (`G1-01` resolved in Iteration 2).                   |
| **Gate 2** | Security & AST Screener Sandboxing   |   `P0`   | **PASS** | `0 P0`, `0 P1` remaining (`G2-01`, `G2-02`, `G2-03` resolved in Iteration 1). |
| **Gate 3** | Performance & Query Latency          |   `P1`   | **PASS** | `0 P0`, `0 P1` remaining (`G3-01` resolved in Iteration 2).                   |
| **Gate 4** | UI/UX Density & Frontend Reliability |   `P1`   | **PASS** | `0 P0`, `0 P1` remaining (`G4-01` resolved in Iteration 3).                   |
| **Gate 5** | Compliance, Observability & Ops      |   `P1`   | **PASS** | `0 P0`, `0 P1` remaining (`G5-01` resolved in Iteration 3).                   |
| **Gate 6** | Code Quality & Test Coverage         |   `P2`   | **PASS** | `0 P0`, `0 P1`, `0 P2` open (`G6-01` resolved in Iteration 4).                |

---

## Detailed Findings Log

### Gate 2 — Security & AST Screener Sandboxing

1. **`[G2-01]` `[P0-Blocker]` Passwordless Authentication Bypass in `/api/v1/auth/login`**
   - **Root Cause:** `src/screener/server/routes/auth.ts` destructures `{ email, password }` but queries `users` without `password_hash` and issues a signed JWT without verifying any password.
   - **Fix Applied:** Implemented `hashPassword` & `verifyPassword` using `crypto.scryptSync` + `crypto.timingSafeEqual` in `auth.ts`, added `POST /register`, required password verification on `POST /login`, and updated `seed.ts` to store scrypt password hashes.
   - **Verification Proof:** `tests/screener/api.test.ts` (`Gate 2 Security`) verified 400 on missing password, 401 on wrong password, 200 + JWT on valid login, 403 on FREE tier, 202 on PREMIUM tier.

2. **`[G2-02]` `[P0-Blocker]` Hardcoded Fallback `JWT_SECRET` & Missing `.env` Ignore Rule**
   - **Root Cause:** Both `middleware.ts` and `auth.ts` duplicate `process.env.JWT_SECRET || 'super_secret_jwt_screener_key_2026_sebi_compliant'`. Additionally, root `.gitignore` ignores `/website/.env*` but not `/.env`.
   - **Fix Applied:** Centralized `getJwtSecret()` in `middleware.ts` (fails fast in `NODE_ENV=production` if unset, ephemeral 32-byte random hex in dev/test) and added `.env` / `.env.local` / `.env.*.local` to `.gitignore`.
   - **Verification Proof:** `npx tsc -p tsconfig.json --noEmit` exited `0`; `npm run screener:test` passed 32/32 tests.

3. **`[G2-03]` `[P1-Critical]` Unbounded Rate Limiter Map & Missing HTTP Security Headers**
   - **Root Cause:** `rateLimitMap` in `middleware.ts` never prunes expired IP buckets, causing unbounded memory growth. `app.ts` uses `cors({ origin: '*' })` without `X-Content-Type-Options`, `X-Frame-Options`, or `Referrer-Policy`.
   - **Fix Applied:** Added `pruneRateLimitMap()` with `MAX_RATE_LIMIT_ENTRIES = 10000` cap in `middleware.ts`, added `securityHeadersMiddleware`, and made `CORS_ORIGIN` configurable in `app.ts`.
   - **Verification Proof:** `api.test.ts` asserted `x-content-type-options: nosniff` and `x-frame-options: DENY`.

### Gate 1 — Financial Math & Data Integrity

4. **`[G1-01]` `[P1-Critical]` Corporate Action Adjustment Engine Missing**
   - **Root Cause:** `corporate_actions` rows (`adjustment_factor`) are stored in PostgreSQL and returned in `GET /:symbol`, but no `ExactDecimal` adjustment utility normalizes historical EPS/price series across splits/bonuses.
   - **Fix Applied:** Added `adjustValueForCorporateActions()` using `ExactDecimal` in `src/screener/analytics/ratios.ts`, applying cumulative `SPLIT` & `BONUS` factors strictly for records before `exDate`.
   - **Verification Proof:** `tests/screener/goldenDataset.test.ts` verified cumulative split+bonus adjustments, dividend exclusion, and null safety.

### Gate 3 — Performance & Query Latency

5. **`[G3-01]` `[P1-Critical]` Sequential DB Queries & N+1 Loops in `companies.ts`**
   - **Root Cause:** `GET /:symbol` executes 11 sequential `await pool.query(...)` calls on cache miss. `/sectors/all` and `/intel/super-investors` execute per-row queries inside `Promise.all(rows.map(...))`, and market/sector endpoints bypass Redis.
   - **Fix Applied:** Parallelized all 10 facet queries in `GET /:symbol` via `Promise.all()`, replaced N+1 queries in `/intel/super-investors` (`LEFT JOIN`) and `/sectors/all` (`ROW_NUMBER()` window function), and added Redis caching (`120s-300s` TTL) to `/market/indices`, `/market/indices/all`, `/sectors/tree`, `/sectors/summary`, `/sectors/all`, `/intel/super-investors`, and `/intel/bulk-deals`.
   - **Verification Proof:** `npx tsc -p tsconfig.json --noEmit` exited `0`; `npm run screener:test` passed 33/33 tests.

### Gate 4 — UI/UX Density & Frontend Reliability

6. **`[G4-01]` `[P1-Critical]` Stub `exportScreenCsv()` & Unescaped `innerHTML` in `client/app.js`**
   - **Root Cause:** `exportScreenCsv()` only calls `alert(...)` instead of downloading real screener results. Dynamic company names/formulas are interpolated directly into `innerHTML`.
   - **Fix Applied:** Added `escapeHtml()` helper in `src/screener/client/app.js` and applied it to `renderScreenerResults()`, stored `window.__lastScreenResults`, and replaced the `exportScreenCsv()` stub with RFC-4180 CSV Blob generation & download.
   - **Verification Proof:** `npm run screener:test` (33/33 passing) & `npx tsc --noEmit` (0 errors).

### Gate 5 — Compliance, Observability & Ops

7. **`[G5-01]` `[P1-Critical]` Structured JSON Logging & Prometheus Request/Queue Metrics**
   - **Root Cause:** Server logs plain text strings without correlation IDs; `/metrics` does not expose HTTP request counters, latency histograms/summaries, or job queue depth/DLQ counts.
   - **Fix Applied:** Added `observabilityMiddleware` & `logStructuredJson()` in `src/screener/server/middleware.ts`, `jobQueue.getStats()` in `src/screener/worker/queue.ts`, mounted telemetry in `app.ts`, and exported `rhea_screener_http_requests_total`, `rhea_screener_http_errors_total`, `rhea_screener_http_request_duration_ms_sum`, `rhea_screener_job_queue_dlq_total`, and `rhea_screener_job_queue_completed_total` in `GET /metrics`.
   - **Verification Proof:** `tests/screener/api.test.ts` verified `x-request-id` correlation header and Prometheus counters in `/metrics`.

---

## Iteration History

- **Baseline:** Recorded 31/31 passing tests, 0 TypeScript errors on branch `upgrade/launch-readiness`.
- **Iteration 1 (Gate 2 Security):** Resolved `G2-01`, `G2-02`, `G2-03`. Verified 32/32 tests passing, 0 TS errors.
- **Iteration 2 (Gates 1 & 3 Math & Perf):** Resolved `G1-01`, `G3-01`. Verified 33/33 tests passing, 0 TS errors.
- **Iteration 3 (Gates 4 & 5 Frontend & Observability):** Resolved `G4-01`, `G5-01`. Verified 33/33 tests passing, 0 TS errors. **All Gates 1–5 P0/P1 resolved.**
- **Iteration 4 (Gate 6 Code Quality & Coverage):** Eliminated `any` types & unused locals in `src/screener/worker/excelModel.ts` with `CompanySummaryRow` and `FinancialStatementModelRow`, and added direct SpreadsheetML 5-tab model + error-path tests in `tests/screener/api.test.ts`. Verified 34/34 tests passing, 0 TS errors. **All 6 Gates PASS.**
