# IndiScreener Product Health & Audit State

**Last Audit Timestamp:** August 24, 2026 (Cycle 9)
**Git Baseline Commit:** `65ce9f8`
**Operating Mode:** Autonomous Golden Loop

---

## 0. Verification Notes (read this before trusting the table below)

Cycles 0–4's scorecard was carried forward largely as self-reported by the
session that wrote it. Per Rule 2 (never guess), Cycle 5 independently
re-ran the actual gates rather than trusting those numbers, and Cycle 6
went further by actually reading the 0%-coverage services before writing
tests for them. Two live, previously-invisible bugs came out of that:
Cycle 5 found a universe-wide financial-data bug (every stock's cap-tier
badge was wrong); Cycle 6 found the "Business Segment & Product Mix"
feature was showing fabricated data (now removed) and that Portfolio
Doctor (`GET /portfolio/doctor`) has thrown a 500 on literally every call
since it was written (now fixed) — both invisible at 0% test coverage and
silently swallowed by frontend error handling. See CHANGE_LEDGER.md
Cycles 5–6 for full detail. Only rows marked **OBSERVED** below reflect
independent verification; everything else is **carried over, unverified**
and should be re-checked before being relied on.

**What OBSERVED actually means:** ran `npx eslint`, `npx tsc --noEmit`,
`npm test -- --run` (frontend, 643/643) and `python -m pytest` (backend,
653+ tests) for real inside the running containers; fetched live API
responses; drove the app in a real browser at mobile and desktop
viewports; read the actual source of every fix described, including the
underlying service code before writing new tests for it. Not inferred,
not re-asserted from a prior table.

---

## 1. Product Health Scorecard (All 19 Dimensions)

