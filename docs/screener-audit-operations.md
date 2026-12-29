# Indiscreener remaining audit operations — controlled release gate

## Scope and authority

The December remediation branch was created from `bb897291799d2b8c82861d10670a5f94f066d3b7`. Its verified first four commits are `01fad73c0`, `1006b5e1a`, `43ec5dd89` and `90715fa2b`. The repository formerly named Indiscreener redirects to Indiascreener (repository ID 1327519488).

This runbook is not evidence of production remediation. Only committed source changes and isolated tests may be executed without a separate provider/production approval. Existing live data, alerts, secrets, settings, DNS, branch protections and deployments remain unchanged. Never use credentials from a handoff or a committed example; rotate them if they were reused outside disposable development. The original 96-finding report and remediation register must be supplied to reconcile unnamed findings/areas.

## Source remediation and remaining acceptance

| Finding | Source action / condition | Required external acceptance |
| --- | --- | --- |
| F24 | Ignore generated `*.tsbuildinfo` and remove the tracked web incremental cache. | Run web typecheck/build on the target checkout; confirm generated cache is ignored and unrelated tracked files are unchanged. |
| F20 | Alert process exits non-zero for unconfigured/refused/failed delivery and does not echo token-bearing HTTP exception URLs. | Owner provisions an **exchange/data-provider-authorized** feed delivery/worker with approved stable egress. Register a dedicated runner only after checking provider terms and access permission, then configure the runner label, scoped network, secrets and monitoring. No attempt to bypass access controls. Confirm an actual alert in the intended chat. |
| E66 | Python ingestion, validation and publication now require a valid calendar and covered year for trading sessions; publication independently rejects holiday records. The TypeScript calendar now has explicit TRADING/NON_TRADING/UNKNOWN states; ingestion rejects uncovered sessions, status reports unknown rather than current, and the Docker image includes the calendar. | Verified exchange calendar including upcoming year and special sessions; identify actual bad rows, restore only affected issuer data in a Neon branch, check all downstream recalculations and caches. Verify the packaged calendar in the Docker and staging environments before release. Calendar year presence is not proof of completeness; owner must source the full official session calendar. |
| F52 | `company_share_history` table present in schema. | Count actual affected issuers, verify authoritative filings/effective dates, units in crores, baseline ledger and market-cap/ratio consistency. |
| F88 | DB pool requires a production URL; shared pool also refreshes materialized view. | Separate migration, publish/refresh and runtime identities. A DML-only runtime role cannot be assumed to have the privilege needed for refresh. Audit every refresh caller; prove role separation in staging with positive CRUD and negative DDL/grant tests before rotating application secrets. |
| F90 | No indexes have been dropped. | Provider-supported extension, representative workload including reset timestamps, execution plans, dependencies and reviewed forward migration. |
| F08/F95 | Scheduler completion is scoped to execution ID, original start timestamp and `RUNNING` state. Status service flags overdue RUNNING attempts. | Inspect candidates using read-only query, verify provider termination and no active/retried attempt, snapshot, individually reconcile only confirmed abandoned rows with incident summary. No blanket age-based UPDATE. |
| F91/F25 | Do not enable protection without ensuring current workflow compatibility. | Independent review, green required checks for exact HEAD, disabled force pushes. Existing daily-update directly commits status.json; design a protected-compatible status publishing/retrieval flow, test watchdog compatibility before enabling rules. |
| F89 | No provider backup or HA settings changed. | Owner verifies actual Postgres/Redis service features, costs, sleep setting, backup/PITR retention, approved isolated restore and documented RPO/RTO. |
| F54 | Mailbox label in legal page is not proof of deliverability. | Owner confirms domain/mail provider, independently verifies MX/SPF/DKIM/DMARC and controlled inbound/outbound delivery. |
| F48/F96 | No admin users added. | Named secondary administrator, individual MFA, minimum privileges, access review and tested recovery across GitHub, Railway, Vercel and Neon. |

## Read-only database preflight

**Do not run on a live database without authorization to inspect it.** Prefer a verified Neon snapshot/branch and a restricted read-only connection. The following queries do not mutate data; capture redacted results with environment, commit, time and database role. Validate actual schema before using them.

