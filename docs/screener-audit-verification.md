# Remediation working-tree verification — 28 Dec 2026

## Provenance

Repository: Indiascreener (formerly Indiscreener; stable GitHub repository ID 1327519488). Branch: fix/indiscreener-audit-p0-p1. Before this remediation batch the remote branch pointed at 90715fa2b78298d7dd62637ca6136f714bde6ce9, four commits ahead of bb897291799d2b8c82861d10670a5f94f066d3b7 and zero behind. All four commit IDs and subjects were confirmed. A clean, single-branch shallow checkout at the exact remote head was used for the working-tree changes. The original Windows worktree was not changed. The independent prior report for Indiscreener-Source was on a different repository and is not evidence for this target.

## Executed verification

Local environment used Node v24.24.0 and npm 11.21.3, install scripts disabled for the locked dependency installation, with no configured production database/Redis/AI provider credentials. API-origin overrides pointed at loopback. Docker was unavailable; a subsequent isolated TCP-only PostgreSQL 16.16 and Redis 7.4.2 environment was provisioned for the database integration gate.

| Command / check | Result | Evidence boundary |
| --- | --- | --- |
| Root npm ci --ignore-scripts | PASS; 474 packages installed | Local dependency install |
| Web npm ci --ignore-scripts | PASS; 84 packages installed | Local dependency install |
| node scripts/audit/check_no_synthetic_ui.mjs | PASS | Guard also ran independently on all 114 applicable source/guard blobs from the original head; exact Git blob SHA match 114/114 |
| python -m unittest discover -s pipeline/tests -v | PASS, 8 tests | Mocked/offline Telegram transport, calendar and publisher safety |
| node scripts/sync-screener-profiles.mjs --check | PASS | Repository profile synchronization |
| npm run typecheck | PASS | Root typecheck rerun after TypeScript calendar changes |
| npx oxlint src/screener tests/screener --quiet | PASS | Screener lint |
| Vitest selected offline suites, no file parallelism | PASS, 15 files / 64 tests | Analytics, formula, calendar, EOD pipeline, scheduler mock, status, research fixture and other isolated tests |
| Vitest auditRemediation.test.ts -t E66 | PASS, 3 tests; 20 filtered out | Mocked DB and non-trading/uncovered-year behavior; not full integration verification |
| Web npm run typecheck | PASS | Generated tsbuildinfo ignored |
| Web npm test | PASS, 4 files / 25 tests | Web unit tests |
| Web npm run build | PASS; Next.js 15.5.31, 26/26 static pages generated | Repeated against the running isolated API after DB/Redis verification. Edge runtime static generation warning was non-blocking. |
| git diff --check / git diff --cached --check | PASS | Whitespace and tracked cache removal |
| Initial migration, rollback, re-apply, V2, V3, golden seed, full universe seed | PASS on clean disposable database | The sandbox rejected the tsx CLI Unix socket; the identical migration and seed entrypoints were run directly with `node --import tsx`. Synthetic data stayed local. |
| Full backend `vitest run --no-file-parallelism tests/screener` | PASS, 25 files / 136 tests | Real PostgreSQL 16.16 and Redis 7.4.2, isolated Redis flushed before suite; includes 9 maintenance-budget unit cases, real HTTP auth, metrics, isolation and concurrency tests. |
| `node --import tsx scripts/audit/check_web_api_contracts.ts` | PASS, 13/13 serialized local HTTP checks | Actual frontend API client and Zod schemas against an isolated running API. Loopback restriction prevents accidental production use. Added to CI. |
| Docker production image build | NOT RUN LOCALLY | Docker not present; must pass exact-commit CI. |
| Cloud staging paired identities, cloud latency/load, device and owner/provider evidence | NOT CERTIFIED BY LOCAL TESTS | Requires authorized isolated staging/owner evidence |

An expanded offline run initially failed one research filing-citation test because its one-shot mock fell through to an actual loopback PostgreSQL lookup. The fixture now supplies deterministic responses for all its entity queries and the same test's citation assertions remain in place. The rerun passed all 64 selected tests. No live data was fetched for this test.

The initial full fixture seed exposed a real defect: a concurrent materialized-view refresh timed out at the interactive API's three-second statement timeout. The refresh now uses a bounded, transaction-local `MATERIALIZED_VIEW_REFRESH_TIMEOUT_MS` (default 60s; supported 1–300s). Commit or rollback restores the pooled connection's original query timeout; a rollback failure discards the connection. The clean rerun completed the full 4,250-company fixture and all 136 tests. The web production build and 13 real HTTP schema checks were subsequently repeated with the isolated API running.

