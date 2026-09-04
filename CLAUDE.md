# TheScreener / IndiScreener

## What This Is
The Investment Intelligence OS for Indian equity investors (998+ NIFTY1000 listed companies, expanding to all listed equities) — combining fundamental, valuation, forensic, and macroeconomic intelligence. This is an active, live production product (https://www.thescreener.in). It is SEBI-adjacent: an informational and analytical diagnosis tool, never direct investment advice (analyst views, forecasts, and target prices are presented with appropriate statutory disclaimers).

## Strategic Mission: From Financial Screener → Investment Intelligence OS
The platform does NOT attempt to win by becoming "Screener.in with more filters."
The strategic workflow guides the investor through a rigorous decision lifecycle:
`DISCOVER` ↓ `SCREEN` ↓ `ANALYSE` ↓ `INVESTIGATE` ↓ `VERIFY` ↓ `VALUE` ↓ `MONITOR` ↓ `REVIEW THESIS`

Core Promise: Understand what changed in a company, why it matters, whether the financial evidence supports the investment thesis, and what you should investigate next.

## Core Product Operating Principles
1. **Existing functionality is valuable.** Extend and integrate before rebuilding.
2. **No parity trap.** Do not build features merely because competitors have them.
3. **Financial accuracy > visual polish.** Treat incorrect financial numbers as a P0 defect.
4. **Deterministic calculations > AI guesses.** Public methodologies (Altman, Piotroski, Beneish, DuPont, DCF) are reproducible algorithms, not proprietary buzzwords.
5. **Every material insight must be explainable.** Every conclusion must trace back: `Conclusion → Metric → Formula → Raw Value → Period → Source`.
6. **Source provenance matters.** Always record and cite data sources, retrieval timestamps, and observation periods.
7. **Production stability is mandatory.** Because thescreener.in is live, never break existing routes, contracts, or user workflows.
8. **Small vertical slices are preferred.** Audit → Design → Implement → Test → Build → Run → Verify.
9. **Test before declaring complete.** Unit test + Integration test + Build + Browser test + Regression test. A claim of "done" requires verifiable evidence.
10. **Never silently fabricate missing data.** Explicitly handle nulls, missing periods, zero denominators, and restatements. Never convert missing data to zero or treat unavailable data as a negative signal.

## Stack & Versions (fixed — don't re-decide these)
- Frontend: Next.js 16+ (TypeScript) + Tailwind + Recharts, Node 20 LTS, npm
- Backend: FastAPI, Python 3.11+, pip + `requirements.txt` (not poetry)
- Data: PostgreSQL (schema-namespaced: `core`, `market_data`, `fundamentals`, `content`, `users`, `ops`, etc.), Redis
- Data source: **IndianAPI**, with one narrow, deliberate exception — **NSE Bhavcopy is additionally permitted, but only to source OHLC (open/high/low) price data**, since IndianAPI has no OHLC endpoint of any kind (confirmed via real captured responses, not assumed — see docs/PROMPT3_DATA_DICTIONARY.md). Close/volume and everything else stay IndianAPI-only; Bhavcopy must never overwrite IndianAPI's close or volume.
- Deploy: Docker Compose (`docker-compose.yml` prod, `docker-compose.dev.yml` dev) & Railway deployment targets

## Commands
- Dev (hot reload): `docker compose -f docker-compose.yml -f docker-compose.dev.yml up`
- Backend tests: `docker compose exec backend pytest --cov` or `pytest` in local venv
- Frontend tests: `npm test` or `npx vitest run` in `frontend/`
- Migrations: bypass PgBouncer with a direct-to-postgres `DATABASE_URL` override — see README.md Getting Started step 3 for exact command. Do not run migrations through the pooled connection.
- Lint: `ruff check .` (backend) and `npm run lint` (frontend)
- Type check: `npx tsc --noEmit` (frontend) and `mypy` (backend)

## Non-Negotiable Financial & System Rules
1. **`/stock_forecasts` and `/stock_target_price` are allowed** on IndianAPI — always displayed with prominent disclaimers stating these are third-party analyst estimates, not recommendations.
2. **Field-strip, allowlist not denylist**: `/stock` → allow `analystView`, `recosBar`, `riskMeter`, `futureExpiryDates`, `futureOverviewData`. `/industry_search` → allow `activeStockTrends`. `/trending` → allow `overall_rating`, `short_term_trends`, `long_term_trends`. `/NSE_most_active`, `/BSE_most_active`, `/price_shockers` → allow camelCase equivalents.
   Parse only named allowed fields into the internal model.
   **Validation happens before storage, never at read time**: a response that reaches the database unparsed breaks the rule. Cached endpoints route through `parsers.SNAPSHOT_PARSERS`.
3. **No `eval`/`exec`** on any user-influenced input, ever — the screener query evaluator is a whitelisted structured interpreter only.
4. Every screening/signal-showing page displays the informational-only disclaimer. Pages showing analyst views, forecasts, or target prices must carry an additional "third-party analyst estimates — not investment advice" disclaimer.
5. IndianAPI is called **only** from background jobs — never from a live user request path.
6. Auth tokens: httpOnly secure cookies only, never `localStorage`.
7. Per-user data isolation on watchlist/alerts/screens/portfolio, enforced at the query level, not just hidden in the UI.
8. **AI Architecture Rule**: AI is NOT the calculation engine. The correct pipeline is:
   `DATABASE` → `VALIDATION` → `DETERMINISTIC CALCULATION` → `STRUCTURED RESULT` → `LLM EXPLANATION`.
   AI must never invent numbers, ratios, dates, sources, or management statements. If evidence does not exist: state "Insufficient data."

## Working Style & Verification
- Plan first, pause for review, then implement. Don't jump straight to code on anything nontrivial.
- **A claim of "done" requires evidence** — real command output, a file:line reference, an actual before/after value. Not a self-report.
- If a task conflicts with what's already in the codebase, stop and inspect — don't silently overwrite or guess.
- At the end of each session, append a short summary to `PROJECT_STATUS.md`: what was built, what was verified, open questions.
