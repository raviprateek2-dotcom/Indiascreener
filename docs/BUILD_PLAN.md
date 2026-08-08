# IndiScreener — Final Build Series (From Scratch, IndianAPI-Only, Nifty 100)

## How to Use This Document

Thirteen prompts, meant to run in order, one per fresh session (Antigravity
or Cursor — both work; nothing here is tool-specific). Each prompt states
what it depends on. Don't start the next prompt until the current one is
**independently verified**, not just self-reported as done — this
project's history has repeatedly shown self-reports need checking.

Final scope, confirmed: Nifty 100 to start, expand later. IndianAPI is the
**only** external data source — no Bhavcopy, no Angel One, no yfinance.

**"Fresh session" means fresh chat context, not a fresh empty project.**
Every prompt from Prompt 2 onward assumes the actual codebase from prior
prompts already exists in the same project folder. A new chat session has
no memory of this conversation — only what's pasted into it and what it
can read from the repo — so the block below needs to be pasted at the
start of **every** prompt, not just the first one.

---

## Paste This Before Every Numbered Prompt

```
Project context: This is IndiScreener, a fundamental + technical stock
screening web app for Nifty 100 Indian listed companies. IndianAPI is the
sole external data source (no Bhavcopy, no Angel One, no yfinance). This
is a SEBI-adjacent product — never present investment recommendations,
analyst ratings, or price targets; every screening/signal page requires a
visible "informational only, not advice" disclaimer.

Before starting: check the existing project files for what's already been
built — read the repo structure, README, and PROJECT_STATUS.md (if
present) before assuming a blank slate. If anything in this prompt
conflicts with what already exists, stop and ask rather than guessing or
silently overwriting it.

Fixed technical decisions, don't re-decide these per prompt: Node 20 LTS +
npm for the frontend; Python 3.11+ + pip/requirements.txt for the backend
(not poetry/pipenv — kept simple and consistent across sessions and tools).

At the end of this prompt's work, append a short summary to
PROJECT_STATUS.md (create it if it doesn't exist) — what was built, what
was verified, and any open questions — so the next session, in either
tool, has continuity without relying on chat memory.
```

---

## Prompt 1 — Foundation: Scaffolding, CI/CD, Docker Dev Loop

Build from scratch:
- **Stack**: Next.js (TypeScript) + Tailwind + Recharts frontend; FastAPI
  (Python) backend; PostgreSQL; Redis; Docker Compose.
- **Two Docker Compose profiles**: a production-oriented one, and a dev
  one with volume-mounted source and hot reload (Next.js fast refresh,
  `uvicorn --reload`) — no full rebuild per code change during active
  development.
- **CI/CD** (GitHub Actions or equivalent): lint → type-check → unit
  tests → integration tests → build, gating merges on failure. Add:
  - A **coverage-diff check** on new/changed lines specifically (e.g.
    80%+ of new lines covered), not just an aggregate project-wide number
    — this is what actually catches undertested code landing during fast
    iteration.
  - A **migration check**: spin up a fresh, empty database in CI and run
    all migrations against it, confirming success.
  - Docker layer caching to keep build times reasonable.
  - Dependency vulnerability scanning (`pip-audit`, `npm audit`) gating
    the build.
- Pre-commit hooks (lint, format, type-check).
- Genuinely separate dev/staging/production config — not the same values
  copy-pasted into three files.

**Verify**: a frontend and a backend code change both reflect live via hot
reload with no rebuild. A PR with new, uncovered code actually fails the
coverage-diff check (test this deliberately). A deliberately broken
migration fails CI. Report real before/after CI run times.

---

## Prompt 2 — Database Schema & Security Architecture

*Depends on: Prompt 1.*

Build the full schema using **Postgres schemas as logical namespaces**,
not one flat `public` schema:

