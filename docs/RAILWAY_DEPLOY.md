# Deploying TheScreener on Railway

Railway can host the **whole** stack — frontend, backend API, the persistent
`arq` worker (with its 18 internal cron jobs), Postgres, and Redis — unlike a
serverless host. This is the concrete setup. Config files are committed
(`backend/railway.json`, `backend/railway.worker.json`, `frontend/railway.json`);
everything else below is dashboard/CLI setup you drive.

## Services (5 core + 1 volume)

| Service | Source (Root Dir) | Config file | Public domain? |
|---|---|---|---|
| **frontend** | `frontend/` | `railway.json` | ✅ (users) |
| **backend** | `backend/` | `railway.json` (uvicorn) | ✅ (Razorpay webhook + optional) |
| **worker** | `backend/` | `railway.worker.json` (arq) | ❌ internal only |
| **Postgres** | Railway plugin | — | ❌ |
| **Redis** | Railway plugin | — | ❌ |
| **Volume** | attached to backend | — | for `/app/data/logos` |

Backend and worker share `backend/Dockerfile` and differ only by config file —
so create the worker as a second service on the same repo/root and set its
**Config File Path = `railway.worker.json`** (Settings → Config-as-code). That
keeps the worker from inheriting the backend's `/health` HTTP healthcheck (arq
has no HTTP server).

## Deploy order

1. **New Project** → add the **Postgres** and **Redis** plugins first.
2. **New Service → GitHub repo** → this repo. Set **Root Directory = `backend`**.
   This is the **backend** service (picks up `backend/railway.json`).
3. **New Service** on the same repo → Root Directory = `backend` again → in
   Settings set **Config File Path = `railway.worker.json`**. This is the **worker**.
4. **New Service** on the same repo → Root Directory = `frontend`. The **frontend**.
5. Set the env vars (next section) on each service.
6. **Attach a Volume** to the backend at mount path `/app/data` (logo cache).
7. Run migrations (below), then let the services deploy.
8. Generate a public domain for **frontend** (Settings → Networking) and for
   **backend** (needed for the Razorpay webhook URL).

## Environment variables — checklist

Railway references another service's vars with `${{ServiceName.VAR}}`. Use the
**exact** names shown in that service's Variables tab (Postgres/Redis names can
vary by plugin version).

### backend + worker (set on BOTH services)
Required — no defaults, the app won't start without them:
- [ ] `ENVIRONMENT=production`
- [ ] `JWT_SECRET` = a long random string (`openssl rand -hex 32`)
- [ ] `INDIANAPI_KEY` = your IndianAPI key
- [ ] `DATABASE_URL` — **must use the psycopg driver scheme** (the app uses
      psycopg 3; a bare `postgresql://` would try psycopg2 and fail). Build it
      from the Postgres service's vars, keeping the private domain:
      ```
      postgresql+psycopg://${{Postgres.PGUSER}}:${{Postgres.PGPASSWORD}}@${{Postgres.RAILWAY_PRIVATE_DOMAIN}}:5432/${{Postgres.PGDATABASE}}
      ```
- [ ] `REDIS_URL=${{Redis.REDIS_URL}}` (redis-py accepts the plain scheme — no change needed)

Strongly recommended for a real deploy (have defaults, but the defaults are localhost):
- [ ] `FRONTEND_BASE_URL=https://<your-frontend-domain>` (used in emails, links, digests)
- [ ] `ALLOWED_ORIGINS=["https://<your-frontend-domain>"]` (CORS)
- [ ] `COOKIE_DOMAIN=<your-apex-domain>` **only if** frontend and backend share a
      parent domain (e.g. `.thescreener.com`); leave unset if they're on
      different domains and rely on the frontend proxy (see "Cookies" below)
- [ ] `EMAIL_FROM_ADDRESS=noreply@<your-verified-domain>`

Optional — set each only when you turn that feature on (all default to "off/no-op"):
- [ ] `RESEND_API_KEY` (transactional email; without it, sends log-only in dev,
      and are refused in production — set it before real signups)
- [ ] `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`,
      `RAZORPAY_PLAN_ID`, `RAZORPAY_PLAN_ID_SEMI_ANNUAL`, `RAZORPAY_PLAN_ID_ANNUAL`