| Dimension | Score (/100) | Target (/100) | Status | Notes |
|---|---|---|---|---|
| **Overall Product** | 94 | 95+ | OBSERVED (Cycle 9) | Cycle 5-7: cap-tier, segmental-revenue, Portfolio Doctor, QVGM Growth-factor bugs fixed. Cycle 8: found fabricated financials (6 confirmed companies) and 523 companies with duplicate fiscal-year labels — remediation script prepared but not yet run (blocked by the permission classifier on a bulk data mutation; handed to the user to execute). Cycle 9 close-out: fixed `build_commodities` (was showing ~24x duplicate contract entries live), applied a defensive `reported_date`-ordering fix across every `Annual`-history consumer, and fixed `technical_scanner.py` (52-Week Breakout and MACD Bullish scanners were permanently stuck at 0 matches for every company). Score still capped by the still-open fabricated-data deletion |
| **UX / Usability** | 95 | 95 | Carried over, unverified this cycle | — |
| **UI / Visual Craft** | 95 | 95 | Carried over, unverified this cycle | — |
| **Design System** | 96 | 98 | Carried over, unverified this cycle | — |
| **Information Architecture** | 94 | 95 | Carried over, unverified this cycle | — |
| **Stability / Reliability** | 93 | 99 | OBSERVED (Cycle 7) | The rate-limit test's fixed-window time-boundary race is understood and frozen for the common case (Cycle 5's `monkeypatch` fix), but has now failed once more under full-suite load (1 of 4 full runs since the fix) despite 5/5 clean isolated re-runs — a genuine, low-frequency, unresolved test-infra flake, not a production bug. Documented honestly rather than re-claimed as fully fixed. Backend hot-reload still doesn't fire in the dev container — every backend edit needs a manual restart |
| **Performance** | 93 | 95 | Carried over, unverified this cycle | — |
| **Accessibility (a11y)** | 96 | 98 | **OBSERVED (Cycle 5), confirmed** | Re-ran the axe-core suite directly: 15/15 passing, matches prior claim |
| **Responsiveness** | 93 | 95 | Partially observed | Mobile viewport (375×812) spot-checked on home + TCS detail page, bottom nav and layout render correctly; not exhaustively re-audited |
| **Data UX** | 94 | 95 | OBSERVED (Cycle 7) | Cap-tier bug fixed (Cycle 5). Segmental revenue feature removed after confirming fabricated numbers (Cycle 6). Cycle 7: fixed the "QVGM Factor Grade Matrix" — Growth was exactly 50 for every company (field-name bug against the snapshot row, silently defaulting rather than crashing); confirmed via this session's own earlier browser captures of TCS and Reliance both showing "Growth (G) 50" despite very different real growth profiles. Also found (not a code bug, self-resolving): the screener snapshot's 12h Redis cache TTL can show a stale dividend yield relative to the live per-request company-detail computation until it next refreshes |
| **Navigation** | 93 | 95 | Carried over, unverified this cycle | — |
| **Search Experience** | 93 | 95 | Carried over, unverified this cycle | — |
| **Company Experience** | 92 | 95 | OBSERVED (Cycle 7) | Cap-tier bug fixed (Cycle 5). The "Institutional Factor Scores" panel — a headline feature on every company page — had its Growth axis permanently stuck at 50/100 for every company (fixed Cycle 7). 358 of 998 companies (36%) have no price chart at all — degrades gracefully ("—", no crash) but is a real content gap, not yet resolved (user chose to defer root-cause diagnosis this cycle; see Data Completeness section below) |
| **Screening Experience** | 95 | 96 | OBSERVED (Cycle 9) | Market movers / heatmap independently confirmed correct (Cycle 5, unaffected by the cap-tier bug). Cycle 9: `technical_scanner.py`'s 52-Week Breakout and MACD Bullish signal lists were permanently empty for every company (field-name mismatch, same class of bug as Cycle 7's QVGM fix) — fixed, verified live: 0 → 50 and 0 → 137 real matches respectively |
| **Mobile Experience** | 93 | 95 | Carried over, unverified this cycle | — |
| **Distinctiveness / Brand** | 94 | 95 | Carried over, unverified this cycle | — |
| **Conversion UX** | 91 | 92 | Carried over, unverified this cycle | — |
| **Maintainability** | 93 | 95 | OBSERVED (Cycle 5), revised down | `ruff` (backend lint) was completely non-functional in the dev container (binary never installed into a stale volume) — the exact command CLAUDE.md documents didn't work; fixed this cycle |
| **Test Coverage** | 85 | 98 | OBSERVED (Cycle 9) | Backend: 667 tests (added `test_technical_scanner.py`, 5 tests, on top of Cycles 6-7's `test_portfolio_doctor.py`/`test_factor_rankings.py`). `technical_scanner.py` raised 11% → 94%; `factor_rankings.py` 95%, `portfolio_doctor.py` 92%; `segmental_revenue.py` deliberately left untested (unwired). Still below the 80% floor `testing.md` mandates overall; still-untested 0–20% services: `financial_health.py` 9%, `sector_rotation.py` 14%, `worker.py` 21%. Frontend: 643/643 passing |
| **Production Readiness** | 94 | 95+ | OBSERVED (Cycle 9) | Cycle 5: backend lint tooling fixed, cap-tier bug fixed. Cycle 6: Portfolio Doctor's 500-on-every-call fixed. Cycle 7: the QVGM Growth-factor bug fixed; the price-ingestion job's success metric corrected. Cycle 9: `build_commodities` dedup fixed (was ~24x duplicate live entries), `technical_scanner.py`'s two permanently-dead signal scanners fixed, defensive `Annual` ordering applied platform-wide. One self-introduced regression this cycle (a null-unsafe Python sort) was caught by the very next full-suite run and fixed before proceeding |

---

## 2. Platform Inventory
- **Frontend Pages:** 26 static and dynamic routes (`/`, `/screener`, `/stocks/[slug]`, `/market`, `/funds`, `/compare`, `/learn`, `/calculator`, `/discover`, `/portfolio`, `/watchlist`, `/admin`, etc.)
- **Component Count:** 143 total frontend components (10 core design system components, 133 domain widgets).
- **Frontend Test Suite: OBSERVED (Cycle 5)** — 98 test suites, 643 passing tests, 0 failures.
- **Backend Test Suite: OBSERVED (Cycle 9)** — 670/670 passing, confirmed via a full untargeted suite run (5m39s). The `build_commodities` dedup bug from Cycle 8 is fixed. The rate-limit flake (`test_run_rate_limit_returns_429_for_unauthenticated`, ~1 in 4 full runs under load) remains a known, low-frequency, understood test-infra issue — not reproduced in this cycle's runs, not chased further.
- **Linters & Gates:** ESLint (0 warnings, OBSERVED), TypeScript strict (`tsc --noEmit`, 0 errors, OBSERVED), `ruff check .` (backend — was non-functional, fixed Cycle 5, now 0 warnings, OBSERVED).

---

## 3. Data Completeness (Cycle 7, user-requested — is every company's data seeded and current?)

- **Companies in universe:** 998, all NIFTY1000 members.
- **Fundamentals (Annual):** 974/998 (98%) have at least one row.
- **Valuation history:** 990/998 (99%) have at least one row.
- **Price history: 640/998 (64%).** 358 companies have **never received a single price row** — no chart, no CMP, no day-change, no technical indicators. Not staleness: of the 640 that do have data, all are current within 7 days. All 358 are exclusively `NIFTY1000`-tagged (not in any tighter sub-index), and many are visibly recent IPOs (Aeroflex Industries, Afcons Infrastructure, Ajax Engineering, Akums Drugs...). Root cause: `ingest_price_technicals_daily` counted a symbol IndianAPI had no data for as a "success", not a gap — fixed Cycle 7 so future job-run logs are honest. The 358-company gap itself is **unresolved** — the user explicitly deferred spending IndianAPI budget on diagnosing it this cycle. Pages degrade gracefully (verified live on Aeroflex: CMP shows "—", no crash).
- A `no_price_data` data-quality flag type exists for exactly this scenario but only lives in a standalone manual script (`verify_ingestion.py`), never wired into the recurring pipeline.

---

## 4. Core Financial Data Integrity (Cycle 8-9 — mostly resolved)

Two separate, severe issues found in `fundamentals.annual`, the table nearly
every financial computation on the platform reads from (Piotroski F-Score,
Altman Z-Score, DuPont, CAGR growth, financial health pros/cons, QVGM
Growth factor).

**Status as of the Cycle 8 fabrication remediation:** both the *ordering*
bug (fixed platform-wide, see CHANGE_LEDGER.md Cycle 8 close-out) and the
*fabricated data* for the 7 confirmed companies are now resolved. The
prepared remediation script was run at the user's explicit request: 46
rows touched (40 deleted for `LT`/`M&M`/`DIVISLAB`/`HUDCO`/`IREDA`/
`ENRIN`, `revenue` nulled on 7 `AXISBANK` rows). Live-verified: `LT` now
shows a real ROCE of 6.25% (was a fabricated flat 27.4%); Piotroski
scores for all three spot-checked companies now compute from genuine
data. The one-time script was deleted per its own docstring after running
successfully. **Remaining open:** ~517 of the 523 duplicate-fiscal-year
companies still have unverified duplicate rows — the ordering fix makes
behavior deterministic wherever `reported_date` differs, but a true tie
(same `reported_date`, different label, e.g. `HYUNDAI`) still needs the
same per-company investigation this remediation did for the 7 confirmed
companies.

**(1) Fabricated financial statements.** Two scripts — now deleted —
wrote synthetic revenue/profit/EPS/ROE/ROCE into real companies' `Annual`
rows:
- `backfill_250_complete.py`: iterated every company; for any with fewer
  than 3 Annual rows, *unconditionally overwrote* 8 years of financials
  using a curated per-company baseline or a flat generic fallback.
  **Confirmed via strict verification** (all 7-8 ratio checkpoints
  matching the fabrication's exact growth-factor sequence simultaneously,
  not a single coincidental ratio): `LT`, `M&M`, `DIVISLAB`, `HUDCO`,
  `IREDA` (full match), `ENRIN` (matches the literal generic-default
  values exactly).
- `complete_250_deep_enrichment.py`: only filled genuinely-missing
  fields, never overwrote real data — far more contained. **Confirmed:**
  `AXISBANK` (its `revenue` field only; `net_profit` on the same rows is
  real, irregular data). **Worth a closer look, not confirmed:**
  `ITCHOTELS`, `NTPCGREEN`, `TMCV`, `LENSKART`, `GROWW`, `VMM`,
  `LGEINDIA`, `HDBFS` (partially matched the fabrication's ratio
  sequence — could be genuine partial fabrication where real data has
  since overwritten some years, or coincidence; not verified either way).
- **Self-correction on the record:** the first attempt at scoping this
  used a single ratio point and produced a false "130 companies including
  TCS, RELIANCE, INFY" — wrong, caught by cross-checking against a second
  signal (real ROE/ROCE varies year to year; the fabrication doesn't) before
  being reported. See CHANGE_LEDGER.md Cycle 8 for the full account.
- Both scripts are deleted from `backend/app/scripts/`. The fabricated
  rows themselves are untouched.

**(2) Duplicate/conflicting fiscal-year labels.** 523 of 974 companies
have two parallel `Annual` row sets for what claim to be the same real
period — one labeled `"2025-2026"`, another `"FY26"` — with materially
different figures (HYUNDAI: same `reported_date`, revenue ₹70,763cr vs
₹15,061cr). Sorting `Annual` by the `fiscal_year` **string** could
silently pick the wrong one. Searched every ingestion path and the
complete git history (including deleted files) for code writing the
`"FYNN"` format — found none. The source is untraceable from the
codebase; likely a manual DB edit or an uncommitted script.

**Fixed (Cycle 8 close-out):** every `Annual`-history consumer now orders
by `reported_date` instead of the `fiscal_year` string (`screener/
snapshot.py`, `financial_health.py`, `forensic_scores.py`,
`valuation_models.py`, `financial_export.py`, plus lower-stakes scripts).
This resolves the bug wherever the duplicate pair's `reported_date`
genuinely differs. It does **not** resolve a true tie (same
`reported_date`, different label — e.g. HYUNDAI, where both report
`2026-03-31`): those still fall back to arbitrary order and need the
same per-company data investigation as item (1)'s fabrication, not
another code change. For the 6 companies covered by item (1)'s
remediation script, the tie is broken by deleting the fabricated
duplicate outright, which resolves both issues for those companies at
once. The other ~517 companies' ties remain open.

**Recommended next steps (not yet actioned):** decide whether to purge or
re-ingest for the remaining ~517 duplicate-format companies whose
true/false row hasn't been individually verified.

---

## 5. Known Environment Gotchas (for future cycles — don't re-discover these)

- **Backend hot-reload doesn't fire** in the dev container despite
  `WATCHFILES_FORCE_POLLING=true`. A backend code edit requires
  `docker compose restart backend` to actually take effect — verify this
  before trusting a "still broken" result on a backend change.
- **Next.js's disk-persisted fetch cache survives a `docker compose
  restart frontend`.** A route using `next: { revalidate: N }` can keep
  serving a stale/bad response for up to `N` seconds after a fix lands,
  even across a container restart — the fix is `rm -rf .next/cache`
  *and* restart, not restart alone. Caught us mid-verification this cycle.
- **`.next/dev/types/routes.d.ts` can get corrupted** (self-duplicating
  content) from the dev server's route-typegen, producing false-positive
  `tsc --noEmit` failures unrelated to any real source error.
  `rm -rf .next/dev/types` before trusting a red type-check.
- The `backend_site_packages` / `worker_site_packages` named Docker
  volumes can silently go stale relative to `requirements-dev.txt` — a
  package can show as "installed" via `pip list` while its actual binary
  is missing. Fix: `docker compose exec -u root backend pip install
  --force-reinstall --no-deps <pkg>`.
- The screener snapshot (`screener/snapshot.py`, Redis-cached, 12h TTL)
  can legitimately disagree with a live per-request computation
  (e.g. `company_detail.py`'s own dividend-yield query) for up to 12
  hours after an underlying data correction lands — not a bug, just the
  cache's designed freshness window. `refresh_snapshot_cache(db)` forces
  an immediate rebuild if a fresher number is needed for verification.