```
core.companies (symbol PK, name, sector, industry, exchange_bse, exchange_nse, listing_date)
core.index_membership (id, symbol FK, index_name, effective_from, effective_to)

market_data.price_history (id, symbol FK, date, open, high, low, close, volume, split_adjusted)
market_data.technical_indicators (id, symbol FK, date, sma_50, sma_200, rsi_14, macd, macd_signal, ...)
market_data.valuation_history (id, symbol FK, date, pe, ev_ebitda, ptb)
market_data.corporate_actions (id, symbol FK, action_date, type, ratio_or_amount)
market_data.index_history (id, index_name, date, close)   -- see Prompt 3's open question on whether this is populable at all

fundamentals.annual (id, symbol FK, fiscal_year, reported_date, basis, revenue, net_profit, eps, roe, roce, debt_to_equity, net_margin, asset_turnover, equity_multiplier)
fundamentals.quarterly (id, symbol FK, quarter, reported_date, basis, revenue, net_profit, eps)
fundamentals.shareholding_pattern (id, symbol FK, as_of_date, promoter_pct, promoter_pledge_pct, fii_pct, dii_pct, public_pct)

content.news_articles (id, symbol FK nullable, published_at, title, summary, source_url, source_name)
content.announcements (id, symbol FK, date, category, title, source_url)
content.ipo_data (id, company_name, symbol FK nullable, open_date, close_date, price_band, issue_size, status)
content.glossary_terms (id, term, slug, short_definition, long_explanation, category)
content.learn_articles (id, title, slug, content_markdown, category)

funds.mutual_funds (id, scheme_name, isin, scheme_type, category_id)
funds.nav_history (id, fund_id FK, date, nav)
funds.returns (id, fund_id FK, as_of_date, return_1m, return_3m, return_6m, return_1y, return_3y, return_5y, star_rating)

market_pulse.snapshot_cache (id, type, data_json, refreshed_at)  -- trending | shockers | most_active_bse | most_active_nse | 52wk_hilo
market_pulse.commodities (id, commodity_symbol, timestamp, price, volume)

users.accounts (id UUID PK, email, password_hash, created_at, is_active, email_verified, is_admin, consent_given_at, consent_version)
users.refresh_tokens (id UUID PK, user_id FK, token_hash, expires_at, revoked_at)
users.password_reset_tokens (id UUID PK, user_id FK, token_hash, expires_at, used_at)
users.watchlist_items (id, user_id FK, symbol FK, added_at)
users.alerts (id UUID PK, user_id FK, symbol FK, condition_json, last_triggered_at, notify_email boolean)
users.alert_triggers (id, alert_id FK, triggered_at, snapshot_value)
users.screens (id UUID PK, user_id FK nullable, name, type, query_json, is_preset, share_slug)
users.learning_progress (id, user_id FK, term_or_article_slug, viewed_at)
users.data_export_requests (id UUID PK, user_id FK, requested_at, status, completed_at, export_file_ref)
users.account_deletion_requests (id UUID PK, user_id FK, requested_at, status, completed_at)

portfolio.holdings (id UUID PK, user_id FK, symbol FK, quantity, buy_price, buy_date, transaction_type)  -- see Prompt 10
portfolio.transactions (id UUID PK, user_id FK, symbol FK, transaction_type, quantity, price, transaction_date, fees)

ops.job_runs (id, job_type, started_at, completed_at, status, tickers_succeeded, tickers_failed, notes)
ops.data_quality_flags (id, symbol FK, date, field, issue, raw_value, reviewed)
ops.api_usage_log (id, provider, month, endpoint, request_count)
ops.audit_log (id, event_type, user_id FK nullable, ip_address, occurred_at, details_json)
```

**Key conventions**: UUID primary keys for anything user-facing/security-
sensitive (`users.*`, `screens`, `alerts`, `portfolio.*`); plain
serial/bigint for high-volume internal data with no security sensitivity.
`symbol` stays the natural key for company references throughout.
Composite indexes on `(symbol, date)` for every time-series table.

**Auth system**: signup, login, logout, email verification. Password
hashing via bcrypt/argon2 — never plaintext, never reversible. Short-lived
access tokens + refresh tokens (stored as hashes), delivered via httpOnly
secure cookies, not `localStorage`. Rate-limit login/signup/password-reset
endpoints specifically. Time-limited, single-use password reset tokens.

**Email delivery, explicitly decided so this isn't left ambiguous**: use a
transactional email provider with a usable free tier (e.g. Resend) for
verification and password-reset emails. In local/dev environments, allow
a console-log fallback (print the email content/link instead of sending)
so development isn't blocked on a provider being configured — but make
this fallback explicit and clearly logged as dev-only, not something that
silently ships to production.