- [ ] `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`
- [ ] `APPLE_OAUTH_CLIENT_ID`, `APPLE_OAUTH_TEAM_ID`, `APPLE_OAUTH_KEY_ID`, `APPLE_OAUTH_PRIVATE_KEY`
- [ ] `SENTRY_DSN` (backend errors)
- [ ] `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (web push)
- [ ] `TELEGRAM_BOT_TOKEN` (alert channel — free)
- [ ] `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` (alert channel — paid)

### frontend
- [ ] `NODE_ENV=production` (build-time; the Dockerfile pins it, but set it so the
      `prebuild` guard is satisfied and Next builds in prod mode)
- [ ] `HOSTNAME=0.0.0.0` (so the Next standalone server binds all interfaces on Railway)
- [ ] `INTERNAL_API_URL=http://${{backend.RAILWAY_PRIVATE_DOMAIN}}:${{backend.PORT}}`
      — the proxy (`/api/backend/[...path]`) forwards here over private networking
- [ ] `NEXT_PUBLIC_SENTRY_DSN` (optional; **build-time** — inlined into the client bundle)
- [ ] `NEXT_PUBLIC_UMAMI_URL`, `NEXT_PUBLIC_UMAMI_SITE_ID` (optional analytics; build-time)
- [ ] `REVALIDATION_SECRET` (optional; guards the `/api/revalidate` route — set if you use ISR revalidation)

> `NEXT_PUBLIC_*` are **baked at build time**, not read at runtime — set them
> before the frontend service builds, and rebuild if you change them.

## Migrations
Run once per deploy, against the direct `DATABASE_URL` (no PgBouncer on Railway —
you point straight at Railway Postgres). Either:
- Set it as the **backend** service's **Pre-Deploy Command**:
  `alembic upgrade head`, **or**
- One-off via CLI: `railway run --service backend alembic upgrade head`

Alembic is idempotent, so re-running is safe.

## Known gotchas (from the codebase)
1. **Logo cache is a shared path.** The worker *writes* company logos to
   `/app/data/logos` and the backend *serves* them (`/logos/*.png`). A Railway
   Volume attaches to **one** service. Options, cleanest first:
   - Move logo storage to object storage (Cloudflare R2 / S3) — best for scale.
   - Or attach the volume to the **backend** and move the `cache_company_logos`
     job so the backend refreshes them (it already serves them).
   - Short-term: attach to the backend; the worker's logo job simply won't
     persist across the boundary (logos just won't populate until moved).
2. **PgBouncer is not needed.** The compose stack pools via PgBouncer; on Railway
   point `DATABASE_URL` straight at Postgres. The "bypass PgBouncer for
   migrations" note collapses to "use `DATABASE_URL`."
3. **Cookies across origins.** If frontend and backend are on **different**
   domains, keep auth working through the frontend proxy (which forwards
   `Set-Cookie` server-side) and leave `COOKIE_DOMAIN` unset. If they share a
   parent domain, set `COOKIE_DOMAIN=.yourdomain.com`.
4. **Razorpay webhook** needs the backend's **public** URL:
   `https://<backend-domain>/webhooks/razorpay` — configure it in the Razorpay
   dashboard and set `RAZORPAY_WEBHOOK_SECRET` to match.
5. **Worker replicas = 1.** Keep `numReplicas: 1` on the worker; the cron jobs
   use a Redis `job_lock`, but a single replica is the safe default for scheduled work.

## Verify after deploy
- Backend: `GET https://<backend>/health` → `200`.
- Frontend loads; a data page (e.g. `/screener`) returns rows once the worker
  has run the ingest jobs (arq runs them on its own schedule — the first full
  snapshot appears after the daily ingest window, or trigger a run manually via
  `railway run --service worker python -c "import asyncio; from app.worker import ingest_market_wide; asyncio.run(ingest_market_wide({}))"`).
- Bhavcopy OHLC (candlestick data) populates after `ingest_bhavcopy_ohlc_daily`
  runs on consecutive business days — the candlestick scanners self-heal into
  the UI once it does.

## Cost
Five always-on services (frontend, backend, worker, Postgres, Redis) plus a
volume. The 24/7 worker + two databases mean this needs Railway's usage-based
paid tier, not the trial credit — budget accordingly.
