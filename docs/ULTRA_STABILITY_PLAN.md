# Data Ultra-Stability — Single Implementation Plan

**Goal.** Make the data layer *provably correct, complete, and current* for
every one of the 998 companies, and keep it that way. This is one sequenced
implementation plan, ordered so each step unblocks the next. Every number
below was measured against the live database on 2026-08-28.

---

## The problems (verified, with real numbers)

### P0 — Fabricated pre-listing price history (worse than missing: *wrong*)
- **All 998 companies' price history starts on exactly `2017-01-20`** — a
  uniform ~10-year backfill window applied regardless of when the stock
  actually listed.
- Of the **551** companies that have a real `listing_date`, **250 of them
  hold 560,958 price rows dated *before* they listed.** Example: **DOMS**
  (IPO Dec 2023) has ~1,790 rows back to 2017 with distinct, realistic-
  looking closes — prices for a period it did not trade on the exchange.
- The other **447** companies have **no `listing_date` at all**, so this
  check can't even fire for them yet — and it's exactly the recent IPOs
  (DOMS, TBO Tek, Blackbuck, ACME Solar, Yatharth, CarTrade, Rainbow…) that
  are missing it. Their fabricated history is currently *invisible*.
- **Impact:** every price-derived value is silently wrong for these names —
  52-week high/low, price CAGR, SMA-50/200 and all technicals, valuation-band
  history, and the charts. Users see confident, real-looking numbers built on
  data that can't exist.

### P0 — Freshness measurement is hardcoded and already wrong
- `app/services/universe_health.py` sets `TARGET_DATE = "2026-08-27"` (a
  literal) and marks a company "synced" only if its price/technicals date
  `== that string`. It's frozen: today (2026-08-28) it already reports
  wrong, and it silently breaks on every date rollover. The tool meant to
  *tell us what's stale* is itself unreliable.

### P1 — Missing fundamentals for real companies
- **24 companies have no annual *and* no quarterly financials** (blank on the
  fundamental screener, forensic scores, DuPont): `ACL, ACMESOLAR,
  AGARWALEYE, AGL, ALGOQUANT, ARIS, ASIANHOTNR, ASTRAZEN, BALAJEE, BBTC,
  BLACKBUCK, CARTRADE, CCAVENUE, CHAMBLFERT, DOMS, EQUITASBNK, GMMPFAUDLR,
  HCG, IONEXCHANG, RAINBOW, TBOTEK, TECHNOE, TI, YATHARTH`.
  - Several are **established** companies that clearly *should* have data
    (CHAMBLFERT, BBTC, ASTRAZEN, GMMPFAUDLR, AGL, TI) → real ingestion gap.
    The rest are recent IPOs → *expected* to be thin, must be marked so.
- Also: quarterly 972/998 (−26), shareholding 989/998 (−9), corporate
  actions 951/998 (−47). Dividends/news/announcements are far lower but
  mostly legitimately empty (non-payers, no coverage) — not defects.

### P1 — Gaps aren't durable, queryable, or alertable
- The daily `verify_all_platform_data_daily` job logs 18 aggregate row-counts
  and rebuilds the snapshot; it writes **no per-company flags**.
- `ops.data_quality_flags` only ever capture *value* anomalies (3 call sites),
  never *coverage* or *staleness*. A vertical can silently stop updating and
  nothing pages (as the Tier-2 analyst job did for months).

---

## The implementation (sequenced)

### Step 1 — Backfill `listing_date` for all 998 *(prerequisite for P0)*
The pre-listing invariant is only enforceable where we know when a stock
listed. Right now 447/998 are NULL.

- Ingest `listing_date` for every symbol from IndianAPI's company overview
  (`parsers.py:783` already reads `listing_date` — wire it so a targeted
  refresh populates the 447 NULLs, allowlist-parsed as always).
- Where IndianAPI genuinely has no listing date, fall back to the earliest
  *real* trading date once Step 2 has cleaned the series, and record the
  source of that date.
- **Verify:** `SELECT count(listing_date) FROM core.companies` = 998 (or a
  documented, source-confirmed remainder).

### Step 2 — Purge fabricated pre-listing price data + recompute derivatives *(P0)*
- **Delete** `price_history` rows where `date < listing_date` (the confirmed
  560,958+, and more once Step 1 fills the NULLs). Do it in a migration or a
  guarded maintenance script, per-symbol, logging counts.
- **Recompute everything derived** for each affected symbol: technical
  indicators, valuation history, 52-week high/low, and any cached
  CAGR/screener-snapshot values — from the cleaned series only.
- **Root-cause the backfill**: find where the uniform `2017-01-20` start
  comes from (the historical price ingest / Bhavcopy backfill window) and fix
  it so a symbol is never seeded before its listing date again.
