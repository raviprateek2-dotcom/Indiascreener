# Indiscreener Local & CI Runbook

This runbook documents how to run, migrate, seed, and test the **Indiscreener** workspace inside this repository (`src/screener/`, `apps/web/`, `pipeline/`, `api/`).

## 1. Local Infrastructure (Docker Postgres 16 + Redis 7)

Start PostgreSQL and Redis (example local ports used in verification: `5433` for Postgres, `6380` for Redis):

```bash
export DATABASE_URL="postgresql://<disposable-local-user>:<local-password>@127.0.0.1:5433/rhea_screener"
export REDIS_URL="redis://127.0.0.1:6380"
export JWT_SECRET="<unique-local-only-random-secret>"
```

## 2. Schema Migrations & Golden/Universe Seeding

Run migrations in order:

```bash
npm run screener:migrate
npm run screener:migrate:v2
npm run screener:migrate:v3
npm run screener:migrate:v10
npm run screener:migrate:v11
npm run screener:migrate:v12
npm run screener:migrate:v13
npm run screener:migrate:v14
npm run screener:migrate:v15
npm run screener:migrate:v16
npm run screener:migrate:v17
npm run screener:migrate:v18
npm run screener:seed
npm run screener:seed:universe
```

To verify rollback reversibility (`src/screener/db/down.sql`), use a disposable isolated database **only**; never run down migrations against a live database:

```bash
npm run screener:migrate:down
```

## 3. Verification & Quality Gates

- **Screener API, Formula, Ingestion & Audit Regression Tests:**
  ```bash
  npx vitest run --no-file-parallelism tests/screener
  ```
- **Offline Python pipeline regressions:**
  ```bash
  python -m unittest discover -s pipeline/tests -v
  ```
- **Synthetic UI / Analytics Guard:**
  ```bash
  node scripts/audit/check_no_synthetic_ui.mjs
  ```
- **Typecheck & Lint:**
  ```bash
  npm run typecheck
  npx oxlint src/screener tests/screener --quiet
  ```
- **Web App (`apps/web`):**
  ```bash
  cd apps/web
  npm run typecheck
  npm test
  # Use a verified isolated API during build/test, not the production default.
  INDISCREENER_API_ORIGIN=http://127.0.0.1:8000 npm run build
  ```

## 4. Security & Operational Notes

- `CORS_ORIGIN` must list explicit origins (wildcards `*` are stripped).
- `/metrics` requires `METRICS_AUTH_TOKEN` (or `SYNC_ADMIN_TOKEN`) via `Authorization: Bearer <token>`.
- `POST /api/v1/auth/logout` revokes active JWTs in Redis (`jti` / user revocation timestamp).
- `sync.ts` skips NSE/BSE non-trading holidays via `src/screener/ingestion/marketCalendar.ts` and never synthesizes flat OHLC bars.

## 5. Audit remediation operations

- F24: TypeScript incremental cache files are generated locally and ignored; they are not release artifacts.
- F20: Telegram alerting now exits non-zero unless Telegram confirms acceptance. A configured token/chat and a confirmed delivery drill are still required.
- E66: the Python pipeline rejects missing/empty/malformed holiday files and uncovered years, verifies a real holiday skip, and independently checks the calendar before publishing. The TS market session classifier similarly treats uncovered or invalid dates as UNKNOWN; keep the exchange calendar current using verified exchange releases. The production holiday rows, if any, still require an approved snapshot-backed cleanup.
- See [Audit operations and approval gates](screener-audit-operations.md) for live evidence, read-only preflight and deployment boundaries.

### Restricted database role and protected-branch deployment

