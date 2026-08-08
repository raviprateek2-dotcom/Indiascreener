# Prompt 15 Kickoff — Production Soak, Closed Beta & Unit Economics

> Paste everything below the line into a fresh session opened on `C:\FP`.

---

## CONTEXT ANCHOR — IndiScreener

This is an EXISTING, WORKING codebase at `C:\FP`, not a greenfield build.
Prompts 1–13 of `docs/BUILD_PLAN.md` and Prompt 14A of
`docs/BUILD_PLAN_V2.md` are complete and committed. Read `CLAUDE.md`,
`PROJECT_STATUS.md` (especially the Prompt 14A session at the end), and
`docs/BUILD_PLAN_V2.md` before writing any code. If this prompt
conflicts with what exists, **stop and ask** — do not silently overwrite
or create a parallel implementation.

**Stack (fixed, do not re-decide)**: Next.js 16 + TypeScript + Tailwind +
Recharts + lightweight-charts, Node 20, npm. FastAPI + Python 3.11+, pip
+ `requirements.txt`. PostgreSQL (schemas: `core`, `market_data`,
`fundamentals`, `content`, `funds`, `market_pulse`, `users`, `ops`),
Redis, arq worker, **PgBouncer** (added in 14A, transaction pooling —
migrations bypass it, see README.md). Docker Compose, **self-hosted
Umami** (added in 14A), **Windows Task Scheduler** for backup/restore-
drill scheduling (added in 14A — this host has no cron; see
`docs/BACKUP_RESTORE.md`).

**Non-negotiables (`CLAUDE.md` — never dilute)**:
1. Never call `/stock_forecasts` or `/stock_target_price`.
2. Allowlist field-stripping BEFORE storage, never at read time.
3. No `eval`/`exec` on user-influenced input.
4. Informational-only disclaimer on every screening/signal page.
5. IndianAPI called only from background jobs, never a live request path.
6. Auth tokens in httpOnly cookies only, never `localStorage`.
7. Per-user isolation enforced at query level.

**Working style**: plan first, pause for review, then implement. A claim
of "done" requires evidence — real command output, `file:line`, or a real
before/after value. Append a session summary to `PROJECT_STATUS.md`. If
this prompt's assumptions turn out to be wrong, **stop and amend
`docs/BUILD_PLAN_V2.md`** before continuing.

---

## THIS SESSION: Prompt 15a — Ingestion Soak (start/monitor only)

Full spec is in `docs/BUILD_PLAN_V2.md` under "Prompt 15 — Production
Soak, Closed Beta & Unit Economics." Read it. This kickoff scopes only
**15a** (the ingestion soak) — 15b (closed beta) needs 14B or a tunnel,
neither of which exists yet; 15c/15d depend on 15b's real user data.
Starting 15a doesn't require any of that, per the whole reason 14 was
split into A/B in the first place.

### Why this shape

14A proved the local production stack is genuinely production-shaped:
real backup/restore drill (including a forced-failure test of the alert
path), real scheduled backup + weekly drill via Windows Task Scheduler,
real PgBouncer pooling, real Redis persistence, a real admin dashboard
that actually renders ingestion health (this was broken — a stale
proxy-route allowlist silently 404'd every admin panel — fixed and
verified this session). The soak itself just needs to run and be
watched. This session's job is to **start the clock for real and
establish a watching cadence**, not to build anything new.

### Before anything else — two real gaps from 14A to close first

14A's session found two things that will pollute the soak's signal if
left as-is. Fix both before treating `ops.job_runs` as a trustworthy
observation surface:

1. **Orphaned `running` job rows.** Several rows in `ops.job_runs` are
   stuck at `status='running'`, `completed_at=null`, dating back to
   2026-08-03 — arq jobs interrupted by container restarts during dev
   iteration, never marked failed or completed. Check for real:
   ```sql
   SELECT job_type, started_at FROM ops.job_runs
   WHERE status = 'running' AND started_at < now() - interval '1 hour';
   ```
   Decide: a one-time cleanup update (mark them `failed` with a note),
   and/or a small safety-net job that sweeps stale `running` rows past
   some threshold. Without this, the admin dashboard's "last status"
   column will read ambiguously for job types that hit this once.

2. **Confirm the worker is actually running on schedule, right now,
   before trusting a week of silence.** `docker compose ps worker`
   should show `healthy` continuously; `ops.job_runs` should show new
   rows appearing on the arq cron schedule (`app/worker.py`) without
   you doing anything. If it isn't, the soak hasn't actually started
   yet no matter how many days pass.

### Scope

1. **Confirm production profile is up and will stay up.** `docker
   compose ps` — all services healthy. This machine is Windows without
   a service manager keeping Docker Desktop itself running across a
   normal shutdown — confirm with the user whether this machine stays
   powered on and logged-in for the soak window, since Windows Task
   Scheduler's backup/drill tasks (14A) only fire when the user is
   logged in (documented limitation, see `docs/BACKUP_RESTORE.md`).

