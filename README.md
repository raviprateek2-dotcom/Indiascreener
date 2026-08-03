# IndiScreener

A fundamental + technical stock screening web app for Nifty 100 Indian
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
3. Apply migrations:
   ```
   docker compose exec backend alembic upgrade head
   ```
4. Seed the Nifty 100 universe:
   ```
   docker compose exec backend python scripts/seed_nifty100.py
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
| Migrations | `docker compose exec backend alembic upgrade head` |
| Backend lint | `docker compose exec backend ruff check .` |
| Frontend lint | `docker compose exec frontend npm run lint` |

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
