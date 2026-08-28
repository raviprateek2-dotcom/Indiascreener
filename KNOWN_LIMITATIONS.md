# KNOWN_LIMITATIONS.md

Issues surfaced during the production-readiness audit (`PROJECT_AUDIT.md`).
This file is the **current** status after the 2026-08-26 follow-up pass
that resolved the previously-deferred engineering items. What remains here
genuinely can't be resolved without external access or a live/paid action.

## RESOLVED in the 2026-08-26 follow-up pass

The following were open in the earlier audit and are now **fixed** (moved
here for the record; details in `PROJECT_AUDIT.md`):

- **Two disagreeing forensic-scoring engines** — RESOLVED. Per the product
  decision, `forensic_scores.py` is now the single canonical source:
  `screener/snapshot.py` calls `compute_piotroski_f_score` /
  `compute_altman_z_score` (the same functions the Forensics tab /
  Portfolio Doctor use), so a stock's screener-filterable score can no
  longer differ from the one shown on its own page. The two divergent
  snapshot-local implementations were deleted. Verified on real data
  (15/15 sampled companies now agree) and locked in by a new integration
  test.
- **`backend/app/scripts/` vs `backend/scripts/` sprawl** — RESOLVED
  non-destructively. The non-canonical `backend/app/scripts/` tree (41
  files) was moved into `backend/scripts/_archive/` (git history
  preserved), with a README explaining the keep/delete reconciliation a
  human should do per script. Canonical `backend/scripts/` untouched;
  archive excluded from ruff.
- **Remaining phantom design-token sweep** — RESOLVED. A fresh scan of the
  (rewritten) codebase found the earlier phantom tokens now either defined
  in `tailwind.config.cjs`/`globals.css` (`accent-contrast`,
  `surface-muted`) or gone. The one new phantom (`outline-hidden`, a
  Tailwind v4 class name in a v3.4 project) was fixed to `outline-none`.
- **Portfolio Doctor N+1** — RESOLVED. `Company`, `ValuationHistory`, and
  `Annual` are now batch-loaded via `.in_()` / a shared latest-per-symbol
  helper instead of per-holding queries.
- **Missing user-scoped and audit-log indexes** — RESOLVED. Migration
  `d5e1a7f3b920` adds them (created CONCURRENTLY); applied to the running
  DB and verified reversible.
- **Systemic Zod-validation gap** — RESOLVED. `request()` now runs a
  **non-throwing** `safeParse` (reports drift to console/Sentry, returns
  the raw payload so a drifted schema can't break a live page) and the
  structured-data endpoints are wired to their schemas. Deliberately
  decoupled from the compile-time type so wiring can never introduce a
  build error. Confirmed this surfaced real drift: `userSchema` and
  `adminAccountSchema` are missing the subscription fields their response
  types carry — see the follow-up note below.
- **FastAPI `/docs`/`/redoc`/`/openapi.json` exposure** — RESOLVED. Gated
  behind `settings.is_production` in `main.py` (disabled in production).
  Verified live: the running prod container serves the app but not `/docs`.

## Still open

**Trivial-response endpoints left unvalidated (intentional).** ~40 of the
client functions in `lib/session.ts` return bare acknowledgement shapes
(`{ message }`, `{ ok }`, `{ marked_read }`, `void`, `{ id, symbol }`).
Their "schema" would be a one-field object with no meaningful drift
surface, so they're intentionally not wired. Only structured-domain
responses got schemas.

**Two drifted schemas to reconcile (surfaced by the Zod wiring).**
`userSchema` and `adminAccountSchema` in `lib/schemas.ts` are missing the
`subscription_tier` / `effective_tier` / `trial_used_at` /
`subscription_expires_at` fields their response types (`User`,
`AdminAccount`) declare. The non-throwing validator tolerates this (zod
strips unknown keys), so it's not user-facing — but these schemas should
be brought back in line so their validation actually covers those fields.
Left as a follow-up because the same schemas are `.parse()`d hard by the
SSR path (`lib/api.ts`), so adding fields needs checking against what each
SSR endpoint actually returns to avoid breaking server render.

## Explicitly out of scope (external / live / paid actions)

**Live Razorpay checkout flow.** The webhook-processing path is code-
tested, but triggering a real checkout through the UI would create a real
(or real-sandbox) payment record — not something to do without explicit
authorization for that specific action.

**`/health` environment/DB-status disclosure.** Minor; its intended
mitigation is proxy-layer routing (Caddy), which lives outside this repo.

**A genuinely exhaustive security penetration test.** The audit was a
thorough code-level review, not a live pentest against a running
deployment with real traffic, nor a live-CVE dependency scan, nor a review
of infrastructure/proxy config outside this repo.