```sql
BEGIN READ ONLY;
SELECT current_database(), current_user, current_setting('server_version');
SELECT rolname, rolsuper, rolcreatedb, rolcreaterole, rolreplication
FROM pg_roles WHERE rolname = current_user;
SELECT has_schema_privilege(current_user, 'public', 'USAGE') AS schema_usage,
       has_schema_privilege(current_user, 'public', 'CREATE') AS schema_create;
SELECT count(*) AS holiday_price_rows FROM price_history WHERE date = DATE '2026-12-25';
SELECT c.id, c.symbol, c.as_of, c.current_price, c.market_cap, c.shares_outstanding
FROM companies c WHERE c.as_of = DATE '2026-12-25' ORDER BY c.symbol;
SELECT c.id, c.symbol, c.shares_outstanding, c.market_cap
FROM companies c WHERE c.shares_outstanding <= 0 AND c.market_cap > 0 ORDER BY c.symbol;
SELECT to_regclass('public.company_share_history') AS share_ledger,
       to_regclass('public.scheduler_job_runs') AS scheduler_ledger;
SELECT extname, extversion FROM pg_extension WHERE extname = 'pg_stat_statements';
SELECT datname, stats_reset FROM pg_stat_database WHERE datname = current_database();
SELECT schemaname, relname, indexrelname, idx_scan
FROM pg_stat_user_indexes ORDER BY idx_scan NULLS FIRST, schemaname, relname, indexrelname;
ROLLBACK;
```

If the scheduler ledger exists, identify candidate runs using grace windows from `statusService.ts`. The timestamp is an exact attempt fence; elapsed time alone does **not** prove the provider worker terminated.

```sql
BEGIN READ ONLY;
WITH grace(job_name, minutes) AS (
  VALUES ('daily-market-sync', 45), ('daily-market-article', 30),
         ('alert-digest', 30), ('weekly-fundamentals-sync', 90)
)
SELECT r.id, r.job_name, r.execution_id, r.started_at, r.scheduled_for,
       r.affected_datasets, r.summary
FROM scheduler_job_runs r
JOIN grace g USING (job_name)
WHERE r.outcome = 'RUNNING'
  AND r.started_at <= CURRENT_TIMESTAMP - make_interval(mins => g.minutes)
ORDER BY r.started_at, r.id;
ROLLBACK;
```

For an individual confirmed abandoned job, a separately reviewed transaction must use exact `id`, `job_name`, `execution_id`, `started_at` and `outcome = 'RUNNING'` conditions; update finished time, duration, FAILED outcome and incident summary together. Roll back if the affected row count differs from the approved count. Do not revive stale attempts, override completed attempts, or expose secrets in summaries.

## Production approval and rollback

1. Confirm branch identity, exact approved SHA, owner, environment, normal maintenance window and rollback authority. Check provider entitlements, legal/data rights and test-only credentials.
2. Before DDL/DML, create a new Neon branch/snapshot and record restore point, affected records, condition counts and downstream dependencies. Perform a restore/rollback rehearsal in isolation.
3. Rehearse verified prior-trading-close reconciliation on affected issuers only. Preserve newer valid sessions. Restore exact price/as-of, source, relevant high/low and market-cap derivatives using verified input, refresh materialized ratios through the authorized identity, and invalidate targeted caches. For share counts, use filings and effective dates; do not infer them from market cap divided by price.
4. Obtain explicit user approval for each live provider/DB operation, with reviewed transaction/migration, pre/post expected counts and stop conditions. Do not drop an index solely because idx_scan is zero, or run down migrations in production.
5. Apply a small batch, verify intended records and all unrelated rows, ratios, freshness, scheduler outcomes and HTTP checks. Roll back before commit if verification is wrong; after commit use reviewed compensating repair or restore to isolated branch and reconcile later writes before any cutover.
6. Run original Part A staging tests, paired-user isolation, live serialized contract checks, multi-model/MCP and cutoff evaluations, route performance/bundle/stress, physical-device UX and commercial evidence collection. Use synthetic test users only and isolate load tests from production. Record required provenance per area. Six external/owner unscored areas cannot be marked pass without original evidence.
7. Independent reviewer signs off on exact SHA, test logs, all findings/areas and residual risk. No release certification with critical/high gaps or missing mandatory evidence.