2. **Watch, don't rebuild.** Daily (or as convenient), check via the
   real admin dashboard at `http://localhost:3000/admin` (now genuinely
   functional — log in with an admin account; 14A's session created one
   for verification purposes and left it in the DB, or promote a real
   one via the same SQL pattern documented in that session):
   - Ingestion health table — every job type showing recent `Success`.
   - Data-quality review queue — triage new flags as they appear
     (`MOTHERSON`'s `currentPrice` flag from 14A is still sitting there
     unreviewed — a real example of what this queue is for).
   - IndianAPI budget usage — watch the running total against the
     ~50,000/month free-tier ceiling; this is the first real read on
     whether Prompt 3's original budget estimate holds.

3. **Watch for the specific real-world events BUILD_PLAN_V2 calls out**:
   at least one earnings cycle (quarterly results landing on schedule)
   and at least one corporate-action event (split/bonus/dividend
   adjusting correctly *in production*, not just in the test fixture).

4. **Track the circuit breaker and budget governor under real
   cadence** — do they trip on real provider flakiness and recover
   cleanly? Does the budget degradation curve (LOW cut first, then
   MARKET_WIDE, then STANDARD, CRITICAL last) actually engage if usage
   climbs, or does the soak never get close enough to find out?

5. **15b/c/d are explicitly out of scope for this session** — no closed
   beta, no pricing interviews, no unit-economics spreadsheet yet. Note
   in `PROJECT_STATUS.md` if/when 14B (or a tunnel) becomes available,
   since that's what unblocks them.

### Explicitly out of scope

Closed beta recruitment, pricing research, the unit-economics model
(15b/c/d) — all blocked on 14B or a tunnel, per `docs/BUILD_PLAN_V2.md`.
Do not start Prompt 16 (SEO), 17 (screener depth), 18 (stock page
depth), or 19 (discovery/polish) from this kickoff — they may run in
parallel with the soak per the plan's own sequencing, but each needs its
own kickoff, not folded into this one.

### Known constraint — sandbox vs host

Backend Python packages can be installed in the sandbox venv safely.
**Do not run `npm install` or `npm test` against
`frontend/node_modules`from the sandbox** — this previously corrupted
the host toolchain. For frontend checks, copy the tree (minus
`node_modules` and `.next`) to `/tmp`, install fresh there, and run
`tsc`/`eslint`/`vitest` in isolation.

### A real, machine-specific risk from 14A worth knowing about

Mid-14A-session, this machine's C: drive hit 0 bytes free (partly this
project's own Docker image builds, partly pre-existing OS/dev-tool
cruft unrelated to this project), which left Docker Desktop's own
process stuck and unresponsive for several minutes before a full
Docker Desktop restart recovered it (containers came back up
automatically via `restart: unless-stopped` — real, if unplanned,
evidence the recovery mechanism works). If disk space gets tight again
during a multi-week soak, expect the same failure mode. Cheap, safe,
reversible mitigations already known from that session: `npm cache
clean --force`, `pip cache purge`, `docker builder prune -af`. Bigger
candidates (`C:\Windows.old`, 16GB; two orphaned `indiscreener_*` Docker
volumes from an old naming convention) were surfaced but declined by
the user last session — worth asking again if space gets critical.

### Verify — the gate for this prompt

This is a calendar-blocked prompt; "verify" here means confirming the
watching cadence is actually happening, not a one-shot technical check.

- [ ] Worker confirmed running on schedule for real (fresh `job_runs`
      rows appearing without manual intervention) at session start.
- [ ] Orphaned `running` rows from 14A resolved (cleaned up and/or a
      sweep mechanism added).
- [ ] At least one real session mid-soak actually reviewing the admin
      dashboard's data-quality queue and budget usage, not just
      confirming the containers are up.
- [ ] `docs/BUILD_PLAN_V2.md`'s Prompt 15 success metric progress
      tracked honestly: 4 weeks of ingestion with no *unexplained*
      data-quality flag (explained ones, like MOTHERSON's, are fine —
      that's the queue working as intended).

**Kill criterion** (from `docs/BUILD_PLAN_V2.md`): if beta users don't
return in week 3 — not reachable this session since 15b hasn't started.
The soak-specific risk to watch for instead: if the budget governor or
circuit breaker fail to hold under real cadence, or if a real corporate
action fails to adjust correctly in production, stop and fix before
letting more calendar time pass on a soak that isn't actually proving
anything.

### On finishing (each session that touches this prompt, until the soak window closes)

- Append a session summary to `PROJECT_STATUS.md` — real dates, real
  numbers from `ops.api_usage_log`/`ops.job_runs`/
  `ops.data_quality_flags`, not "seems fine."
- Once 4 weeks have genuinely elapsed with the criteria above met, move
  to 15b and write that session's own kickoff, informed by what the
  soak actually showed (real budget usage vs. the original Prompt 3
  estimate, any circuit-breaker trips, any corporate-action edge cases)
  — 15b's beta-user instrumentation should be primed with real
  knowledge of where ingestion is fragile, not planned in the abstract.