**Data protection (India's DPDP Act, 2023 — schema-level support only,
not a substitute for actual legal review, see the closing section)**:
- Record explicit consent at signup (`consent_given_at`, `consent_version`
  on `users.accounts`).
- Build a basic **data export** mechanism: a user can request their own
  data (`users.data_export_requests`) and receive a structured export of
  everything tied to their account.
- Build a basic **account deletion** mechanism
  (`users.account_deletion_requests`) that genuinely removes or
  anonymizes the user's personal data across every table that references
  their `user_id`, not just deactivating the account.
- These are engineering scaffolding for rights the DPDP Act grants —
  actual legal compliance still needs a human review of whether this
  implementation is sufficient.

**Security hardening**: enforce per-user data isolation at the query level
for watchlist/alerts/screens/portfolio data. Sanitize any markdown-to-HTML
rendering path (the Learning layer in Prompt 8 will need this). No raw
string-interpolated SQL anywhere — everything through the ORM. CSRF
protection if using cookie auth. Security headers (CSP, X-Frame-Options,
HSTS, X-Content-Type-Options). Explicit CORS allow-list. Audit logging
(`ops.audit_log`) for login attempts and password changes, with alerting
on suspicious patterns (many failed attempts, one account/IP). Admin
accounts (`is_admin`) should be held to a higher bar — consider requiring
2FA for these specifically, given their elevated access in Prompt 11.

