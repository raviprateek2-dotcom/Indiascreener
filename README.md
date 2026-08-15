# IndiScreener

A fundamental + technical stock screening web app for Nifty 250 Indian
listed companies. This is informational tooling only — never investment
or tax advice — and every screening/signal page carries a visible
disclaimer to that effect. See `CLAUDE.md` for the full set of
non-negotiable product/compliance rules this codebase is built against.

## Stack

- **Frontend**: Next.js (TypeScript) + Tailwind + Recharts, Node 20 LTS, npm
- **Backend**: FastAPI, Python 3.11+, pip + `requirements.txt`
- **Data**: PostgreSQL (schema-namespaced: `core`, `market_data`,
  `fundamentals`, `content`, `funds`, `market_pulse`, `users`,
  `portfolio`, `ops`), Redis
- **Data sources**: [IndianAPI](https://indianapi.in) is the sole source
  for company fundamentals, valuation, technicals-derived-inputs, news,
  corporate actions, mutual funds, and commodities. One narrow, explicit
  exception: **NSE Bhavcopy** additionally supplies OHLC (open/high/low)
  price data only, since IndianAPI has no OHLC endpoint of any kind.
  Close/volume and everything else stay IndianAPI-only. See `CLAUDE.md`
  and `docs/PROMPT3_DATA_DICTIONARY.md` for how this was verified.
- **Deploy**: Docker Compose (`docker-compose.yml` for prod,
  `docker-compose.dev.yml` as a dev override with hot reload)

## Getting started

1. Copy `.env.example` to `.env` and fill in real values — in
   particular, generate a real `POSTGRES_PASSWORD` and `JWT_SECRET`
   (e.g. `openssl rand -base64 24`), and add your own `INDIANAPI_KEY`.
   Never commit `.env`.
2. Bring up the dev stack:
   ```
   docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
   ```
   This starts Postgres, Redis, the FastAPI backend (hot reload via
   `uvicorn --reload`), the arq worker, and the Next.js frontend (hot
   reload).
3. Apply migrations. **Bypass PgBouncer for this** — `backend`'s
   `DATABASE_URL` normally routes through PgBouncer's transaction-pooling
   mode (added in Prompt 14A), which DDL/migration locking should not run
   through:
   ```
   set -a; source .env; set +a
   docker compose exec -e DATABASE_URL="postgresql+psycopg://${POSTGRES_USER:-indiscreener}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB:-indiscreener}" \
     backend alembic upgrade head
   ```
4. Seed the Nifty 250 universe:
   ```
   docker compose exec backend python scripts/seed_companies.py
   docker compose exec backend python scripts/seed_presets.py
   ```
5. Backend: http://localhost:8000/health — Frontend: http://localhost:3000

If you add a new Python or npm dependency, the named volumes used for
hot-reload (`backend_site_packages`, `worker_site_packages`,
`frontend_node_modules`) will shadow the rebuilt image's fresh install.
Remove the relevant volume after rebuilding, e.g.:
```
docker compose down
docker volume rm fp_backend_site_packages   # or the affected service's volume
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

## Commands

| Task | Command |
|---|---|
| Backend tests | `docker compose exec backend pytest --cov` |
| Frontend tests | `docker compose exec frontend npm test` |
| Migrations | See step 3 above — bypasses PgBouncer with an explicit `-e DATABASE_URL=...postgres:5432...` override |
| Backend lint | `docker compose exec backend ruff check .` |
| Frontend lint | `docker compose exec frontend npm run lint` |

## Error monitoring (optional)

Both apps report unhandled errors to Sentry if configured — backend via
`backend/app/core/monitoring.py`, frontend via `instrumentation.ts` /
`instrumentation-client.ts`. Fully optional: leave `SENTRY_DSN` and
`NEXT_PUBLIC_SENTRY_DSN` unset in `.env` and neither side initializes
anything (a logged warning in production only, on the backend). To turn
it on:
1. Create a free project at [sentry.io](https://sentry.io) (or point at
   a self-hosted instance) and copy its DSN.
2. Set both `SENTRY_DSN` and `NEXT_PUBLIC_SENTRY_DSN` in `.env` — the
   same DSN works for both, or use two separate Sentry projects if you'd
   rather keep backend/frontend issues apart.
3. `NEXT_PUBLIC_SENTRY_DSN` is baked into the frontend at *build* time
   (see `frontend/Dockerfile`'s comment on why), so a plain
   `docker compose up` picking up a newly-set `.env` value isn't enough —
   rebuild the frontend image: `docker compose build frontend`.
4. Confirm it's working: `docker compose exec backend python
   scripts/verify_sentry.py` sends one real, clearly-labeled test error
   and reports the event ID; check Sentry's Issues tab for it. For the
   frontend, trigger any unhandled error in the running app (or run
   `Sentry.captureException(new Error("test"))` in the browser console)
   and confirm it shows up the same way.

## Pre-commit hooks

`.pre-commit-config.yaml` runs ruff/ruff-format/mypy on the backend and
eslint/tsc on the frontend before each commit. The git hook itself is
installed (`.git/hooks/pre-commit`), but it invokes the `pre-commit`
Python package, which needs to be installed in whatever environment you
run `git commit` from on your own machine (not inside Docker, since git
hooks run on the host):
```
pip install pre-commit
```

## Project docs

- `CLAUDE.md` — non-negotiable rules (compliance, security, data-source
  boundaries) and working conventions for this codebase.
- `docs/BUILD_PLAN.md` — the full sprint-scoped prompt series this
  project is built from, one prompt per major feature area.
- `docs/PROMPT3_DATA_DICTIONARY.md` — every IndianAPI field actually
  verified in use, and what's deliberately excluded, built from real
  captured API responses rather than IndianAPI's own docs (which drifted
  from real behavior in several places).
- `PROJECT_STATUS.md` — running log of what's been built and verified,
  session by session.
- `docs/BUILD_PLAN_V2.md` — the revenue and growth series (Prompts
  14–25): deployment, SEO, monetization, alerts, backtesting.

## License

Proprietary — all rights reserved. See `LICENSE`. This is not an
open-source project.
