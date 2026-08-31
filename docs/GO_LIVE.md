# Go-Live Runbook

The operational companion to the launch plan. Everything here is grounded in
the repo as it stands: `docker-compose.prod.yml`, `ops/`, `.github/workflows/`,
`.env.example`, and `config.py`. Work top to bottom.

Legend: **[you]** needs an account, money, or hardware · **[claude]** already
built or can be produced on request.

---

## A. Accounts to open (start the long poles first)

| Service | Why | Env var(s) it fills | Notes |
|---|---|---|---|
| **Domain** `thescreener.in` | public URL + TLS | `FRONTEND_BASE_URL`, `ALLOWED_ORIGINS` | matches `.env.example`; buy + point DNS at the VPS |
| **Razorpay** | take payments | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RAZORPAY_PLAN_ID` | **KYC is the long pole — start today.** Needs Terms, Privacy, Refund, Contact pages (now all present) |
| **IndianAPI** | all market data | `INDIANAPI_KEY` | paid tier; backend refuses to start without it |
| **Resend** | transactional email | `RESEND_API_KEY` | required outside dev, or email silently console-logs |
| **Sentry** | error monitoring | `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN` | free tier fine; one project or two |
| **VPS** | hosting | (GitHub secret `VPS_HOST`) | 2 vCPU / 4 GB to start; Ubuntu LTS |

---

## B. Secrets — generate the ones you can, source the rest

Copy `.env.example` → `.env` on the server and fill it. Self-generate these
(no account needed):

```bash
openssl rand -base64 24     # POSTGRES_PASSWORD
openssl rand -base64 24     # REDIS_PASSWORD
openssl rand -base64 32     # JWT_SECRET   (required — backend won't start without it)
openssl rand -base64 24     # UMAMI_POSTGRES_PASSWORD
openssl rand -hex 32        # UMAMI_APP_SECRET
# VAPID keypair for web-push:
docker compose exec backend python -c "from py_vapid import Vapid; v=Vapid(); v.generate_keys(); print(v)"
```

Set for production, beyond the generated secrets above:

```ini
ENVIRONMENT=production
INDIANAPI_KEY=...                       # from indianapi.in (paid)
FRONTEND_BASE_URL=https://www.thescreener.in
ALLOWED_ORIGINS=["https://www.thescreener.in","https://thescreener.in"]
RESEND_API_KEY=...                      # from resend.com
SENTRY_DSN=...                          # backend, from sentry.io
NEXT_PUBLIC_SENTRY_DSN=...              # frontend (public by design)
BACKUP_DIR=/mnt/backups/thescreener     # NOT the same disk as the app
RAZORPAY_KEY_ID=rzp_live_...            # after KYC
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...             # you set this when creating the webhook
RAZORPAY_PLAN_ID=plan_...               # from the seed script, step D2
VAPID_SUBJECT=mailto:support@thescreener.in
```

**GitHub → repo Settings → Secrets → Actions** (the deploy workflow reads these):

```
VPS_HOST      = deploy target hostname/IP
VPS_SSH_KEY   = private key for deploy@VPS_HOST
```

> Confirm before launch: the support email used across the Refund/Contact
> pages is `support@thescreener.in` — change it everywhere if you use a
> different address, and add your legal business name / grievance officer to
> the Contact page if Razorpay or the IT Rules require it.

---

## C. Provision the server (once)

```bash
# on the VPS, as root/sudo — hardening (firewall, fail2ban, deploy user, docker)
sudo ./ops/harden_server.sh

# lay out the environments the deploy script expects
sudo mkdir -p /opt/indiscreener/staging /opt/indiscreener/prod
# put docker-compose.*.yml, ops/, and the filled .env in each, owned by deploy
```

---

## D. Deploy — staging first, then payments, then prod

**D1 · Staging dry-run** (prove the stack before prod sees traffic)

```bash
# CI's docker-build pushes an image to GHCR on every main commit.
# On the VPS, from /opt/indiscreener/staging/:
./ops/deploy_remote.sh staging <commit-sha>

# migrations bypass PgBouncer (transaction pooling can't run them):
docker compose -f docker-compose.staging.yml exec \
  -e DATABASE_URL="postgresql+psycopg://$POSTGRES_USER:$POSTGRES_PASSWORD@postgres:5432/$POSTGRES_DB" \
  backend alembic upgrade head

# seed the universe, then let the worker's crons fill it (or trigger manually):
docker compose -f docker-compose.staging.yml exec backend python scripts/seed_companies.py
```

**D2 · Payments** (test mode first)

```bash
# with TEST Razorpay keys in .env — creates/reuses the ₹299 monthly plan:
docker compose exec backend python scripts/seed_razorpay_plan.py
# copy the printed RAZORPAY_PLAN_ID=... line into .env, redeploy.
# In Razorpay dashboard: add webhook -> https://thescreener.in/webhooks/razorpay
#   events: subscription.activated / .charged / .cancelled, payment.failed
#   set the signing secret as RAZORPAY_WEBHOOK_SECRET.
# Do a full test-mode checkout on /pricing; confirm the account flips to Pro.
# Then repeat with LIVE keys after KYC clears; do one real Rs.299 buy + refund.
```

**D3 · Production** (manual, gated)

GitHub → **Actions → deploy-production → Run workflow**, enter the commit SHA
to ship. It SSHes to the VPS and runs `ops/deploy_remote.sh prod <sha>`, which
pulls the image, brings up `docker-compose.prod.yml`, and polls `/health`.
There's a required-reviewer gate (you approve your own deploy). Run the same
migration command against prod after the first deploy.

Rollback if needed: `./ops/rollback.sh` on the VPS.

---

## E. Smoke test — run against the live URL before telling anyone

- [ ] `GET https://thescreener.in/health` → `{"status":"ok","database_reachable":true}`
- [ ] Home page loads over HTTPS; no console errors; valid TLS padlock.
- [ ] `/screener` → run a preset → real rows with real prices (not zeros/mocks).
- [ ] A stock detail page renders financials, forensic scores, and the disclaimer.
- [ ] Sign up → verify email arrives (Resend) → log in → log out.
- [ ] `/pricing` → checkout in Razorpay **test** mode → account flips to Pro → cancel works.
- [ ] Footer links resolve: `/terms` `/privacy` `/refund` `/contact` `/pricing`.
- [ ] `/docs` and `/openapi.json` return 404 in prod (gated off).
- [ ] `docker compose -f docker-compose.prod.yml logs worker` shows "Starting worker for … functions" (18 jobs) and no crash loop.
- [ ] PWA: the browser offers "Install app" (needs the real HTTPS origin + manifest).
- [ ] First backup runs: `./ops/backup.sh` writes to `BACKUP_DIR`; do one `ops/restore_drill.sh` before you rely on it.

---

## F. After launch

Invite the deferred beta users. Watch the three signals already built in:
Sentry (errors), the daily data-health alerts (coverage/integrity/silent-job),
and the ingest failure ledger (`GET /admin/ingest-failures`). Fix what real
traffic surfaces — that feedback is what finally makes it feel finished.