### Web route bundle evidence (A058–A063 partial only)

Production build output recorded first-load JS shared by all routes = 103 kB. Selected high-traffic routes: home 188 kB; companies 181 kB; company detail 213 kB; screener 195 kB; market 190 kB; sectors 182 kB; research 141 kB; status 179 kB; watchlist 186 kB. These are build-reported bundle sizes, not runtime latency/load/stress or physical-device UX measurements. The frontend files/dependencies were unchanged after the build; subsequent changes were backend calendar/test code and documentation.

## Release disposition

F24 source change implemented and verified against the local target: tracked generated cache removed, ignored, no new tracked cache after typecheck/build. Remote closure requires successful push and verification on the resulting branch.

F20 alert failure/redaction hardened, automated offline tests passed; approved feed worker, credentials and delivery trace remain pending. E66 calendar guards implemented and tested, including a missing-year test; avoid adding an upcoming calendar without verified exchange sources. Live holiday cleanup still pending. Python staging fixture is not an official calendar and year presence does not guarantee completeness.

F08/F95 candidates and fenced incident resolution prepared; the fence must use exact database timestamp text, not truncated JavaScript milliseconds. F88 must not rotate the application to a DML-only role until startup/runtime DDL in watchlists, feed subscriptions, DPDP, MCP OAuth links, forum votes and the durable job queue is migrated into owner-run migrations and publication refresh is separated. F52, F89, F90, F91, F25, F54, F48, F96 remain approval/evidence-dependent. See screener-audit-operations.md for details. The 96-finding December report, original 250-area definitions, staging evidence and six owner/external records are still missing; do not infer completion.

Release is **NO-GO** until target CI (including Docker), authorized production operations, required staging tests and independent approval are complete. Local integration verification passed; it is not release certification. Do not roll these fixtures into any production database.

## Follow-up verification: separate runtime ACL and protected branch update

- Full isolated PostgreSQL 16.16/Redis 7.4.2 gate passed, including fresh migration, down/up, V2/V3 provenance, V8 and V9, additive V10, golden seed and full 4,250-company universe. The V10 migration was reapplied to check idempotence.
- Backend: **26 files / 139 tests passed**. The real PostgreSQL ACL regression confirms runtime CRUD, sequence usage, access to the ratios view, and denial of permanent CREATE, ALTER, DROP, TRUNCATE, direct refresh and owner refresh function. A maintenance role can execute only the explicitly granted refresh function and approved publication tables; watchdog role reads the freshness registry and cannot write it or read users. Temporary test roles/grants are rolled back.
- Python: **14/14** offline tests passed, including database-only watchdog behavior, missing credential, registry errors, current trading session publication deadline, and stale/future/unknown checks. No actual Telegram delivery or exchange-access claim.
- Root/web typechecking and screener oxlint passed, synthetic UI guard passed, web **25/25** tests passed, real loopback serialized API **13/13** contract checks passed, Next.js build **26/26** static pages, common initial JS 103 kB. Docker build and remote exact-head CI remain pending.
- The additive V10 migration and role-grant script were separately rehearsed against an authorized isolated PostgreSQL 18.7 Neon clone with dedicated NOLOGIN test roles. Catalog checks confirmed distinct permissions. This is not proof of production application credential rotation, login identity, or provider secret isolation.
- A086 targeted inventory: locked `@vercel/schedules@0.0.3` has neither a declared license in the lockfile/package metadata nor a top-level LICENSE/NOTICE in the installed package. `client-only@0.0.1` declares MIT but contains no LICENSE/copyright notice. Verify authentic version-specific notices or replace/remove the affected dependency with reviewed alternatives, and confirm the notices are shipped; do not invent copyright text or claim compliance on metadata alone.
- F52 source inventory is not an authoritative filing. In addition, current and ledger share columns store crores at NUMERIC(18,2); exact integer share counts require a reviewed precision/data migration rather than silently rounding an issuer below the retained granularity. Do not infer missing shares from market cap or unsupported face-value assumptions.

The source runbook is not the production incident log; consult the separate private evidence register for approved production actions, retained recovery points and latest counts. Remaining provider operations still require explicit approval and environment-matched verification.

## 28 Dec 2026 follow-up — strict feeds and quote provenance

On a clean disposable PostgreSQL 16.16 / Redis 7.4.2 pair, the migration/rollback/reapply and V2, V3, provenance, V8–V11, golden seed and full universe seed again passed. Backend Vitest: **175/175 tests, 29 suites**, including 20 strict provider-candle cases, 5 quote availability/provenance cases, scheduler partial/holiday outcomes and the updated audit regression. Root typecheck, quiet screener lint, synthetic guard, 14 Python tests and diff check passed. Web typecheck, **25/25 tests**, production build and **13/13** actual isolated serialized HTTP contracts passed. Live provider candles, historical corrections, staging, cross-store shard consistency, UI device observations and production cutover are not certified by this local gate.

