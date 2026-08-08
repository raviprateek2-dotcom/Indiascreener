# Prompt 14A Kickoff — Local Production Profile & Soak Readiness

> Paste everything below the line into a fresh session opened on `C:\FP`.

---

## CONTEXT ANCHOR — IndiScreener

This is an EXISTING, WORKING codebase at `C:\FP`, not a greenfield build.
Prompts 1–13 of `docs/BUILD_PLAN.md` are complete and committed. Read
`CLAUDE.md`, `PROJECT_STATUS.md`, and `docs/BUILD_PLAN_V2.md` before
writing any code. If this prompt conflicts with what exists, **stop and
ask** — do not silently overwrite or create a parallel implementation.

**Stack (fixed, do not re-decide)**: Next.js 16 + TypeScript + Tailwind +
Recharts + lightweight-charts, Node 20, npm. FastAPI + Python 3.11+, pip +
`requirements.txt`. PostgreSQL (schemas: `core`, `market_data`,
`fundamentals`, `content`, `funds`, `market_pulse`, `users`, `ops`), Redis,
arq worker. Docker Compose.

**Design system (fixed)**: existing tokens in
`frontend/src/app/globals.css` — gold accent, Fraunces display + Inter
body, RGB-triplet CSS vars. An ESLint rule **fails the build** on any
hardcoded hex. Do not introduce a new palette or font stack.

**Non-negotiables (`CLAUDE.md` — never dilute)**:
1. Never call `/stock_forecasts` or `/stock_target_price`.
2. Allowlist field-stripping BEFORE storage, never at read time.
3. No `eval`/`exec` on user-influenced input.
4. Informational-only disclaimer on every screening/signal page.
5. IndianAPI called only from background jobs, never a live request path.
6. Auth tokens in httpOnly cookies only, never `localStorage`.
7. Per-user isolation enforced at query level.

**Working style**: plan first, pause for my review, then implement. A claim
of "done" requires evidence — real command output, `file:line`, or a real
before/after value. Append a session summary to `PROJECT_STATUS.md`. If
this prompt's assumptions turn out to be wrong, **stop and amend
`docs/BUILD_PLAN_V2.md`** before continuing.

---

## THIS SESSION: Prompt 14A — Local Production Profile & Soak Readiness

Full spec is in `docs/BUILD_PLAN_V2.md` under "Prompt 14 — Deployment".
Read it. Summary follows.

### Why this shape

Hosting decision: **local for now**, no VPS yet. Prompt 14 was split
because of one observation — the ingestion soak (Prompt 15a) is the
longest calendar-blocked item in the whole plan, and it does **not** need
a public server. Running it locally starting this week instead of on a VPS
in month 3 is the single biggest schedule win available.

So the goal here is *production-shaped*, not *publicly reachable*.
Everything built here must transfer unchanged to a VPS in 14B. Nothing
throwaway.

### Scope

1. **Run the production compose profile locally** — `docker-compose.yml`,
   not `.dev.yml`. Real build, no hot reload, restart policies on.

2. **PgBouncer** in front of PostgreSQL. Screener aggregation queries plus
   the arq worker will exhaust naive connection handling.

3. **Redis AOF persistence.** `snapshot_cache` and the screener result
   cache should survive a restart rather than cold-starting into a
   thundering herd against the DB.

4. **Umami self-hosted** in the same stack. Then set
   `NEXT_PUBLIC_UMAMI_URL` and `NEXT_PUBLIC_UMAMI_SITE_ID`. Until these are
   set, every analytics event added in Prompt 12 silently no-ops — the
   instrumentation exists and is currently dead.

5. **Automated backups on a schedule**, written to a *different physical
   disk or a cloud bucket*. A backup on the same disk as the database is
   not a backup.

   **Already built, not yet proven**: `ops/backup.sh` and
   `ops/restore_drill.sh` exist, along with
   `docker-compose.restore-drill.yml` (a throwaway tmpfs Postgres for the
   drill) and `docs/BACKUP_RESTORE.md`. Design: `pg_dump -Fc` plus a
   `.manifest.json` recording row counts for 9 critical tables *at backup
   time*, so the drill compares restored counts against the manifest —
   not against the live DB, which would drift and produce false failures.
   Verified so far: shell syntax (`bash -n`), the embedded Python diff
   logic executed standalone against synthetic match/mismatch data, and
   every table name cross-checked against the real SQLAlchemy models. **Not
   yet run against a real Docker stack** — no Docker in the sandbox that
   wrote them. First thing this session should do is run them for real:

   ```bash
   docker compose up -d
   ./ops/backup.sh
   ./ops/restore_drill.sh    # must print PASSED and exit 0
   ```

   If it doesn't pass cleanly, fix it before anything else in this
   session — that failure mode is the whole reason this exists.

6. **Restore drill, automated and scheduled.** `ops/restore_drill.sh`
   above is the mechanism; `docs/BACKUP_RESTORE.md` has the cron entries
   (nightly backup, weekly drill) — wire them into host crontab and
   confirm a failure is loud (cron `MAILTO` or equivalent), not a log
   file nobody reads.

7. **Secrets discipline** — `.env` permissioned, never committed, never
   logged. These values become production values later.

8. **Soak instrumentation check.** Confirm `ops.job_runs`,
   `ops.data_quality_flags`, and `ops.api_usage_log` populate, and that the
   Prompt 11 admin dashboard renders them. This is the entire observation
   surface for the soak — if it is wrong, the soak measures nothing.

9. **Settle the Prompt 12 deferrals a local prod build can settle**: real
   Core Web Vitals against a production build, a real Locust run recording
   p95 and error rate against `docs/PERFORMANCE_BUDGET.md`, and Umami
   events actually arriving. PWA installability needs real HTTPS — defer.

### Explicitly out of scope

Public access, domain, CA-issued TLS, CDN, continuous deployment, staging,
server hardening. All of that is **14B**, and 14B is mandatory before
Prompt 16 (SEO) and Prompt 21 (payments). Do not start it here.

### Known constraint — sandbox vs host

Backend Python packages can be installed in the sandbox venv safely.
**Do not run `npm install` or `npm test` against `frontend/node_modules`
from the sandbox** — this previously corrupted the host toolchain. For
frontend checks, copy the tree (minus `node_modules` and `.next`) to
`/tmp`, install fresh there, and run `tsc`/`eslint`/`vitest` in isolation.

### Verify — the gate for this prompt

Do not report done until each of these has real evidence:

- [ ] Production profile runs **7 unattended days** with the worker firing
      on schedule (`ops.job_runs` history is the evidence).
- [ ] **Machine reboot recovers every container** with no manual step.
- [ ] **A backup actually restored** into a scratch DB, with a row-count
      diff shown. Taken is not tested.
- [ ] Locust run produces real p95 and error-rate numbers, recorded
      against `docs/PERFORMANCE_BUDGET.md` targets.
- [ ] Umami dashboard shows real events from real navigation.
- [ ] Admin dashboard renders real job history and any quality flags.

**Kill criterion**: if restore-from-backup fails, stop all other work until
it passes. A system holding portfolio data without a tested restore path is
not something to keep building on.

### On finishing

- Append the session summary to `PROJECT_STATUS.md`, marking anything
  unverifiable as **UNVERIFIED** rather than assuming a pass.
- Commit with reasoning in the message.
- Write `docs/sessions/PROMPT_15_KICKOFF.md` for the soak session, informed
  by whatever this session actually learned about the ingestion behaviour.
- If anything here proved the plan wrong, amend `docs/BUILD_PLAN_V2.md`
  first and say so.