- **Verify:** `0` rows where `date < listing_date`; spot-check DOMS/TBO Tek
  now start at their real IPO date; their 52W-high/low and SMA-200 change and
  are re-derived from real data only.

### Step 3 — Make freshness computed, not hardcoded *(P0)*
- Replace `TARGET_DATE` with a **computed expected date per vertical**:
  last completed NSE trading day for price/technicals (weekday, minus
  holidays if a calendar exists; else last business day); quarterly = latest
  expected filing quarter; annual = latest expected FY; corporate actions =
  event-driven (absence ≠ staleness).
- Put every vertical's freshness rule + `stale_after` tolerance in **one
  config**.
- **Verify:** freeze "now" to a weekend/holiday in a test and assert the
  expected trading day and per-vertical `is_stale` are correct across a date
  rollover.

### Step 4 — Per-company completeness + integrity matrix *(P1 — the "check every company" deliverable)*
- Define a **completeness contract per vertical** (min rows / recency /
  cross-table alignment), distinguishing four states per company×vertical:
  `ok · stale · missing · source_unavailable` (so a thin recent IPO reads
  `source_unavailable`, not `missing`).
- Rewrite `compute_universe_health` to emit that full matrix (not just
  price/tech date) and **persist gaps** into `ops.data_quality_flags` with
  new `flag_type`s (`coverage_gap`, `staleness`, `pre_listing_price`) —
  reusing the existing flag plumbing and admin review queue.
- Add the standing **integrity invariants** here and in the ingest path
  (extending `indianapi/validation.py`): no `date < listing_date`; no
  duplicate `(symbol,date)`/`(symbol,fiscal_year)`; no future dates;
  price_history latest date == technical_indicators latest date per symbol;
  snapshot value == fresh-from-source for a rotating sample (generalizing the
  forensic-unification parity check).
- Surface the matrix in `AdminUniverseHealthPanel` with drill-down and a
  per-company CSV so the whole 998 can be audited in one pass.
- **Verify:** one endpoint/command produces the per-company gap report; the
  24 missing-fundamentals and the pre-listing offenders appear as explicit,
  typed flags.

### Step 5 — Close the real gaps (backfill) *(P1)*
- Triage the 24 missing-fundamentals: probe IndianAPI once per symbol →
  established co's (CHAMBLFERT, BBTC, ASTRAZEN, GMMPFAUDLR, AGL, TI) get a
  targeted annual/quarterly backfill; genuine recent IPOs get marked
  `source_unavailable` so they stop counting as defects forever.
- Same targeted, idempotent, resumable backfill for the missing quarterly
  (26), shareholding (9), and any real corporate-action gaps the matrix
  confirms.
- **Verify:** every one of the 998 is either fully covered or has a
  documented, source-confirmed reason — no silent gaps.

### Step 6 — Alerting & self-healing *(P1)*
- Evaluate the Step 3 freshness SLA + Step 4 coverage % in the daily verify;
  a breach, a *drop* in coverage run-over-run, a failed/missed cron
  (`job_runs`), or a job that **writes 0 rows while spending API budget** →
  a durable flag + Sentry/alert (the Tier-2-analyst class of silent failure).
- Per-symbol failure ledger + bounded retry/backoff + dead-letter surfaced in
  admin, so a failing symbol is recorded and retried, never silently dropped.

### Step 7 — Regression net *(woven through, not last)*
- Ingestion **contract tests** against the captured IndianAPI fixtures for
  each vertical (parser + persistence), so a source-shape change fails CI —
  the class of bug behind the Tier-2 `KeyError` and the `screenerRunResult`
  `indices` drift.
- A **golden per-company** test: pin a few real symbols' full coverage + key
  metrics + `date >= listing_date`; fail on regression.
- Migration safety: keep the reversible/CONCURRENTLY discipline; assert
  `alembic upgrade head` from clean equals model metadata.

---

## Guardrails (non-negotiable throughout)
- **No fabricated data to fill a gap** — a missing/insufficient vertical is
  *flagged*, never back-filled with a plausible guess. (Deleting the
  pre-listing rows in Step 2 is the same principle applied in reverse:
  remove data that can't be real rather than dress it up.)
- **CLAUDE.md rules stay inviolate**: IndianAPI only from background jobs and
  allowlist-parsed before storage; Bhavcopy only for OHLC; no eval/exec; all
  analyst/forecast data keeps its disclaimers. Every backfill path goes
  through the existing allowlist parsers.

## Suggested order of execution
1 → 2 → 3 first (they make the platform *correct* and the freshness signal
*trustworthy*), then 4 (the durable per-company matrix), then 5 (close gaps),
then 6 (keep it stable), with 7 written alongside each step.