## 29 Dec 2026 — research quota and effective plan policy

The pricing UI now consumes the same configured limits as the quota routes. Real local Redis tests exercise per-request reservation ownership, free/paid and daily/monthly/premium boundaries, idempotent concurrent refunds, a lost acknowledgement after application, and an unavailable cache. Unknown refund results are reported explicitly and never as confirmed. Token usage and estimated cost preserve missing/partial values rather than coercing them to zero.

Local clean migrations/seed, **183/183 backend tests (30 suites)**, root typecheck and quiet lint, synthetic UI guard, **14/14 Python tests**, web typecheck, **25/25 web tests**, **13/13 serialized local contracts**, and Next.js production build passed. No paid/live model calls were made. Still required: deployed paired-account/model tests, verified billing and actual provider usage, and durable intervention/reconciliation for release requests that remain unconfirmed during a sustained outage. Do not enable billing based on this local gate.

### F28 — client-storage inventory and verification
- Persistent browser keys: `rhea_theme_mode`, `indiscreener_num_grouping`, `indiscreener_4q_role`, `indiscreener_ask_model`, `indiscreener_recent_companies` and `indiscreener_token`. The bearer remains in local storage for the existing API workflow; its client-decoded expiration is only a cleanup hint, not authentication.
- Tab storage: `indiscreener_guest_watchlist_v2` (only symbols), `indiscreener_ask_draft`, `indiscreener_screens_restore`, `indiscreener_company_restore:*`; guest holding numbers are view-memory only. Signed-in profile is fetched from /auth/me and signed-in holdings from the authenticated watchlist API. The browser no longer persists profile fields or holding quantities/costs. Legacy shared profile/watchlist/position keys are removed because their owner cannot be established. Guests must re-add old symbols and cannot automatically merge them into an account.
- Token change, logout, erasure, expiration and cross-tab storage events clear private browser caches, React Query state and account-scoped UI; theme and preference settings survive. A failed sync does not create a local portfolio or imply success. The notice and draft privacy policy enumerate actual storage; legal review remains separate.
- The new browserSession tests cover expired/invalid tokens, legacy purge, scoped cache cleanup, tab isolation, session replacement and logout. Staging acceptance still requires two independent accounts, real browser storage inspection before/after login/logout/expiry/erasure, cross-tab identity switch, and confirmation that failed network imports and guest-to-account transitions expose no private holdings. Do not claim F28 or A057/A084/A236/A237 complete in production before those checks and deployment.

### F88 — authenticated-role cutover gate
- Vercel application pools now attest `current_user` and `session_user` on every newly opened logical connection before handing it to a route or schedule. `/ready` repeats the check so a permission drift is not reported as healthy. The probe requires the exact app identity, no elevated role attributes or memberships, no persistent-schema creation/owned relations or functions, and positive/negative privilege witnesses for normal CRUD and protected evidence. The production maintenance pool analogously requires the maintenance role, not merely a distinct connection string. The same app enforcement is available for isolated local or self-hosted API verification with `SCREENER_ENFORCE_RUNTIME_ROLE=1`. Owner migration commands outside Vercel retain the owner connection workflow; never set that flag for migration commands.
- The Python live publisher and database-only watchdog verify the actual authenticated user and scoped capabilities before accessing records. A failed probe stops the operation and the publisher's errors do not print connection/secret details.
- The read-only `npm run screener:verify-runtime-roles -- --expect-host <approved-direct-host> --expect-database <db>` command requires all three separate env URLs (`DATABASE_URL`, `MAINTENANCE_DATABASE_URL`, `FRESHNESS_DATABASE_URL`), verifies their approved endpoint (pooled/direct forms permitted) and reads actual privileges; no schema/data writes and no secret output.
- Local real PostgreSQL tests exercise actual password-authenticated identities, real `pg.Pool.verify` success/denial, incorrect role/database, and privilege drift (temporarily grant and revoke CREATE on the disposable schema). Python tests reject owner or invalid privilege results before ingestion/registry operations.
- This is a fail-closed release prerequisite. Do not deploy the branch with production owner credentials or NOLOGIN service identities. Isolated staging logins and provider-level secret isolation remain separate gates; app/maintenance secrets in one Vercel project's environment are **not** function-level isolation. Actual production credential activation and redeployment require fresh recovery coverage and explicit approval.
