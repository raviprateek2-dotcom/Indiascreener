# Project Status

## Session: Prompt 1 (Foundation) — built and verified in a sandboxed
environment without Docker available; Docker layer itself is UNVERIFIED
and needs confirmation on a real machine.

### Built and verified for real (actual commands run, not assumed)
- **Backend**: FastAPI app scaffolded (`app/main.py`, `app/core/config.py`,
  `app/db/session.py`, `app/db/base.py`). Health endpoint reports DB
  reachability without crashing when the DB is unreachable — confirmed by
  actually running it with no Postgres available.
  - `pytest --cov`: 2 tests pass, 84% coverage.
  - `ruff check .`: clean.
  - `mypy app`: clean (one real error found and fixed —
    a missing return type annotation).
- **Frontend**: Next.js app scaffolded (`src/app/layout.tsx`, `page.tsx`,
  `src/components/Disclaimer.tsx` — built in from day one per the
  non-negotiable disclaimer rule).
  - `vitest run --coverage`: 1 test passes, Disclaimer.tsx at 100%
    coverage; other files not yet tested (expected at this stage).
  - `eslint`: clean.
  - `tsc --noEmit`: clean.
- **Dependency security — two real issues found and fixed, not assumed
  clean:**
  - Initially pinned Next.js version had a long list of real CVEs
    (several critical). Fixed by upgrading to the actual current stable
    release plus `overrides` for two vulnerable nested dependencies
    (`sharp`, `postcss`). `npm audit`: 0 vulnerabilities, confirmed.
  - The vitest version needed to clear its own CVE turned out to be
    genuinely broken (a real JSX-parsing bug in vitest 4.1.10, not a
    config mistake) — resolved by using `vitest@3.2.7`, which is patched
    past the vulnerable range without the bleeding-edge instability.
- **CI pipeline** (`.github/workflows/ci.yml`): lint, type-check, tests,
  migration-against-fresh-DB check, dependency scanning, Docker build with
  layer caching, for both backend and frontend. Coverage-diff enforcement
  configured via `codecov.yml` (patch coverage ≥80%, blocking; project-wide
  aggregate is informational only, non-blocking) — **this requires a
  CODECOV_TOKEN GitHub secret to actually run; not yet set up, since that
  needs a real codecov.io account.**
- **Docker Compose** (`docker-compose.yml` + `docker-compose.dev.yml`
  override): named Postgres volume for persistence, health checks,
  `depends_on: condition: service_healthy` ordering, hot-reload volumes in
  the dev override. **Not run or tested in this session — Docker isn't
  available in this sandbox. Verify this yourself before trusting it.**

### Explicitly not yet built
Pre-commit hooks are configured (`.pre-commit-config.yaml`) but not
installed/run. Everything from Prompt 2 onward (schema, auth, IndianAPI
integration, all features) — none of it exists yet.

### What to verify yourself before trusting this foundation
1. `docker compose -f docker-compose.yml -f docker-compose.dev.yml up` —
   confirm all four services start and reach a healthy state.
2. Confirm hot reload actually works (edit a file in each service, confirm
   it reflects without a rebuild).
3. Set up a real codecov.io account and add `CODECOV_TOKEN` as a GitHub
   secret, then confirm a test PR with an intentionally undertested change
   actually fails the patch-coverage check.
4. Confirm `docker compose down && docker compose up` (without `-v`)
   preserves data across the cycle — this project has lost data to exactly
   this gap before.

## Session: Docker verification on a real machine (Windows + Docker Desktop)

Ran the Prompt 1 runbook (steps 1–8) for real, on the user's own machine,
against the previous session's "not yet verified" items. Two of the four
things flagged above are now confirmed; two remain open.

### Built and verified for real
- **`.env`**: created from `.env.example`, `POSTGRES_PASSWORD` replaced
  with a real `openssl rand -base64 24` value (not the placeholder).
  `.gitignore` confirmed keeping it out of git.
