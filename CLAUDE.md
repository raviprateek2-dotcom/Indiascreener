# IndiScreener

## What This Is
A stock screening web app for Nifty 250 Indian listed companies —
fundamental + technical screening. This is a real startup, aimed at real
users, not a demo. It is SEBI-adjacent: an informational tool, never
investment advice.

## Stack & Versions (fixed — don't re-decide these)
- Frontend: Next.js (TypeScript) + Tailwind + Recharts, Node 20 LTS, npm
- Backend: FastAPI, Python 3.11+, pip + `requirements.txt` (not poetry)
- Data: PostgreSQL (schema-namespaced: `core`, `market_data`,
  `fundamentals`, `content`, `users`, `ops`, etc.), Redis
- Data source: **IndianAPI**, with one narrow, deliberate exception —
  **NSE Bhavcopy is additionally permitted, but only to source OHLC
  (open/high/low) price data**, since IndianAPI has no OHLC endpoint of
  any kind (confirmed via real captured responses, not assumed — see
  docs/PROMPT3_DATA_DICTIONARY.md). Close/volume and everything else
  stay IndianAPI-only; Bhavcopy must never overwrite IndianAPI's close
  or volume. Decided 2026-08-03, specifically to unblock candlestick
  pattern detection (BUILD_PLAN.md Prompt 4) after confirming no other
  option existed within the original IndianAPI-only rule. Still no
  Angel One, no yfinance, no other source of any kind.
- Deploy: Docker Compose (`docker-compose.yml` prod, `docker-compose.dev.yml` dev)

## Commands
- Dev (hot reload): `docker compose -f docker-compose.yml -f docker-compose.dev.yml up`
- Backend tests: `docker compose exec backend pytest --cov`
- Frontend tests: `docker compose exec frontend npm test`
- Migrations: bypass PgBouncer (Prompt 14A) with a direct-to-postgres
  `DATABASE_URL` override — see README.md's Getting Started step 3 for the
  exact command. Do not run migrations through the pooled connection.
- Lint: `docker compose exec backend ruff check .` and `npm run lint`

## Non-Negotiable Rules (never dilute these, regardless of task pressure)
1. **Never call** `/stock_forecasts` or `/stock_target_price` on IndianAPI.
2. **Field-strip, allowlist not denylist**: `/stock` → drop `analystView`,
   `recosBar`, `riskMeter`, `futureExpiryDates`, `futureOverviewData`.
   `/industry_search` → drop `activeStockTrends`. `/trending` → drop
   `overall_rating`, `short_term_trends`, `long_term_trends`.
   `/NSE_most_active`, `/BSE_most_active`, `/price_shockers` → drop the
   same category under their camelCase spellings: `overallRating`,
   `shortTermTrends`, `longTermTrends` (these three weren't in the
   original list; confirmed 2026-08-03 after real inspection found they
   carry identical content — see docs/PROMPT3_DATA_DICTIONARY.md).
   Parse only named allowed fields into the internal model — anything new
   IndianAPI adds later must be excluded by default.
   **Stripping happens before storage, never at read time**: filtering on
   the way out is a denylist, which is the thing this rule exists to
   prevent. A response that reaches the database unstripped has already
   broken the rule, even if nothing displays it. Cached endpoints route
   through `parsers.SNAPSHOT_PARSERS`; see `tests/test_snapshot_stripping.py`.
3. **No `eval`/`exec`** on any user-influenced input, ever — the screener
   query evaluator is a whitelisted structured interpreter only.
4. Every screening/signal-showing page displays the informational-only
   disclaimer.
5. IndianAPI is called **only** from background jobs — never from a live
   user request path.
6. Auth tokens: httpOnly secure cookies only, never `localStorage`.
7. Per-user data isolation on watchlist/alerts/screens/portfolio, enforced
   at the query level, not just hidden in the UI.

## Working Style
- Plan first, pause for my review, then implement. Don't jump straight to
  code on anything nontrivial.
- **A claim of "done" requires evidence** — real command output, a
  file:line reference, an actual before/after value. Not a self-report.
  See the `verify-before-done` skill.
- If a task conflicts with what's already in the codebase, stop and ask —
  don't silently overwrite or guess.
- At the end of each session, append a short summary to
  `PROJECT_STATUS.md` (create if missing): what was built, what was
  verified, open questions.

## Full Build Plan
See `docs/BUILD_PLAN.md` for the sprint-scoped prompt series. Read the
relevant prompt before starting new feature work — not duplicated here to
keep this file short.

<!-- Human note: current sprint scope = Prompts 1-4, a trimmed Prompt 5
(snapshot/financials/basic chart only, no valuation history/shareholding
trend/DuPont yet), and Prompt 9 (deployment). Everything else is
explicitly deferred post-sprint — don't let scope creep back in without
an explicit decision to expand it. -->
