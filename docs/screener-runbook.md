# Indiscreener Local & CI Runbook

This runbook documents how to run, migrate, seed, and test the **Indiscreener** workspace inside this repository (`src/screener/`, `apps/web/`, `pipeline/`, `api/`).

## 1. Local Infrastructure (Docker Postgres 16 + Redis 7)

Start PostgreSQL and Redis (example local ports used in verification: `5433` for Postgres, `6380` for Redis):

```bash
export DATABASE_URL="postgresql://sportify_user:SportifySecurePass2026!@127.0.0.1:5433/rhea_screener"
export REDIS_URL="redis://127.0.0.1:6380"
export JWT_SECRET="super_secret_jwt_screener_key_2026_sebi_compliant"
```

## 2. Schema Migrations & Golden/Universe Seeding

Run migrations in order:

```bash
npm run screener:migrate
npm run screener:migrate:v2
npm run screener:migrate:v3
npm run screener:seed
npm run screener:seed:universe
```

To verify rollback reversibility (`src/screener/db/down.sql`):

```bash
npm run screener:migrate:down
```

## 3. Verification & Quality Gates

- **Screener API, Formula, Ingestion & Audit Regression Tests:**
  ```bash
  npx vitest run --no-file-parallelism tests/screener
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
  npm run build
  ```

## 4. Security & Operational Notes

- `CORS_ORIGIN` must list explicit origins (wildcards `*` are stripped).
- `/metrics` requires `METRICS_AUTH_TOKEN` (or `SYNC_ADMIN_TOKEN`) via `Authorization: Bearer <token>`.
- `POST /api/v1/auth/logout` revokes active JWTs in Redis (`jti` / user revocation timestamp).
- `sync.ts` skips NSE/BSE non-trading holidays via `src/screener/ingestion/marketCalendar.ts` and never synthesizes flat OHLC bars.