## Follow-up: F88 restricted runtime and F20/F25/F91 protected-friendly workflow

This is implementation and staging guidance, not evidence that production is migrated. Do not merge/deploy the new code before the database migration and new credential scopes are approved and rehearsed.

1. On an isolated Neon branch, connect **directly as the schema owner** and verify the existing schema/owners. Apply `npm run screener:migrate:v10` (additive; former lazy DDL is in `runtime_schema.sql`). It includes compatibility for old notifications tables and a locked-search-path owner function with only one operation: refresh the named ratios view. Fresh installs include it in the initial migrate.
2. Create three fresh non-owner PostgreSQL logins using provider-approved credential management (no shared password, no inherited owner membership, no CREATEDB/CREATEROLE/SUPERUSER/REPLICATION/BYPASSRLS). Do not expose passwords in shell history or logs. The reviewed provisioning script is `src/screener/db/runtime_acl.sql`; run as the owner using `psql -X --single-transaction -v ON_ERROR_STOP=1 -f src/screener/db/runtime_acl.sql` against the **isolated branch**. Apply all prior migrations including provenance before the grants. The script fails on elevated roles or unexpected executable SECURITY DEFINER routines instead of altering PUBLIC schema grants automatically.
   - `indiscreener_app`: standard public-schema DML, sequence usage and read-only ratio view access; no owner or refresh capability. Set the scoped Vercel API `DATABASE_URL` to this role.
   - `indiscreener_maintenance`: refresh function execution and narrowly scoped EOD publisher DML on companies, price_history, dataset_freshness and ingestion_runs. Scope `MAINTENANCE_DATABASE_URL` to separately authorized Vercel maintenance functions/environment; GitHub's existing `DB_URL` must use the restricted publisher login. Never reuse the owner. If a single Vercel project exposes its variables to every function, isolate the maintenance jobs in a dedicated project before claiming secret isolation; the separate credential by itself only establishes database role separation.
   - `indiscreener_watchdog`: SELECT on the freshness registry only; provision `FRESHNESS_DATABASE_URL` in GitHub Actions.
3. Run the read-only `npm run screener:verify-runtime-roles -- --expect-host <approved-direct-host> --expect-database <database>` with all three scoped staging URLs injected through secure process environment settings. Verify the exact branch host before connection; never expose credentials or run against an unapproved target. The Vercel runtime and production maintenance pools now reject wrong/elevated logins on fresh connections; readiness rechecks the application role, and the Python publisher/watchdog attest actual identities before database operations. Confirm actual login identities and positive CRUD/negative DDL, role escalation and refresh tests against the isolated branch. Confirm all routes, schedules, Python publishing and cache invalidation. Review price-shard credentials independently if any are active. Snapshot production, obtain explicit approval, migrate/grant then rotate scoped credentials with a documented rollback. Do not place the owner URL in Vercel. Existing deployments without the new maintenance secret must not be promoted: production refresh fails closed if the credential is absent or equals the runtime URL.
4. `daily-update.yml` now has read-only repository access. On a successful publication it retains the generated registry snapshot as a 30-day workflow artifact; it does not directly commit to main. Independently provision a provider-authorized static-egress runner and set `NSE_BHAVCOPY_RUNNER_LABEL` to its label. An unset label fails before live fetch rather than retrying a known-blocked hosted endpoint. Configure TG_TOKEN and TG_CHAT and test an actual alert. Do not bypass exchange access controls.
5. `freshness-watchdog.yml` uses the separate SELECT-only database URL. It fails closed if that URL, registry access, or a required freshness assertion is unavailable; it cannot use a stale tracked snapshot as live evidence. The legacy UI likewise reports UNKNOWN when live status cannot be loaded. Verify a controlled missing/late registry entry and notification in staging, then enable required status checks and review/force-push protection on main.
6. Railway application hosting and Railway-only sleep/HA upgrades are deferred per owner direction. Confirm the actual Vercel Redis endpoint before disconnecting any dependency; maintain backup/recovery and security evidence for Neon and the actual Redis provider.

## F52 — exact shares and reviewed filing corrections

