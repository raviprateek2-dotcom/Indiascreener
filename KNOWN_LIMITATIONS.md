# KNOWN_LIMITATIONS.md

Issues surfaced during the 2026-08-25 production-readiness audit
(`PROJECT_AUDIT.md`) that genuinely can't be resolved without a human
decision, external access, or scope larger than a drive-by fix. Not a
backlog of "nice to haves" — everything here was deliberately left open
with a stated reason.

## Needs a product decision, not an engineering pick

**Two disagreeing forensic-scoring engines (`PROJECT_AUDIT.md` #8).**
`backend/app/services/forensic_scores.py` (Altman Z''-Score, 4-factor, no
market cap) and `backend/app/services/screener/snapshot.py` (classic 1968
Altman Z-Score, 5-factor, needs market cap) both compute something shown
to users as "Altman Z-Score," and disagree — a stock can pass a screener
filter for "Piotroski >= 7" and show a different Piotroski score on its
own Forensics tab. Fixing this requires deciding which formula is
canonical (or that both are intentionally different metrics that need
distinct labels/field names so they stop looking like the same number) —
that's a product/methodology call, not something to pick unilaterally
mid-audit.

## Directory sprawl too large/ambiguous to auto-resolve

**`backend/app/scripts/` vs `backend/scripts/` (`PROJECT_AUDIT.md` #6,
#23).** Beyond the two proven content-loss cases already fixed (5 missing
learn articles, one missing glossary batch — merged into the canonical
tree), the two directories each contain a substantial number of one-off
maintenance/backfill/probe scripts unique to one side or the other
(`audit_data_gaps.py`, `backfill_analyst_forecasts.py`,
`probe_forecast_endpoints.py` and three variants, `seed_nifty1000.py`,
etc.). Whether each of these is still needed, already run once and safe
to delete, or something a future session will reach for can't be
determined from static analysis alone. `backend/app/scripts/` also
carries 88 pre-existing ruff lint errors across 17 files, confirmed
untouched by this session's changes. Deleting any of it without knowing
its status would be exactly the kind of "delete first, ask never"
mistake this audit's own instructions warned against. **Needs a human
pass**: for each script, decide keep (move to the canonical `scripts/`
dir), archive, or delete.

## Deferred — real but lower priority than what got fixed this session

**Remaining phantom design-token sweep (`PROJECT_AUDIT.md` #29).** While
tracking down the "invisible text" reports, a broader pattern turned up:
class names invented at the call site that were never actually added to
`tailwind.config.cjs`, so Tailwind silently generates no CSS for them.
The ones that directly caused illegible text (`text-accent-contrast`,
the `base`/font-size collision, `text-white` on `bg-accent`, and
`MarketHeatmap.tsx`'s cluster) are fixed. Still open, lower priority
because these produce a *missing decorative background/border*, not
illegible text:
- `bg-gain-bg` / `bg-loss-bg` (16 files) — almost certainly meant to be
  the `bg-gain/10` / `bg-loss/10` opacity-tint pattern already used
  correctly elsewhere in the same files' own className strings.
- `bg-surface-elevated` (3 files) — likely just meant to be the real
  `bg-elevated` token.
- `bg-surface-muted` (25 files) — the highest-volume one; looks like a
  genuinely-wanted extra elevation step between `base` and `surface`
  that was never added to the palette, rather than a typo for an
  existing token. Needs a real value chosen and documented with a
  contrast ratio (matching this file's own rigorous convention), not a
  blind alias.
- `border-border-hover` / `border-border-strong` (2 files) — hover-state
  border variants, silently inert.
- A handful of standalone `text-muted` icon-colour usages.

Deliberately not swept in this same session: ~40 files, several
different intended fixes (some aliases, some genuinely new tokens
needing real contrast-checked values), and the request that started this
was specifically about illegible text. Recommend a dedicated pass.

**Portfolio Doctor N+1 query pattern (`PROJECT_AUDIT.md` #12).**
`Company` and `ValuationHistory` are looked up per-holding in a loop
instead of batched via `.in_()` — a 40-holding portfolio triggers
80-160+ sequential DB round trips per `GET /portfolio/doctor` call. Real
latency risk under load, not a correctness bug (already verified correct
via new tests + a live manual walkthrough this session). Left for a
follow-up session so the batching fix could be reviewed on its own,
rather than bundled into the weighted-ROE fix that touched the same
function.

**Missing indexes on `watchlist_items.user_id`, `alerts.user_id`,
`screens.user_id` (`PROJECT_AUDIT.md` #18); no index backing the
auth-brute-force check's full scan of `ops.audit_log`
(`PROJECT_AUDIT.md` #19).** Both are real migrations, not code edits —
deliberately not rushed through without the ability to test
`alembic upgrade head` against a realistic data volume in this session's
environment (a fresh dev DB with a few hundred companies won't reveal
whether the migration is safe/fast against a much larger `audit_log` or
`watchlist_items` table). Flagged for a session where that can be
verified properly, per this project's own `.claude/skills/
database-migrations` guidance on migration safety.

**Systemic Zod-validation gap on the client fetch surface
(`PROJECT_AUDIT.md` #20).** `lib/session.ts`'s `request()` only validates
~1 of ~76 exported functions against its Zod schema — the other ~75
already exist in `lib/schemas.ts` but are never wired up, so a backend
field-shape change fails silently on the client instead of loudly. This
is a real, codebase-wide pattern gap, but wiring 75 existing schemas into
75 call sites is a dedicated task in its own right (risk of subtly
breaking a working page if a schema itself has drifted from the real
response and was never caught because nothing enforced it) — not a
drive-by fix to bundle into an already-large audit session.

## Explicitly out of scope for this audit

**FastAPI `/docs`/`/redoc`/`/openapi.json` exposed in every environment,
and `/health`'s environment/DB-status disclosure (`PROJECT_AUDIT.md` #2,
#3, #16, #17).** Both are minor hardening items (every route is
independently auth-gated regardless), and `/health`'s intended mitigation
is proxy-layer routing (Caddy config), which lives outside this
repository and wasn't available to verify or change in this session.

**Live Razorpay checkout flow.** The webhook-processing code path was
fixed and covered with new endpoint tests (`PROJECT_AUDIT.md` #10), but
actually triggering a live checkout through the UI would create a real
(or real-sandbox) payment record — outside what an automated audit should
do without explicit authorization for that specific action.

**A genuinely exhaustive security penetration test.** The security
review this session was a thorough code-level audit (auth, per-user
isolation, eval/exec, IndianAPI allowlisting, XSS, CSRF, secrets, rate
limiting — all independently verified), not a live penetration test
against a running deployment with real traffic, dependency-vulnerability
scanning against a live CVE database, or a review of infrastructure/proxy
configuration that lives outside this repository.