For existing installations, the additive owner-run runtime schema migration is `npm run screener:migrate:v10`. Fresh initial migrations include the same SQL. See [F88 approval and validation sequence](screener-audit-operations.md#follow-up-f88-restricted-runtime-and-f20f25f91-protected-friendly-workflow) before provisioning production roles or deploying. Do not run schema migrations in a Vercel request. Set separate, scoped non-owner runtime, publisher/maintenance and freshness-watchdog credentials. Migration-owner credentials are reserved for controlled migrations.

### Coverage evidence (F06/F07)

V12 is additive and owner-run. It creates `company_listing_evidence` with no seeded or inferred listing dates. After independently verifying the listing date, security identity, source URL and source document hash, the owner may register reviewed evidence; the application role can only read it. The status service does not infer listing age from first imported bar and will report unknown coverage when a calendar year or issuer listing evidence is absent. The shipped holiday fixture covers only 2025–2026; obtain and review authoritative earlier and future exchange-session calendars before certifying five-year completeness. A known gap warrants PARTIAL; an inventory count without an eligible denominator never warrants COMPLETE. An empty ban list does not prove a zero-ban publication.

### Statement version ledger (V13, staging first)

Apply `npm run screener:migrate:v13` as the migration owner after recovery coverage and explicit authorization on live databases. It takes a writer lock and snapshots the current normalized statement rows into `financial_statement_versions`, then records inserts, substantive updates and deletions atomically with the writer. Runtime roles can read but cannot mutate versions. For safely bounded system-known history, select the latest version with `observed_at <= $cutoff ORDER BY observed_at DESC, version_id DESC` for each company, period and reporting basis; an event of DELETE means unavailable. Existing baselines are observed at migration time only. Official publication and retrieval times remain NULL until separately verified; do not use the ledger to imply historical point-in-time market knowledge before its installation. Rehearsal with production-like cardinality and restore verification is required before live application. Raw source filing archives and verified publication metadata are separately required for F38 full closure.

For F49, the DRREDDY split on 28 October 2024 is confirmed by [MSE/LIST/16211/2024](https://www.msei.in/SX-Content/Circulars/2024/October/Circular-16211.pdf) and [NSE/CML/64562](https://nsearchives.nseindia.com/content/circulars/CML64562.pdf). The separate owner-only `src/screener/db/reconcile_drreddy_identity.sql` is not an automatic migration. Review the current identity row, duplicate identifiers, dependent evidence and the exact scope of the ratio view refresh before obtaining live authorization and a fresh recovery branch. Execute it in one transaction with bounded lock/statement timeouts; rehearse separately on an isolated database first. It repairs only the confirmed current ISIN and face value and the derived ratio view, not shares, corporate actions, historical prices, or filing dates. If a listing-evidence record references the obsolete ISIN, have the evidence owner review it instead of silently relabeling it. Verify both current and historical identifier lookups and invalidate affected caches after an approved correction.

### F31 account email verification (V14)

Apply V14 as owner before deploying the new auth API, after approved recovery coverage. Existing users stay unverified until a successful account-bound code submission; registration and a valid login are not ownership proof. The database clears verification if the address changes. FREE/PREMIUM access is not changed and no current feature claims verified-email eligibility. `/api/v1/auth/me` reads server-confirmed state; OTP routes require a session, not an API key, and bind codes to that user's current email with a short TTL, cooldown, maximum attempts and one-time consumption. The API does not return codes in any environment. Provision `RESEND_API_KEY` and a verified `RESEND_FROM_EMAIL` only after provider approval; a returned provider receipt indicates acceptance, not final delivery. Missing configuration or provider acceptance and unavailable production Redis fail closed. Validate authenticated, paired-account delivery and lifecycle against staging with actual authorized mailbox access; local provider simulation does not certify live delivery. No automatic verification or backfill of existing accounts is permitted.

### F50 shareholding evidence and production sequencing

V15 must precede deployment of the new ownership read and ingestion paths. It creates an empty per-measure ledger and a resolved read view; existing rows are retained, not reclassified from row-level source labels. Missing evidence is unknown, not zero. Total public is not free float and the non-institutional subset must not be added to total public. NSE master ingestion attests only promoter total and public total, with a serialized-row digest; verified filing subsets require an owner-reviewed original exchange/issuer XBRL document, a matching ISIN and period, its SHA-256 and review identity. Conflicting totals and subsets are withheld in the view. Do not infer an evidence baseline from the old values.

Reconcile PKTEA, ABCIND, AEROENTER and AERONEU against original documents, then review off-quarter records (do not assume off-quarter returns are false). Retain the original evidence bytes where permitted by license. Before any production migration, rehearse on an isolated Neon branch, snapshot/branch production and obtain explicit authorization. Run runtime ACL verification and invalidate ownership caches using the application invalidation path after deployment/approved corrections. Never deploy code expecting the view before applying V15.

### Filing identity (F65/F67, V16)

V16 creates two unique indexes and deletes no records. The exact attachment URL per issuer and filing date identifies a document; title/category changes do not create another attachment, and distinct URLs with the same title/date remain distinct. The generic NSE announcement listing page is not an attachment: only identical issuer/date/title entries with that URL are deduplicated; distinct real document identities cannot be inferred when no attachment exists. Both writers use the indexes as the concurrency arbiter. Integrated filing byte size is unknown unless measured and is stored as NULL instead of an invented value.

Before live application: count duplicate groups and review conflicts and references, rehearse on an isolated branch, obtain a fresh recovery branch and explicit owner approval, and apply V16 as migration owner before deploying the new code. A unique-index conflict or bounded timeout aborts the migration; do not silently delete historical rows or their filing chunks. Monitor lock time and long URL/index-size failures. A prior nonempty data set with duplicate identities requires separate evidence-based reconciliation.

### Scheduled-worker capacity and coverage (30 December 2026)

The 2027 NSE cash-market calendar is based on circular NSE/CMTR/78111 (22 December 2026), <https://nsearchives.nseindia.in/content/circulars/CMTR78111.pdf>. The 29 October special Muhurat session is conservatively excluded until its timings and separate publication policy are confirmed. BSE calendar confirmation and any subsequent special-session notices remain operational gates. Calendar data is explicitly included in the scheduled bundles that need it.

The API project has Fluid Compute enabled. The branch config proposes 300-second market/fundamentals limits (180-second shared provider-network budget) and 120-second alert digest (80-second network budget), within the current Hobby limits. See <https://vercel.com/docs/functions/configuring-functions/duration>. These are ceilings, not proof that every DB/CPU operation fits; validate actual duration and usage before production promotion. A long-running feed that exceeds the ceiling needs a resumable, durable work partition, not repeated arbitrary increases. No plan upgrade is assumed.

Fundamentals selects on statement freshness and durable per-issuer attempts in `ingestion_runs`, not company price timestamps. Attempts rotate by oldest/unattempted issuer, and each batch records actual statement/rating row counts and status. It cannot assert an entire universe refresh based on one bounded batch (up to 20 issuers weekly). A licensed provider quota, fair bounded sharding with appropriate cadence, and coverage SLA are required for full-universe freshness. Missing analyst consensus refresh is not included in the job's declared datasets. A valid no-due-issuer skip is separate from failure. The schedule dispatch acknowledgement is not a feed-level completion certificate; review every terminal database outcome, feed outcomes, and committed dataset freshness.

Before production reruns, verify exact deployment SHA, restricted role credentials, provider egress/credentials, calendar bundle, local tests and an isolated staging run for each schedule. Also test a real opted-in test alert with a controlled recipient; an empty digest is not delivery evidence. Never replay historical scheduled writes or email without a separately approved scope. Verify database and provider statuses after each tracked occurrence and check background job ledger, queue durability and dead-letter handling. A successful article invocation alone does not establish current data correctness.

For isolated audit Preview, set `SCREENER_DISABLE_ON_DEMAND_INGESTION=1` only on the test branch. This suppresses on-demand company history/statement hydration, external live-quote requests (including cached provider quotes in both the quote and streaming interfaces), and remote logo lookups; it serves stored EOD observations with their actual observation dates. It is not a global provider firewall: keep external credentials unconfigured and do not invoke live ingestion or AI provider endpoints in this environment.

The daily article requires a nonempty, dated ratio-view observation and a positive-P/E denominator. Its publication date refers to the IST view refresh, not a single market or filing date. Missing sector medians are not ranked or converted to zero. An unsuccessful article upsert fails the scheduled callback. Alert digest returns SKIPPED when no new eligible notifications are created, and PARTIAL when required email acceptance is not confirmed (including absent configuration or an existing notification without a recorded delivery receipt). A provider response must contain a nonempty receipt identifier to count as accepted; this still is not mailbox delivery. The existing reservation enforces single-send safety but does not constitute a durable retryable email outbox. Implement and rehearse a delivery-state/outbox migration and retry reconciliation before claiming reliable recovered email delivery.

### Alert digest durable receipt (V17)

Run V17 as the migration owner, before deploying the updated digest worker. The in-app notification and optional exact email intent commit together. Only currently verified recipients with no digest opt-out qualify for a send; account changes are rechecked when a lease is acquired. An active 60-second lease excludes competing attempts, and at most three attempts may reuse the same stored payload/key within 23 hours of the scheduled occurrence. A 2xx response with a nonempty receipt is persisted as ACCEPTED (provider API acceptance, not inbox delivery). Ambiguous responses stay RETRYABLE or EXPIRED; legacy notifications without an intent are never reconstructed or resent. Replaying a PARTIAL occurrence while eligible may retry a pending email; there is no autonomous replay schedule and no resend beyond the safe window. Do not manually reset a lease or rebuild an email with the old key. Verify provider delivery separately, and investigate terminal EXPIRED/CANCELLED outcomes. Notification/account erasure cascades to the intent. No credentials or raw provider error bodies are stored.

### Scheduled feed and alert-worker completion evidence

For daily market sync, auxiliary feeds with no affirmative row evidence are marked PARTIAL (unconfirmed), not SUCCEEDED. A thrown feed failure is separately FAILED. Empty/no-change provider responses and upstream outages are not yet distinguishable for all Phase D providers; a positive row count also does not attest universe coverage. Core exchange failures or invalid observation dates cannot create or advance a whole-dataset freshness stamp. The capped exchange fundamentals batch never stamps whole-universe freshness. Market indices require consistent explicit observation dates across both index sources and FII/DII before the combined registry can advance. RSS HTTP 200 challenge pages and undated news items are not success evidence.

The market schedule now awaits the dedicated transactional screen-alert worker and reports its feed outcome. The exact execution ID deterministically identifies a durable `background_jobs` entry; alert writes and the COMPLETED transition commit atomically. On failure, alert writes roll back and the row records FAILED/DLQ (three-attempt cap); exact completed replays are no-ops. This covers the market occurrence, not automatic retry dispatch, unrelated export queue durability, or prospective NEW_ENTRY/EXIT state tracking. The existing local CLI still uses its local queue. A provider acknowledgement of PARTIAL is not a successful market run: reconcile the failed feeds, prove valid dated publication and replay only within the reviewed policy.

### Exact exchange archive publication and reconciliation

The standalone Python publisher validates the retained NSE extracted CSV bytes against the staged digest and parses those same bytes again before publication. A final daily archive must have the requested session date, exact decimal OHLC and prior close, a valid equity-series security identity and nonnegative integral quantities. Duplicate symbols, invalid prices, unknown dates and malformed archives fail closed. Delivery quantity and percentage are independently observed; missing delivery remains unknown, not zero. The publisher matches symbol and ISIN, commits price/master/registry writes in one transaction, and recomputes trailing 365-day extrema from committed history. Historical corrections never regress the current master date. A partial or historical publication does not claim current universe freshness, and a partial run exits nonzero.

The TypeScript archive adapter independently attempts NSE and BSE for exactly the requested exchange session. It does not silently substitute an earlier trading date, and retains source provenance per row. The database rejects an unverified BSE fallback overwriting an existing same-day NSE observation; source labels on previously stored data are not independent evidence of authenticity. Price history, eligible company master and extrema, ratio refresh, any eligible whole-universe freshness advance, and the equity PUBLISH receipt commit within one restricted maintenance transaction for the entire TypeScript single-store run. Batches bound SQL statement size, not commit scope; any batch, refresh or receipt failure rolls back the run. The receipt records a unique publication ID, the scheduled execution ID when supplied, and only the committed equity rows and their source/date coverage. Cache invalidation, alerts and auxiliary feeds run after commit; their outcomes belong to the separate scheduler result, not the equity receipt. Partial coverage retains previous whole-universe freshness. Optional price sharding is deliberately rejected before publication until a durable run-wide completion/reconciliation mechanism exists. The scheduled handler rejects delayed cross-session delivery rather than fetching a different session; independent news and auxiliary feeds can still be attempted when current equity data is unavailable. Feed-wise reporting remains distinct from overall success.

F88: the reviewed maintenance ACL must grant `USAGE` on `public.price_history_id_seq` as well as `ingestion_runs_id_seq` before the Python/TypeScript publisher can safely run with that role. Rehearse with actual restricted logins; do not relax to owner credentials or grant unrestricted sequence access. Apply a production grant only in a separately authorized, recovery-protected operation. The disposable runner integration tests verify sequence denial, restoration, exact replay and transaction rollback without touching live data.

For historical integrity investigation, acquire and retain an independently authenticated/licensed exchange archive and export an exact read-only snapshot with columns `symbol,isin,date,source,open,high,low,close,volume,delivery_volume,delivery_percentage` (the identity must be correct for the historical session). Run:

```bash
python pipeline/reconcile_prices.py --archive official-session.csv --stored stored-session.csv --date 2027-01-01 > reconciliation.json
```

Preserve the official ZIP separately if provided and use its extracted CSV here. The tool prints both CSV SHA-256 digests, exact per-field differences and unresolved comparisons. It compares only NSE-labelled records with matching symbol and ISIN; absent source delivery values, other sources and unresolved identities require separate evidence. This report never updates the database and does not authenticate the archive or prove full universe coverage. Inspect discrepancies and source authenticity independently, then rehearse an exact guarded replay before seeking separate production approval.

### IndianAPI subscription or access interruption

Treat IndianAPI as a separate dependency from NSE/BSE price archives, other exchange feeds and the independent article/alert schedules. `INDIAN_API_KEY` is the canonical key, with `INDIANAPI_KEY` accepted as a legacy alias only when the canonical value is absent. The application never tries another key after a denial. Missing credentials, HTTP 401 (authentication rejected), 402 (payment required), 403 (access forbidden), 429 (rate or quota limited), other HTTP failures and network/parse/publish failures are represented by sanitized reason codes. These are observations, not proof of subscription expiry. Never store or log raw provider bodies, headers or keys as evidence.

IPO and commodity feed failures are tracked independently without converting a valid equity update into a failed equity feed. The market job is PARTIAL when required auxiliary feeds fail. Weekly fundamentals stops issuing further requests in the current issuer batch after an access or rate/quota denial and records attempted issuer evidence and deferred counts; it never reports the unattempted batch as complete. After renewing the subscription, validate one authorized read-only provider probe, reconcile the actual account and plan scope, then schedule controlled ingestion and verify persisted rows, outcomes and coverage. Do not initiate paid requests or replay live ingestion solely to test a suspected expiration.

### Public SEO origin

The existing sitemap origin, `https://indiscreener.vercel.app`, is the default (verified web project alias). Set `NEXT_PUBLIC_SITE_URL` to an explicitly verified public HTTPS web origin if changing the canonical domain. The web build, initial HTML metadata, sitemap, robots and structured data use the same origin; previews must not substitute their temporary deployment hostname. The homepage, main screener, company, markets and pricing routes expose truthful WebSite/WebPage/CollectionPage JSON-LD without invented stock metrics or offers. Verify the five original raw SSR HTML routes and sitemap/robots on the exact deployed web project, not the API project.

### Published ratio consistency (V18)

Run V18 as the migration owner before merging/deploying code that selects the added ROE period fields. Rehearse against an isolated copy of production and take a fresh recovery point before production; the transactional rebuild preserves existing view index definitions and grants, uses RESTRICT rather than CASCADE, and aborts if catalog metadata is unexpected or the company row count changes. The consolidated detail, formula screener, directory and scheduled-alert worker read the published consolidated view. ROE uses four consecutive quarterly net profits (when available) divided by the latest positive annual closing equity; otherwise it uses annual net profit and annual closing equity, with explicit period dates and no zero-profit suppression. Standalone ROE uses only the selected standalone annual statement and is labelled ANNUAL. TTM sales, net profit and EPS require four distinct adjacent quarters with complete values; they are NULL when the window is missing or irregular, not relabelled annual or partial sums. Detail Redis cache is rejected when the consolidated view refresh timestamp changes. Source systems that previously converted missing data to zero still require original filing verification; zero values alone cannot prove completeness. This migration changes derived ratios only, not stored source financial statements.

### Issuer fiscal calendars (F36)

NSE XBRL imports require explicit issuer financial-year start and end date facts (`DateOfStartOfFinancialYear` / `DateOfEndOfFinancialYear`) in an unsegmented, unique context ending at the selected filing date. Conflicting, nil, unavailable or malformed calendar facts are withheld. Fiscal-year labels use the issuer end year, not a March assumption. A full-year statement requires an exact context from the declared start to the declared end, exactly one calendar year, and a complete P&L; a March or September end date alone proves nothing. A six-month transition or compared period is not put in the annual series. A separately valid quarter can still be retained within the declared year. Short/extended transition or 52/53-week annual periods need a separately modeled duration-aware policy rather than pretending to be a standard twelve-month observation. Existing legacy rows are not silently reclassified. Obtain the original ENRIN filing and independently reconcile prior annual observations and issuer calendar coverage before any separately approved historical repair. Measure how many actual licensed filings contain usable calendar dates before enabling the writer on production.

### Account erasure and billing cancellation (F44/F13)

Signed sessions now resolve the current database user and tier on every authenticated request; a JWT issued before account deletion or tier changes is not current access evidence. Account deletion requires a signed-in session (API keys are not accepted), serializes on that account row, acknowledges cleanup of known shared research, quota and verification caches, removes the local digest email subscription and cascading active relational records, and records an audit event in the same database transaction as deletion. Cache cleanup failure prevents relational deletion; cache operations are not transactional and some keys may already have been cleared. The result is **active account deleted**, never a promise of complete external erasure. Active research-thread writes recheck and lock the same user row, so a completed late research request cannot recreate deleted memory. Existing audit/security and billing evidence, delivered mail, backups, other runtime instances, other in-flight processor work, and provider data have separate retention/erasure gates. Review and document retention basis and processor operations with the owner; do not claim statutory compliance merely from a successful HTTP response. Restore drills must include reapplying approved erasure requests to restored copies. Test only disposable paired accounts before any production flow.

Razorpay checkout currently creates one-off orders, not a verified recurring subscription identity or paid-through date. `POST /api/v1/billing/cancel` serializes a durable account cancellation request and returns 202, **not** provider cancellation or end-of-access confirmation. Repeated requests return the same local evidence; unrelated audit events do not conceal it. The status endpoint reports pending/unverified state, no estimated expiry. Existing historical `BILLING_CANCEL_SCHEDULED` entries do not establish provider confirmation. Owner must choose fixed-duration prepaid versus provider-managed recurring billing; implement validated paid-through entitlement, provider identity and event replay before selling claims about cancellation or expiry. The local request is not automatic cancellation of a mandate, a refund, or a tier downgrade. Sandbox provider confirmation and end-of-access checks remain required; never initiate a live payment merely for a test.