- **`docker compose -f docker-compose.yml -f docker-compose.dev.yml up
  --build`**: all four services (postgres, redis, backend, frontend)
  now start and reach `Healthy`. Two real bugs found and fixed to get
  here (see below) — this did not work on the first, second, or third
  attempt.
- **`GET /health`** from outside the containers (real `curl`/PowerShell
  request, not just the container's own log line):
  `{"status":"ok","environment":"development","database_reachable":true,
  "database_error":null}` — confirmed the backend is talking to a real
  Postgres, not just that the process is up.
- **Frontend loads**: placeholder page renders at `localhost:3000` with
  the `Disclaimer` component text present.
- **Hot reload — confirmed both directions, after a real fix (see
  below)**: edited `frontend/src/app/page.tsx` heading, confirmed it
  updated in the browser without a container restart; edited the `/`
  route in `backend/app/main.py`, confirmed via `curl` without a restart.

### Real bugs found and fixed this session
1. **`backend/Dockerfile.dev` broken build.** `requirements-dev.txt`
   starts with `-r requirements.txt`, but the dev Dockerfile only
   `COPY`'d `requirements-dev.txt`, so `pip install` failed with
   `Could not open requirements file: requirements.txt`. Fixed by
   copying both files before install.
2. **Backend healthcheck missing in dev.** `docker-compose.dev.yml`
   builds backend from `Dockerfile.dev`, which had no `HEALTHCHECK`
   (only the production `Dockerfile` did). Since `frontend`'s
   `depends_on: backend: condition: service_healthy` can never be
   satisfied by a container with no healthcheck at all, `up` failed
   with `Error dependency backend failed to start` even though uvicorn
   itself had started fine. Fixed by adding the same `HEALTHCHECK` to
   `Dockerfile.dev`.
3. **`postgres:16-alpine` image went missing between build and `up`**
   on the user's machine (`No such image`) despite the build log
   showing it pulled earlier — `docker system df` showed heavy
   image/cache pressure (97% reclaimable). Not a repo bug; resolved with
   an explicit `docker pull postgres:16-alpine`. Worth keeping an eye on
   Docker Desktop disk usage if this recurs.
4. **Turbopack doesn't hot-reload across a Windows bind mount.**
   Confirmed against upstream reports (unresolved as of this session:
   vercel/next.js#80665, vercel/next.js#68255) — Turbopack's file
   watcher doesn't see edits made from the Windows side of a Docker
   Desktop bind mount, so `frontend`'s dev server never noticed file
   changes. Fixed in `docker-compose.dev.yml` only (native `next dev`
   outside Docker is untouched): `frontend` now runs
   `npm run dev -- --webpack` with `WATCHPACK_POLLING=true` and
   `CHOKIDAR_USEPOLLING=true`. Backend's `uvicorn --reload` has the same
   underlying inotify-over-bind-mount problem, so
   `WATCHFILES_FORCE_POLLING=true` was added there too pre-emptively
   (not yet independently hit as a bug, but same root cause).

### Closed out after the above
- **Git**: root commit made (`235e8ab`, then amended to `da570f8` after
  removing four stray empty test files that got swept into `git add .`
  by accident). 46 files, clean.
- **`docker compose down` / `up` data persistence — confirmed for
  real.** Created a real table + row in Postgres
  (`persistence_check`), ran `docker compose down` (no `-v`) then
  `up -d`, and `SELECT * FROM persistence_check` still returned the
  row. The named `postgres_data` volume genuinely survives a
  down/up cycle. Test table dropped afterward — not part of the real
  schema.

### Still open
- **Codecov token / CI** — still not set up (unchanged from prior
  session).
- Hydration console warnings seen during this session
  (`data-new-gr-c-s-check-loaded`, `data-gr-ext-installed`) were
  confirmed to be the Grammarly browser extension patching the DOM
  before React hydrates — not an app bug, no code change needed.