**Verify**: the full schema migrates cleanly in CI (Prompt 1's check).
Create two real test accounts; authenticated as one, attempt to read/
modify the other's watchlist by ID — confirm it's rejected. Confirm a
malicious markdown snippet (e.g. an embedded script tag) is neutralized
by the sanitizer. Confirm security headers appear in an actual HTTP
response, not just in config. Confirm stored passwords are hashed by
inspecting the database directly. Confirm a data export request actually
produces a complete export, and an account deletion request actually
removes/anonymizes data across every referencing table.

---

## Prompt 3 — IndianAPI Integration: Verification, Compliance Filtering & Ingestion

*Depends on: Prompt 2. This is the most safety-critical prompt in the
series — read it fully before running.*

### Step 1: Prerequisite
Confirm `INDIANAPI_KEY` exists in `.env`, using the **free tier** for now
(not the paid Growth plan — that gets subscribed once this integration is
proven correct). Confirm the current, official Nifty 100 list is sourced
from NSE's published index sheet.

### Step 2: Real-World Endpoint Verification (do this before writing feature code)
Call every endpoint below for real, with actual Nifty 100 sample tickers,
and produce a written data dictionary of every field you intend to use —
API docs can drift from real behavior.

**The compliance boundary — non-negotiable, verified by direct inspection,
not assumed:**
- **Never call**: `/stock_forecasts`, `/stock_target_price` — literal
  analyst estimates and price targets.
- **Call, but strip these specific fields before storing or displaying
  anything**:
  - `/stock` → strip `analystView`, `recosBar`, `riskMeter`,
    `futureExpiryDates`, `futureOverviewData`. Keep `tickerId`,
    `companyName`, `industry`, `companyProfile`, `currentPrice`,
    `stockTechnicalData`, `percentChange`, `yearHigh`, `yearLow`,
    `financials`, `keyMetrics`, `shareholding`, `stockCorporateActionData`,
    `recentNews`.
  - `/industry_search` → strip `activeStockTrends` (its `overallRating`
    field literally returns values like "Bullish"/"Moderately Bearish").
  - `/trending` → strip `overall_rating`, `short_term_trends`,
    `long_term_trends`.
  - `/fetch_52_week_high_low_data` → verify by a real call whether these
    fields exist here too before assuming it's clean.
- **Implement this as a field-level allowlist, not a denylist** — parse
  the response and construct an internal model using only named allowed
  fields, so anything IndianAPI adds later is excluded by default rather
  than needing to be noticed and added to a blocklist.
- Add a test per filtered endpoint asserting the internal model has no
  path to any excluded field, and a test asserting the two forbidden
  endpoints are never called anywhere in the codebase.

**The single most important open data-integrity question — resolve this
before anything depends on price data:**
- Determine, by actual inspection of a company with a known historical
  split/bonus, whether `/stock` and `/historical_data` return
  split-adjusted or raw prices. **There is no second source to
  cross-check against anymore, so get this right the first time.** If raw,
  build adjustment logic using `/corporate_actions` data before any
  technical indicator or chart is computed from these prices. Show the
  actual before/after stored price for the known split as evidence either
  way.
- Determine whether any endpoint provides genuine index-level data (e.g.
  a Nifty 100 index value series) for benchmark comparison. If none
  exists, say so explicitly — don't build a benchmark overlay feature on
  a proxy or approximation without flagging that it's not a true index
  value.

### Step 3: Ingestion Pipeline
- **Hard rule, more critical now than ever**: IndianAPI is only ever
  called from background scheduled jobs, never from a live user request
  path — with no fallback source, an uncontrolled request pattern could
  both burn the budget and create a single point of failure under load.
- Build: a request-budget governor (tracks cumulative monthly usage,
  alerts if trending over budget, degrades gracefully — e.g. skip
  lowest-priority refreshes — rather than fail outright); circuit
  breaker/retry with backoff; job locking against concurrent runs;
  sanity-bound validation on ingested values, writing genuine anomalies to
  `ops.data_quality_flags` rather than silently saving them.
- Cadence: `/stock` and `/news` daily per company (business days);
  `/historical_stats` weekly per company; market-wide endpoints
  (`/trending`, `/price_shockers`, `/BSE_most_active`, `/NSE_most_active`,
  `/fetch_52_week_high_low_data`, `/ipo`) refreshed a few times daily —
  these are single calls regardless of company count, cheap; mutual
  funds/commodities on a cadence appropriate to how often that data
  actually changes (re-estimate this specifically, it wasn't in the
  original budget math).

**Verify**: the data dictionary is real and complete. Every exclusion test
passes with evidence (inspect actual outbound request logs during a full
ingestion run — the analyst/forecast endpoints should never appear).
Actual measured IndianAPI usage after one full week, compared to a
recalculated budget estimate that now includes mutual funds/commodities/
price data all coming from IndianAPI (this will be higher than earlier
estimates that assumed Bhavcopy/Angel One handled price data).

---

## Prompt 4 — Core Screening: Fundamental & Technical

*Depends on: Prompt 3.*

- Shared visual rule builder (metric/operator/value, AND/OR chaining) —
  not a free-text formula box.
- Safe query evaluation: structured JSON queries evaluated by an explicit,
  whitelisted interpreter — no `eval`/`exec` on any user-influenced input,
  ever. Reject unknown metric names and deeply nested queries (e.g. 200+
  levels) cleanly, not with a crash or hang.
- Fundamental screener: 5–8 presets, CSV/Excel export, shareable URLs that
  work for **user-built queries, not only presets**.
- Technical screener: preset scanners (crossovers, RSI, breakouts, volume
  spikes), candlestick pattern detection (Doji, Engulfing, Hammer).
- Redis-cached results, debounced query building (don't recompute on every
  click while a query is assembled).

**Verify**: a deeply nested query is rejected cleanly. An unknown metric
name is rejected cleanly. A shared, non-preset query round-trips correctly
through a shareable URL.

---

## Prompt 5 — Company Detail Page

*Depends on: Prompt 4.*

- Snapshot: CMP, day change (color + symbol, not color alone), market cap,
  P/E, book value, dividend yield, ROCE, ROE. Add-to-Watchlist/Set-Alert
  actions directly on the page.
- Multi-year financials from `/historical_stats` — label exactly how many
  periods are actually available, don't overclaim depth.
- Consolidated/Standalone toggle, ₹ crore throughout, fiscal year on the
  Indian April–March convention.
- Peer comparison (sector-based) and Custom Compare (any 2–4 companies,
  any sector, searchable picker).
- DuPont ROE decomposition, shown as a visual breakdown, not just three
  numbers in text.
- Shareholding pattern with promoter pledge flagged above threshold, plus
  a shareholding trend chart (stacked area, Promoter/FII/DII/Public over
  time) — pairs the snapshot number with real trend context.
- Valuation history chart (P/E, EV/EBITDA, P/B over time) and quarterly
  financial trend chart (Sales, Operating Profit, OPM%, Net Profit, EPS).
- Corporate actions timeline overlaid on the price chart.
- Company news feed. Data-freshness ("as of") indicator.
- **Benchmark overlay**: only build this if Prompt 3 confirmed a genuine
  index-level data source exists. If not, don't fake it with a proxy —
  omit the feature and note why.
- **Charting**: use a candlestick-purpose-built library (e.g.
  `lightweight-charts`) for the price/technical chart specifically;
  Recharts for every other chart type above.
- The required disclaimer (informational-only, not advice) visible on this
  page, consistent with every other screener/signal-showing page.
- **SEO & rendering**: server-render this page (Next.js SSR or static
  generation with revalidation) rather than client-side-only rendering —
  proper `<title>`/meta description per company, Open Graph tags, and
  structured data (schema.org) where applicable. This is a real
  competitive lever: company pages that are actually indexable and
  well-described are how screener.in and similar platforms get found via
  search, and a client-side-only SPA page loses this entirely.

---

## Prompt 6 — Home Page, Market Discovery, Mutual Funds & Commodities

*Depends on: Prompt 3 (data), can run independently of Prompt 5.*

- **Home page**: index snapshot (if Prompt 3 found a real source),
  Nifty 100 heatmap (color-coded by day change — 100 tiles still fit
  reasonably on one screen), gainers/losers, a "Market Pulse" section
  (trending, price shockers, most-active BSE/NSE, 52-week highs/lows),
  an upcoming-results mini-calendar (from the announcements feed), and a
  persistent global search or command-palette-style navigation — with
  this much content now in scope (stocks, funds, commodities, news, IPOs),
  a flat nav bar won't hold up; design the IA deliberately.
- **IPO tracker** page/section from `/ipo`.
- **Mutual funds section**: search, category browsing, fund detail pages
  with a returns-comparison chart (1M/3M/6M/1Y/3Y/5Y). Scope to a curated
  set of prominent equity funds, not every scheme variant. The
  `star_rating` field must be labeled explicitly as a backward-looking
  performance classification, not a recommendation, everywhere it's shown.
- **Commodities widget**: simple price context (e.g. crude oil, gold) —
  a supporting element, not a core section.
- Disclaimer treatment consistent with every other page.
- **SEO & rendering**: server-render the home page for the same reasons
  as Prompt 5 — this is the page most likely to be a new visitor's first
  touchpoint from search or a shared link.

**Verify**: every new content type (mutual fund search, commodities,
IPO section) has a genuinely designed empty/error state — trigger each
condition for real and confirm it, don't assume it renders correctly.

---

## Prompt 7 — Watchlist, Alerts & Retention Features

*Depends on: Prompts 2, 5, 6.*

- Per-user watchlist (now genuinely per-user, since auth exists from
  Prompt 2) with key fundamental + technical fields at a glance.
- Alerts: price/technical thresholds **and** corporate-action-based
  conditions (e.g. "notify before ex-dividend date"). Alert trigger
  history retained, not just last-triggered.
- **Email alert delivery, not just in-app**: since Prompt 2 already builds
  real transactional email infrastructure for verification/password-reset,
  extend it to alert notifications (`users.alerts.notify_email`) — this
  was deferred earlier specifically because auth/email didn't exist, and
  that's no longer true. Let a user opt in per-alert to an email
  notification in addition to the in-app list.
- **Watchlist digest**: "what changed in your watchlist" — price moves,
  news mentions, upcoming corporate actions for watchlist companies —
  shown prominently on return visits. This is the strongest retention
  lever in the product; build it with real care.
- **Home briefing**: the most relevant market-wide news atop the home
  page, tying into Prompt 6.
- No compulsive-engagement patterns (streaks, loss-framed nudges) —
  retention comes from genuine usefulness.

---

## Prompt 8 — Design System, Immersive UI & Learning Layer

*Depends on: Prompts 4–7 (needs real pages and data to style).*

### Design System (establish first, before restyling anything)
- **Color**: dark-first theme with light mode available; a restrained,
  near-neutral palette with one or two signature accent colors used
  sparingly. Red/green reserved exclusively for gain/loss data.
- **Typography**: a distinctive display font for headings, a highly
  legible body font, and a **tabular-figure numeric font** for all price/
  ratio/financial data so table columns align cleanly.
- **Spacing & layout**: generous whitespace, avoid "card soup." Editorial-
  style layout for content-heavy pages (news, learning); clean, dense
  table layout for screener results specifically.
- **Motion**: purposeful only — numbers animating on change, skeleton
  loaders instead of spinners, smooth transitions. No animation for its
  own sake.
- **Charts**: custom-styled to match the system, not default library
  theming.
- Document this as an actual tokens file every subsequent component
  references — not re-decided per page.

### Apply It
- Restyle every page built in Prompts 4–7 against these tokens.
- Design real empty/error states for every content type (if not already
  done in Prompt 6's verification).
- A brief, skippable onboarding introducing the primary sections.

### Learning Layer
- Contextual definitions on every metric label app-wide (a small info
  affordance, styled consistently with the design system — not a jarring
  native browser tooltip).
- A dedicated Learn section: searchable glossary + longer articles (how
  to read a P&L, what candlestick patterns mean, how screening works).
  Where practical, tie explanations to real, live data ("see this metric
  for the company you're viewing").
- **Two non-negotiable constraints**: all content must be **original
  writing**, not scraped or closely paraphrased from Investopedia or any
  other source (a real copyright concern). Content stays strictly
  **definitional and educational** — explaining what something means and
  how it's calculated, never advising what to do with it. This is the same
  compliance boundary as everywhere else in the app.
- Since auth exists from Prompt 2, basic progress tracking
  (`users.learning_progress` — "terms you've viewed") can actually be
  built now rather than deferred.
- No gamification that manufactures urgency to return.

**Verify**: design tokens are actually referenced across at least three
different feature areas (spot-check for hardcoded values bypassing the
system). Dark and light mode both render correctly across every page.
Manually check three or four generated glossary definitions for
suspiciously close phrasing to an existing source. Confirm no
directive/advice language appears anywhere in the Learn content.

---

## Prompt 9 — Production Deployment

*Depends on: Prompt 1 (CI/CD), and is a prerequisite for this project
being usable by anyone but you. Nothing before this point runs anywhere
but local Docker Compose.*

- **Hosting**: a real server (a modest VPS — Hetzner, DigitalOcean, or
  similar — is sufficient at this scale; see the earlier sizing
  discussion), running the production Docker Compose profile from
  Prompt 1.
- **Domain & TLS**: a real domain, with automated certificate provisioning
  and renewal (e.g. Caddy's automatic HTTPS, or nginx + certbot).
- **Reverse proxy**: routes traffic to the frontend/backend containers,
  terminates TLS, and can host the security headers from Prompt 2 at the
  edge.
- **CDN for static assets**: serve the frontend's static assets (images,
  fonts, JS/CSS bundles) through a CDN (e.g. Cloudflare) rather than
  directly from the origin server — this matters for the "luxurious,
  immersive" experience actually feeling fast for real users, not just on
  a local machine.
- **Continuous deployment**: extend the CI pipeline (Prompt 1) so a merge
  to the main branch automatically deploys to production (or at minimum
  to a staging environment first, promoted to production after a manual
  check) — with a working rollback path if a deploy goes wrong.
- **Automated, off-machine backups**: the backup/restore capability
  should already exist conceptually; in production, it needs to actually
  run on a schedule, and the backups need to live somewhere other than
  the same server (object storage, or pulled to a separate location) —
  a server that dies shouldn't take its own only backup down with it.
- **Production secrets management**: environment variables/secrets on the
  server, properly permissioned, never logged, never committed — the same
  discipline as local dev, now with real stakes.
- **Server hardening**: SSH key-only auth, a firewall allowing only
  necessary ports, automatic OS security updates.
- **Uptime and error monitoring**: external uptime checks (so you find out
  if the whole server goes down) alongside the existing
  ingestion-failure alerting.

**Verify**: a deploy actually happens end-to-end from a merged PR. TLS is
valid and auto-renews (or at minimum, the renewal mechanism is confirmed
configured correctly). A backup is actually restored from off-machine
storage as a real test, not just taken. A simulated server reboot recovers
automatically (Docker restart policies from earlier work still apply
here).

---

## Prompt 10 — Portfolio Tracking

*Depends on: Prompt 2 (schema, auth), Prompt 5 (company pages).*

This is a genuine, first-class feature gap relative to competitors —
Groww, Tickertape, and Zerodha Console all let a user track what they
actually **own**, not just a watchlist of what they're interested in.

- **Manual holdings entry**: a user records symbol, quantity, buy price,
  and buy date (no broker integration — that's a much larger scope, not
  in v1). Support both a single manual entry form and a bulk CSV import
  for someone with an existing portfolio.
- **Live P&L**: unrealized gain/loss per holding and in aggregate,
  computed from current price (already ingested) against cost basis.
- **Cost basis method**: use FIFO (first-in-first-out) consistently — this
  matches how Indian capital gains tax rules generally treat equity
  disposals; document this choice clearly in the UI, don't leave it
  silent.
- **XIRR**: portfolio-level annualized return accounting for the actual
  timing of each buy/sell, not a simple average.
- **Capital gains report**: short-term vs. long-term classification per
  current Indian equity tax rules (based on holding period), realized
  gains for a selected financial year.
- **Explicit disclaimer specific to this feature**: capital gains figures
  are informational and for the user's own reference only — **not tax
  advice**, and the user should verify against their own broker
  contract notes and consult a tax professional for actual filing. Tax
  rules have nuances (indexation, grandfathering provisions) a simple
  calculator can miss; don't imply this is authoritative.
- Per-user data isolation applies here exactly as it does to watchlists —
  verify the same way (attempt cross-user access, confirm it's rejected).

**Verify**: a manual entry and a CSV import both produce correct holdings.
XIRR is checked by hand against at least one simple test case (e.g. a
single lump-sum buy held for exactly one year) to confirm the formula is
actually right, not just that it runs. The tax disclaimer is visible
wherever capital gains figures are shown.

---

## Prompt 11 — Admin & Operational Tooling

*Depends on: Prompt 2 (admin role), Prompt 3 (ingestion), Prompt 9
(production deployment, since this is what makes running the live system
without manual database access actually necessary).*

Currently, operating this in production means SSHing in and running SQL
by hand. This prompt fixes that.

- **Admin dashboard**, gated to `is_admin` accounts only, separate from
  the user-facing app:
  - Ingestion health: recent `job_runs` history, success/failure rates,
    last successful run time per data type, at a glance.
  - `data_quality_flags` review queue: see flagged anomalies and mark them
    reviewed/resolved, without querying the database directly.
  - Manual re-trigger of ingestion for a specific company or data type
    (useful after a fix, without waiting for the next scheduled run).
  - IndianAPI budget usage over time (from `ops.api_usage_log`), visualized
    against the monthly limit — the same data the alerting in Prompt 3
    watches, now visible directly.
  - Basic user account management: view accounts, handle support issues,
    disable/reactivate an account, process a data export or deletion
    request (Prompt 2's DPDP-related tables).
- Admin actions themselves get logged to `ops.audit_log` — an admin
  disabling a user's account, for instance, should be traceable.

**Verify**: a non-admin account cannot reach any admin route, tested
directly (not just hidden from navigation — confirm the backend actually
rejects it). A manual re-trigger of ingestion for one company actually
works. A data export/deletion request triggered from this dashboard
actually completes correctly (ties back to Prompt 2's verification).

---

## Prompt 12 — Analytics, Performance & PWA

*Depends on: Prompts 8 (design system) and 9 (production deployment).*

- **Privacy-respecting product analytics**: instrument the app to actually
  measure whether retention features (the watchlist digest, the Learning
  layer) are working — without this, there's no way to know. Prefer a
  privacy-friendly tool (e.g. Plausible, Umami) over heavier options,
  consistent with the DPDP Act consent posture already built in Prompt 2.
- **Performance budget**: set explicit targets (e.g. Core Web Vitals
  thresholds, a JS bundle size ceiling) and treat them as a build
  constraint — "luxurious and immersive" and "slow" don't coexist. Measure
  actual load performance on the deployed production site (Prompt 9), not
  just locally.
- **PWA**: add a web app manifest, a service worker for basic offline
  capability, and installability — this gets most of what a native mobile
  app provides competitors, without building and maintaining separate
  iOS/Android apps. Lay the groundwork for push notifications here too,
  as a future extension of Prompt 7's alert system.
- **Load testing under realistic user traffic** (distinct from the
  ingestion chaos/resilience testing already covered elsewhere): simulate
  a meaningful number of concurrent users hitting the screener, company
  pages, and search at once (e.g. with k6 or Locust) and confirm response
  times and error rates hold up — the earlier chaos testing covered data
  pipeline failures, not concurrent real-user load.

**Verify**: analytics events actually fire and are visible in the chosen
tool's dashboard. A real Core Web Vitals measurement against the deployed
site, not a local dev server. The PWA is actually installable (test it).
The load test report shows real numbers (requests/sec, p95 latency, error
rate under load), not just "it seemed fine."

---

## Prompt 13 — Ruthless Audit & Verification

*Depends on: everything above being built.*

Run a full, fresh audit against the actual system — not a reuse of any
prior audit's specific findings, since this is a different codebase now.
Be ruthless: no credit for code that exists but isn't wired into the real
execution path; every verdict needs file:line or command-output evidence;
mark anything unverifiable as **UNVERIFIED**, not a guessed pass.

**Highest-priority re-checks, given this project's history:**
- The compliance field-exclusions from Prompt 3 — actually still holding,
  verified by inspecting real outbound requests, not just that the tests
  exist.
- The split-adjustment correctness from Prompt 3 — the single highest-
  stakes data-integrity question in this build.
- Cross-user data isolation (Prompt 2, Prompt 10's portfolio data,
  Prompt 11's admin routes) — actively attempt to breach each one, don't
  just confirm a test exists.
- XSS sanitization on the Learning layer's markdown rendering.
- Whether Redis caching (Prompt 4) is actually wired into the read path,
  not just configured.
- Ingestion job-lock recovery after a hard-killed process, and genuine
  concurrent-run race safety (test both for real, don't substitute an
  easier test for either).
- The production deployment (Prompt 9): confirm the backup restore, TLS
  renewal, and rollback path all actually work, not just that they were
  configured.
- The load test results from Prompt 12 hold up under a fresh, independent
  run, not just the numbers already reported.

Produce the standard structure: Executive Summary → Findings by Category
(severity-tagged, evidence-backed) → Prioritized Punch List. Report-only —
no fixes in this pass.

---

## Still Not Solved By Any Prompt — Needs a Human

No amount of prompting resolves these. They should be moving in parallel
with the technical work above, not after it:

- **Legal review**: whether anything in this app (technical "signals,"
  preset screens, capital gains figures) could be construed as investment
  or tax advice under Indian regulation, even with disclaimers.
- **Terms of Service and Privacy Policy**: real legal documents — I can
  draft a starting point for a lawyer to correct, on request.
- **IndianAPI's commercial terms**: confirm the actual subscription tier's
  terms permit building a public product on top of it, not just personal/
  research use — read the real contract, don't assume.
- **DPDP Act compliance beyond the schema-level scaffolding** in Prompt 2
  — an actual legal read of whether the consent/export/deletion mechanisms
  meet the real requirements.
- **Independent human security review** — particularly the auth system
  (Prompt 2), the query evaluator (Prompt 4), and the admin tooling
  (Prompt 11), given how much damage a mistake in any of these could do.
- **Business registration**, a real customer support channel, and a
  monetization decision — all still open from the original launch
  readiness roadmap.

---

## Continues in BUILD_PLAN_V2.md (Prompts 14–25)

Prompts 1–8 and 10–13 above are built, verified, and committed. Prompt 9
(Production Deployment) is the only unbuilt item and is carried forward as
Prompt 14 of `docs/BUILD_PLAN_V2.md`, which covers the revenue and growth
series: deployment, programmatic SEO, screener depth, monetization,
multi-channel alerts, backtesting, and a fresh audit.

That document also records why a proposed 17-prompt rewrite was **not**
adopted wholesale — including two prompts that would have reversed this
project's compliance posture. Read its Conflict Register before starting
any new feature work.