V11 (`npm run screener:migrate:v11`) widens the company master and historical share ledger from 2 to 7 decimal places in crore units, retaining 16 integral digits. The existing ratio view depends on the company column: V11 rebuilds that exact view transactionally, preserves its eight index definitions and grants, rejects unexpected metadata/dependencies, and uses bounded lock and statement timeouts. Rehearse on an isolated production clone with catalog/readback and recovery artifacts before separate production approval. It also adds source URL, content SHA-256, filing reference, reviewer and timestamp columns to the ledger. Existing rounded data are retained, not falsely made more precise.

Do not derive actual outstanding shares from market cap, price, equity capital without independently verified units/face value, or diluted weighted-average shares. The IndianAPI financial-map parser no longer fills the master from such ambiguous values. Obtain an authoritative filing for each ISIN, review its effective date, actual individual shares and corporate actions through the company as-of date. Retain the exact filing and the reviewed manifest with the delivery evidence; the SHA-256 check establishes byte identity, not correctness of the human interpretation.

The owner-only tool `npm run screener:share-backfill -- <reviewed-manifest.json>` runs a bounded, rollback-only rehearsal on an **isolated** database. The manifest is a JSON array of objects with `isin`, `symbol`, `shares` (integer string in actual shares), `effectiveDate`, `reviewedThrough` (must equal current company as-of), `expectedPrice`, `expectedMarketCap` (decimal strings), `marketCapDisposition` (MATCHES_PRICE, MISSING_PRICE, REVIEWED_DISCREPANCY), `source` (NSE_FILING, BSE_FILING, INDIAN_API_FILING), `sourceUrl`, `sourceFile` (local original filing path), `sourceSha256`, `filingReference` and `reviewedBy`. The tool rejects duplicate ISINs, unapproved hosts, missing or mismatched filing bytes, live-row identity/date/price/cap drift, existing conflicting ledger entries and later split/bonus/rights events.

Only after reviewing the exact dry-run results, explicit fresh recovery coverage and authorization may an operator run the same reviewed manifest with `--apply --expect-host <direct-db-host> --expect-count <approved-count>`. The transaction applies exact shares plus baseline ledger evidence atomically, refreshes the ratio view, and retains market cap and prices for separate verified reconciliation. A missing price does not substantiate a market cap: explicitly record MISSING_PRICE and verify the missing quote independently. Discrepancies must be explicitly reviewed, never silently overwritten. Save the approved manifest and execution report outside Git; invalidate and verify downstream caches after an approved correction.

Scheduler hardening: the ledger start must succeed before a schedule performs side effects, duplicate RUNNING/SUCCEEDED/SKIPPED occurrences are acknowledged without replacing their attempts, confirmed FAILED/PARTIAL occurrences may retry, and completion must update exactly the original attempt. These changes do not establish termination of historically overdue jobs. Obtain provider execution evidence and explicit approval before reconciling existing RUNNING rows.

### Market feed and quote provenance (F01/F02/F03/F09/F12/F19/F21)

Licensed CSV/JSON and UDiFF data must supply the actual trading date, positive coherent OHLC, and measured nonnegative integer volume. Do not impute blank fields or infer market candles from percentage moves. Ambiguous duplicate symbols, invalid dates, closed sessions and future observations are excluded. Development-only deterministic fixtures are not valid market sources. Historical candles may be corrected, but the company master may not move backward to an earlier date; rolling primary-store extrema are bounded by the master's as-of date.

Partial symbol coverage, mixed dates, stale archives and failed auxiliary feeds are not full success. The scheduled job records partial/skip/failure outcomes, maintains prior whole-dataset freshness for incomplete runs, and retains exclusion counts and observed date range in provenance for runs with writes. Investigate missing symbols using authoritative expected coverage before future threshold changes. Configured optional price shards still require cross-store reconciliation and isolation testing.

For live-quote and SSE consumers, a missing or nonpositive DB quote is null with an availability reason, while old EOD prices include their stored date and never a fictitious exchange timestamp. Provider quotes carry the provider's actual observation timestamp separately from retrieval time when available. The daily chart uses stored OHLC; it must not manufacture a current candle from one quote. Intraday observations remain separate. Verify exchange licensing, source coverage, historical issues and live/provider staging before promotion.
