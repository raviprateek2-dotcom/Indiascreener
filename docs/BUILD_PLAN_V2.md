# IndiScreener — Build Plan V2: Revenue & Growth Series (Prompts 14–24)

**Supersedes**: nothing. This *continues* `docs/BUILD_PLAN.md` (Prompts 1–13),
which is complete except Prompt 9. It replaces the proposed "Ultimate
Production Build Series (17 Prompts)" — see the Conflict Register below
for why that series could not be used as written.

**Status of the existing build**: Prompts 1–8, 10–13 are built, verified,
and committed. Prompt 9 (Production Deployment) is the single unbuilt item
and becomes Prompt 14 here.

---

## Part 1 — Why the 17-Prompt Series Was Rewritten

The proposed series is strong on product vision and weak on codebase fit.
It is written as a *from-scratch* build ("Build from scratch the core
infrastructure…") for a codebase that is already ~95% built. Executed
literally, it would rebuild working systems, create duplicate parallel
tables, and restyle every page for no user benefit.

More seriously, two of its prompts contradict a compliance posture this
project spent an entire prompt establishing.

### Conflict Register (evidence-backed)

#### C1 — CRITICAL: The 6-Pillar Scorecard reverses the project's core compliance decision

Proposed Prompt 5 asks for a computed **0–10 score per pillar**, including
an "Entry Point" score that rates how good a moment it is to buy.

This is the exact category of content `CLAUDE.md` Rule 2 exists to remove.
The project deliberately field-strips these from IndianAPI before storage:

```
analystView, recosBar, riskMeter, overallRating, overall_rating,
shortTermTrends, short_term_trends, longTermTrends, long_term_trends
```

`docs/PROMPT3_DATA_DICTIONARY.md` records that three additional endpoints
were added to the strip list in Aug 2026 *after real inspection found they
carried identical rating content under camelCase spellings*. Ten tests
enforce it. The Prompt 13 audit re-verified it end to end.

Building a first-party 0–10 rating after stripping the vendor's is worse
than not stripping at all: vendor ratings are attributable to the vendor;
a first-party "Entry Point: 8/10" on a stock page is IndiScreener's own
opinion on whether to buy. That is the definition of a research
recommendation, and it is the single highest-stakes item on the proposed
series' own "Needs a Human" list (SEBI Research Analyst registration).

**Resolution adopted in this plan**: Prompt 17 builds *factual, non-scored*
equivalents — peer-relative percentile bands ("ROCE is higher than 82% of
IT sector peers") and rule-based factual flags — which deliver the same
scannability without issuing a verdict. No composite score, no 0–10, no
"Entry Point" pillar. If a scored product is wanted later, it goes behind
legal sign-off, not into a build prompt.

#### C2 — CRITICAL: Broker trade routing contradicts the same series' own Prompt 3

Proposed Prompt 3 instructs: *"Explicitly block any trading/execution
endpoints… we are purely a screener/analytics platform."*
Proposed Prompt 13 then adds "Buy via Zerodha" buttons on stock pages,
screener results, and watchlists.

Placing orders — even routed to the user's own broker — moves the product
from *informational tool* to *order-flow intermediary*, changes the
insurance and liability profile, and interacts directly with the
unresolved SEBI RA question. A buy button rendered next to a screener
result is functionally a recommendation regardless of the disclaimer under it.

**Resolution adopted**: kept as Prompt 23 but marked **CONDITIONAL — legal
gate**. It is the only prompt in this series that must not be started until
a securities lawyer has signed off in writing. Everything upstream of it
earns revenue without it.

#### C3 — Design tokens are a full-system replacement, not an addition

| | Proposed | Actual (`frontend/src/app/globals.css`) |
|---|---|---|
| Accent | `#6366F1` indigo | `--color-accent: 240 180 41` (gold `#F0B429`) |
| Format | hex literals | space-separated RGB triplets (Tailwind opacity support) |
| Display font | Plus Jakarta Sans | Fraunces |
| Body font | Inter | Inter ✓ (only match) |
| Mono | JetBrains Mono | not used |

The actual system has a full light-mode palette, `docs/DESIGN_SYSTEM.md`,
`lib/theme.ts`, `useThemeColors`, an ESLint `no-restricted-syntax` rule
that *fails the build on any hardcoded hex*, and a PWA manifest theme
colour. Adopting the proposed tokens means restyling every page from
Prompt 8, rewriting the lint rule, and re-doing both visual passes.

**Resolution adopted**: keep the existing tokens. The proposed palette is
not better, only different — and "indigo instead of gold" is not a reason
to spend a sprint. Genuinely useful items *from* that section (8pt grid,
`tabular-nums` on financials, skeleton loaders over spinners, mobile card
view, sticky first column) are folded into Prompts 17–18 as targeted work.

#### C4 — Schema namespaces don't exist as written

| Proposed | Actual |
|---|---|
| `users.accounts` | `users.accounts` ✓ |
| `market.companies` | `core.companies` |
| `market.historical_prices` | `market_data.price_history` |
| `market.fundamentals` | `fundamentals.annual` / `fundamentals.quarterly` |
| `payments.*` | **does not exist — genuinely greenfield** |

The proposed series is also internally inconsistent: its Prompt 2 defines
`market.historical_prices` while its Prompt 12 reads
`market_data.price_history` (the real name). Following Prompt 2 literally
creates a duplicate, empty, parallel price table.

**Resolution adopted**: all prompts below use the real names. Real schemas
are `core`, `market_data`, `fundamentals`, `content`, `funds`,
`market_pulse`, `users`, `ops`. Monetization adds `payments`.

#### C5 — The Pro tier sells features that don't exist yet

Proposed Pro tier promises **"200+ filters including custom formulas"** and
**"10-year financial history"**.

Reality: `backend/app/services/screener/metrics.py` defines **24 metrics**
(`revenue, net_profit, eps, roe, roce, debt_to_equity, net_margin,
asset_turnover, equity_multiplier, pe, ptb, market_cap, close, volume,
sma_50, sma_200, rsi_14, macd, macd_signal, promoter_pct,
promoter_pledge_pct, fii_pct, dii_pct, public_pct`) and 8 presets, not
12–15. Financial history depth is bounded by what IndianAPI actually
returned, which `docs/PROMPT3_DATA_DICTIONARY.md` documents as verified —
not by a number chosen for a pricing page.

Charging ₹349/mo for filters that don't exist is a refund liability.

**Resolution adopted**: Prompt 16 expands the metric registry *before*
Prompt 20 turns on billing, and the tier copy in Prompt 20 is written from
the registry's real count at that time, not from an aspirational number.

#### C6 — Ordering leaves the compounding asset until last

The proposed series puts programmatic SEO at #15 of 17. SEO is the
zero-CAC acquisition engine and takes 3–6 months to compound. Shipping it
last means the clock starts last.

**Resolution adopted**: SEO moves to Prompt 15 — immediately after
deployment, before any feature work. Stock pages already exist and are
already SSR'd; making them indexable is cheap now and pays for a year.

#### C7 — Bhavcopy exception is narrower than the prompts assume

`CLAUDE.md` permits NSE Bhavcopy **only** for OHLC (open/high/low), because
IndianAPI has no OHLC endpoint. Close and volume stay IndianAPI-only and
Bhavcopy must never overwrite them. Backtesting (Prompt 21) must respect
this: it computes returns from IndianAPI close prices, not Bhavcopy close.

Benchmark data does exist — `market_data.index_history` and
`core.index_membership` are real tables — so a Nifty benchmark overlay is
feasible, but Prompt 21 must confirm they are actually *populated* before
promising a benchmark comparison.

### What was kept, unchanged, from the proposed series

The product thinking is good and most of it survives: multi-channel alerts
as the monetization lever, Razorpay + UPI AutoPay, the free/Pro/Trader
ladder, 14-day trial, dual-mode screener, community screens, command
palette, treemap heatmap, SIP calculator, backtesting, programmatic SEO,
revenue dashboards, and the audit structure. Roughly 70% of the proposed
*new* content is carried forward. What changed is sequencing, compliance
framing, and grounding every reference in names that exist.

---

## Part 2 — Do Not Rebuild

These proposed prompts map to work that is **already built, verified, and
committed**. Do not re-run them. Deltas worth having have been extracted
into Prompts 14–24.

| Proposed | Maps to | Status |
|---|---|---|
| P1 Foundation | BUILD_PLAN P1 | Done. Docker dev/prod profiles, CI, pre-commit all live. |
| P2 Schema & Security | BUILD_PLAN P2 | Done, minus `payments.*` → Prompt 20. |
| P3 IndianAPI Ingestion | BUILD_PLAN P3 | Done + audited. Allowlist, budget governor, circuit breaker, Redis locks (now atomic Lua CAS). |
| P4 Screener | BUILD_PLAN P4 | Visual builder done; DSL + community + presets → Prompt 16. |
| P5 Company Page | BUILD_PLAN P5 | Done incl. DuPont, peers, shareholding, valuation history. Deltas → Prompt 17. |
| P6 Home/Discovery | BUILD_PLAN P6 | Done incl. funds + commodities. Deltas → Prompt 18. |
| P7 Watchlist/Alerts | BUILD_PLAN P7 | Email alerts done. Multi-channel → Prompt 19. |
| P8 Design System | BUILD_PLAN P8 | Done. Tokens, Learn layer, onboarding, hex lint rule. Deltas → Prompt 18. |
| P10 Deployment | BUILD_PLAN P9 | **Not done** → Prompt 14. |
| P11 Portfolio | BUILD_PLAN P10 | Done (FIFO, XIRR, STCG/LTCG). Deltas → Prompt 17. |
| P14 Admin | BUILD_PLAN P11 | Done. Revenue/subscription dashboards → Prompt 22. |
| P16 Analytics/PWA | BUILD_PLAN P12 | Done this session — Umami, PWA, perf budget, Locust. |
| P17 Audit | BUILD_PLAN P13 | Done; punch list cleared. Re-run as Prompt 24. |

---

## Part 3 — Context Anchor

Paste at the top of every prompt below.

```
CONTEXT ANCHOR — IndiScreener

This is an EXISTING, WORKING codebase at C:\FP, not a greenfield build.
Prompts 1–13 of docs/BUILD_PLAN.md are complete. Read CLAUDE.md,
PROJECT_STATUS.md, and docs/BUILD_PLAN_V2.md before writing any code.
If this prompt conflicts with what exists, STOP AND ASK — do not
silently overwrite or create a parallel implementation.

Stack (fixed, do not re-decide): Next.js 16 + TypeScript + Tailwind +
Recharts + lightweight-charts, Node 20, npm. FastAPI + Python 3.11+,
pip + requirements.txt. PostgreSQL (schemas: core, market_data,
fundamentals, content, funds, market_pulse, users, ops), Redis.
Docker Compose.

Design system (fixed): existing tokens in frontend/src/app/globals.css —
gold accent, Fraunces display + Inter body, RGB-triplet CSS vars. See
docs/DESIGN_SYSTEM.md. An ESLint rule FAILS THE BUILD on hardcoded hex.
Do not introduce a new palette or font stack.

Non-negotiables (CLAUDE.md — never dilute):
1. Never call /stock_forecasts or /stock_target_price.
2. Allowlist field-stripping BEFORE storage, never at read time.
3. No eval/exec on user-influenced input.
4. Informational-only disclaimer on every screening/signal page.
5. IndianAPI called only from background jobs, never a live request path.
6. Auth tokens in httpOnly cookies only, never localStorage.
7. Per-user isolation enforced at query level.
8. NEW: No first-party investment ratings, scores, verdicts, or
   buy/sell/hold signals. Factual and comparative statements only.

Working style: plan first, pause for review, then implement. A claim of
"done" requires evidence — real command output, file:line, or a real
before/after value. Append a session summary to PROJECT_STATUS.md.
```

---

# Part 4 — The Revised Series

Sequencing logic: **ship it → make it findable → make it worth paying for
→ charge for it → deepen it → audit it.** Nothing earns until Prompt 14
lands, and SEO compounds from the earliest possible day.

---

## Prompt 14 — Production Deployment

*Depends on: BUILD_PLAN Prompt 1 (CI/CD). This is the only genuinely
unbuilt item from the original plan. **Nothing in this series earns a
rupee until this ships.***

Carry forward BUILD_PLAN.md Prompt 9 in full: VPS hosting, domain + TLS
with automated renewal, reverse proxy terminating TLS and serving the
Prompt 2 security headers at the edge, CDN for static assets, continuous
deployment from main with a working rollback path, automated off-machine
backups, production secrets management, server hardening (SSH key-only,
firewall, unattended OS security updates), external uptime monitoring
alongside the existing Sentry error monitoring.

Additions specific to what has been built since that prompt was written:

- **PgBouncer** in front of PostgreSQL — the screener's aggregation
  queries plus the arq worker will exhaust naive connection handling.
- **Redis AOF persistence** — `snapshot_cache` and the screener result
  cache should survive a container restart rather than cold-starting into
  a thundering herd against the DB.
- **Umami** self-hosted on the same box (or a subdomain), then set
  `NEXT_PUBLIC_UMAMI_URL` / `NEXT_PUBLIC_UMAMI_SITE_ID`. Until these are
  set, all Prompt 12 analytics no-op silently.
- **Font CDN cache headers** for Fraunces + Inter.
- **Verify the Prompt 12 deferrals that need a real server**: PWA
  installability (Lighthouse PWA audit), real Core Web Vitals against the
  production build, `tests/loadtest/locustfile.py` executed for real
  numbers, and Umami events arriving in the dashboard.

**Verify**: a merged PR deploys end to end. TLS valid and renewal
mechanism confirmed. **A backup actually restored from off-machine storage**
— taken is not tested. Simulated reboot recovers unattended. Locust run
produces real p95/error-rate numbers recorded against
`docs/PERFORMANCE_BUDGET.md` targets.

---

## Prompt 15 — Programmatic SEO & Growth Engine

*Depends on: Prompt 14. Deliberately early — SEO takes 3–6 months to
compound and every week of delay is a week of lost indexing.*

Screener.in and Trendlyne dominate Indian stock search through pSEO. Every
stock page is an indexed landing page. The stock pages already exist and
are already SSR'd — this prompt makes them findable.

**URL architecture** (migrate from current `/company/[symbol]`):

```
/stocks/[symbol-slug]                 /stocks/tata-consultancy-services
/stocks/[symbol-slug]/financials
/stocks/[symbol-slug]/technicals
/stocks/[symbol-slug]/shareholding
/screener/[screen-slug]               /screener/low-pe-high-dividend-stocks
/compare/[symbol1]-vs-[symbol2]       /compare/tcs-vs-infosys
/sectors/[sector-slug]
/learn/glossary/[term-slug]
/learn/articles/[article-slug]
/mutual-funds/[scheme-slug]
/ipo/[company-slug]
```

Issue **301 redirects from every existing URL** — `/company/[symbol]`,
`/learn/[slug]`, `/funds/[id]` — to the new structure. Breaking existing
links to gain SEO is a net loss.

**Rendering**: ISR for stock pages (4h revalidate — data refreshes daily),
ISR for preset screener pages (12h), static for Learn/glossary, ISR 30min
for home.

**Metadata**: per-page `<title>`/`<meta description>` templated from real
stored values, Open Graph tags, JSON-LD (`Organization` per company,
`BreadcrumbList` per page). Auto-generated OG cards via `@vercel/og` or
`satori` showing name, price, and key metrics.

Compliance note: OG cards and meta descriptions are *marketing surfaces*
carrying financial data. They must not imply a recommendation — "TCS: PE
31.2, ROE 45.1%" is fine; "TCS: Strong Buy" or "Top pick" is not. Rule 8
applies to metadata exactly as it applies to pages.

**Sitemap** auto-generated from the DB (not hardcoded), `robots.txt`
allowing full crawl, submitted to Google Search Console.

**Internal linking**: every stock page links to its sector page, its
peers, and screens it currently matches; breadcrumbs everywhere.

**Sector pages** (`/sectors/[slug]`): all Nifty 100 constituents in that
sector with aggregate metrics — pure long-tail SEO play, built from
`core.companies.sector` which already exists.

**Verify**: Lighthouse SEO ≥ 90 on stock, home, and screener pages. View
source confirms title/meta/JSON-LD. OG card renders in a real WhatsApp and
LinkedIn preview. Sitemap is valid XML with every expected URL. **Every old
URL 301s to its new equivalent** — test at least 5. From a stock page you
can reach sector, peers, and a matching screen.

---

## Prompt 16 — Screener Depth: Metrics, DSL Mode & Community

*Depends on: BUILD_PLAN Prompt 4. **Prerequisite for Prompt 20** — the Pro
tier cannot honestly be sold until this lands (see C5).*

### 16a — Expand the metric registry (24 → target 120+)

Current registry is 24 metrics. Before adding any, **audit what is
actually derivable** from stored data and from IndianAPI's verified
response shape (`docs/PROMPT3_DATA_DICTIONARY.md`). Add only metrics with
a real backing column or a deterministic formula over stored columns.

Candidate families: growth (revenue/profit/EPS CAGR at 1/3/5/10Y),
margins (gross, operating, EBITDA, net — trend and level), efficiency
(inventory/receivable days, cash conversion cycle, fixed-asset turnover),
leverage (interest coverage, net debt/EBITDA, current/quick ratio),
returns (ROA, ROIC, CFROI), cash flow (OCF/net profit, FCF, FCF yield,
capex intensity), valuation (EV/EBITDA, EV/Sales, PEG, earnings yield,
P/FCF, dividend yield, payout ratio), technical (EMA 20/50/200, ATR,
Bollinger position, ADX, OBV, 52W-high distance, volume ratio,
volatility), ownership (pledge trend, FII/DII deltas QoQ), and composite
academic scores (Piotroski F-Score, Altman Z-Score, Graham number).

Piotroski/Altman are acceptable under Rule 8 — they are named, published,
externally-defined academic formulas with transparent inputs, not
IndiScreener's opinion. Display them as "Piotroski F-Score: 7/9" with the
component breakdown and a citation, never as "Quality: 7/10".

Every new metric needs: a `MetricDef` entry, a glossary term (enforced by
`test_metrics_glossary_coverage.py`), and a unit test on the derivation.

### 16b — Advanced DSL mode

Text input parsing `Market Capitalization > 5000 AND Stock PE < 25 AND
Return on Equity > 15`.

**Rule 3 is absolute here.** Implement as a real tokeniser → parser →
AST → validator pipeline producing the *same structured JSON* the existing
visual builder emits, then reuse the existing whitelisted evaluator
untouched. No `eval`, no `exec`, no regex-to-SQL, no string interpolation
into a query. Unknown identifiers rejected. Nesting depth capped. Parser
must be fuzz-tested.

Autocomplete suggests metric names, operators, and each metric's real
min/max range from current data as a hint.

**Bidirectional sync**: visual → DSL and DSL → visual, both lossless for
any query the visual builder can express. A DSL query too complex to
represent visually should say so explicitly rather than silently dropping
conditions.

### 16c — Community screens

`users.screens` already has `is_preset` and `share_slug` — the scaffolding
exists. Add: public/private flag, description, usage counter, clone
action, and a discovery feed sortable by popularity and recency showing
name, description, creator handle, live match count, last updated.

Cloning copies to the cloner's account; the original is immutable to them.
Public screens are user-generated content on a SEBI-adjacent platform —
add a report mechanism and admin takedown (Prompt 22), and ensure screen
names/descriptions are sanitised through the existing
`app/services/sanitize.py` path, not rendered raw.

### 16d — Presets 8 → 15 and intelligent empty states

Add value (Graham net-net, undervalued growth), quality (high ROCE low
debt, Piotroski > 7), momentum (golden crossover, RSI reversal, 52W
breakout with volume), income (dividend champions, high yield low payout),
safety (debt-free, promoter holding > 60% unpledged).

Empty state names *which specific filter* is most restrictive and offers a
loosened value. Show live match count as each filter changes.

**Verify**: adversarial DSL inputs (`__import__`, `1;DROP TABLE`, 500-deep
nesting, unicode homoglyph metric names) are all rejected — with the fuzz
corpus committed. 3-filter round trip visual→DSL→visual is lossless. User A
publishes, User B clones and edits, A's original is byte-identical.
Metric count reported by `/screener/metrics` matches the number Prompt 20's
pricing copy will claim.

---

## Prompt 17 — Stock Page Depth

*Depends on: BUILD_PLAN Prompt 5, Prompt 16a (metrics).*

### 17a — Peer percentile bands (replaces the 6-Pillar Scorecard)

**Read C1 before building this.** No composite score, no 0–10, no
"Entry Point" rating.

Instead, for each key metric show where the company sits against its
sector peers as a *factual distribution statement*:

> ROCE 58.2% — higher than 82% of Information Technology peers
> (sector median 28.4%, n=14)

Render as a percentile bar. Every band states the peer set, the sample
size, and the period. This gives the same at-a-glance comparison the
scorecard was reaching for, while remaining a verifiable fact rather than
a verdict. Nothing aggregates into a single number.

### 17b — Rule-based factual observations (replaces "Pros & Cons")

Same mechanism as proposed, different framing. Emit *neutral factual
statements* with the triggering threshold shown inline, not green-tick
"Pros" and red-cross "Cons" — the colour and framing are what convert an
observation into a recommendation.

> • ROCE above 20% in each of the last 3 financial years (FY24, FY25, FY26)
> • Promoter holding 74.2%, of which 0% pledged
> • Revenue declined year-on-year in 2 of the last 3 years
> • Debt-to-equity 2.4 — above the Information Technology median of 0.3

Thresholds admin-configurable (Prompt 22) and displayed to the user.
Neutral typography, no green/red — those stay reserved for gain/loss per
the design system. Header states these are mechanical observations from
stored data, not analysis.

### 17c — Editable key metrics header

Default 8–10 ratios; "Edit" opens a picker over the full registry from
16a; preference persisted per user and honoured across sessions and
devices. Free tier gets the default set, Pro gets customisation — the
first natural, non-punitive tier boundary.

### 17d — Financial table enhancements

Compounded growth summary row (10Y/5Y/3Y/TTM CAGR — computed only for
periods that actually exist, labelled with real period count, never
extrapolated). Sparklines in row headers. Cells highlighted where YoY
change exceeds ±20%. Sticky first column on horizontal scroll. Mobile card
view toggle. `tabular-nums` everywhere (already a design system rule —
enforce it).

### 17e — Portfolio deltas

Asset allocation donut by sector and market-cap band; portfolio XIRR
displayed prominently; top gainers/losers within the portfolio; dividend
tracking auto-populated from `market_data.corporate_actions` with totals
per financial year. Keep the existing "not tax advice" disclaimer.

**Verify**: percentile bands recomputed by hand for TCS against its stored
sector peers match the UI exactly, including n. Factual observations
checked against 3 companies with known characteristics — one blue-chip,
one leveraged, one with pledged promoter holding. **Grep the entire diff
for any composite score, 0–10 scale, or buy/sell/hold language — any hit
is a failed prompt.** User A's metric selection persists and does not leak
to User B. CAGR row labels the true period count on a company with < 10Y
of stored data.

---

## Prompt 18 — Discovery, Home & UI Polish

*Depends on: BUILD_PLAN Prompts 6 and 8.*

- **Command palette (⌘K / Ctrl+K)** using `cmdk`: searches stocks, screens
  (preset + public), pages, and actions ("Compare stocks", "New screen").
  Arrow-key navigable, recent searches by default, replaces flat nav as the
  primary navigation affordance.
- **Treemap heatmap**: Nifty 100 weighted by market cap, sector-grouped,
  gradient from `--color-loss-strong` through `--color-heat-flat` to
  `--color-gain-strong` (tokens already exist), click-through to stock page.
- **Market Pulse tabs**: Trending / Price Shockers / Most Active NSE /
  Most Active BSE / 52W High-Low, each a compact table with a
  "Updated X minutes ago" freshness indicator. Backed by the existing
  `market_pulse` schema.
- **SIP & lumpsum calculator**: slider-driven, animated growth curve,
  pure frontend. Label clearly as an arithmetic projection at a
  user-chosen rate — not a forecast, not a return expectation.
- **Home layout order**: command palette → index ribbon → treemap →
  Market Pulse tabs → quick-screens grid with live match counts →
  upcoming results calendar → news → IPOs.
- **Skeleton loaders everywhere**, replacing spinners, mirroring final
  layout; numbers fade/count in; charts show a pulsing gradient.
- **Degraded states over error pages**: stale-cache banner with data age
  when the API fails; offline banner with cached data; partial stock pages
  naming which sections are unavailable rather than rendering blank.
- **Mobile**: bottom-sheet filter drawer on the screener, sticky bottom
  action bar on stock pages, card-view toggle on financial tables.

**Verify**: palette resolves a stock, a screen, and an action. Largest
market cap renders the largest tile. SIP output matches a hand-computed
compound-interest figure. Every loading state shows a skeleton — no
spinners remain. Every page renders at 375px with no horizontal overflow.

---

## Prompt 19 — Multi-Channel Alerts & Daily Digest

*Depends on: BUILD_PLAN Prompt 7, Prompt 16 (for screener-trigger alerts).
**This is the feature that justifies the price — build it before the
paywall, not after.***

WhatsApp open rates in India exceed 90% against roughly 15% for email.
This is the strongest single reason a user pays.

**Channels**: email (existing, free tier), in-app notification centre
(free), WhatsApp Business API via Interakt/Wati/Twilio with OTP-verified
number linking and pre-approved message templates (Pro), Telegram bot with
`/start` token linking (Pro), web push via the Prompt 12 service worker,
whose `push`/`notificationclick` listeners are already written and inert.

**Alert types**: price threshold; technical signal (RSI, SMA cross);
corporate action (N days before ex-dividend); **screener trigger** — "a new
stock entered my saved screen", which links Prompt 16's engine to
retention and is the standout feature; shareholding change beyond N%.

Message templates state a fact and never an instruction: "TCS crossed
above its 200-day SMA. Price ₹4,120.50 (+1.29%), volume 2.3× average." Not
"TCS is breaking out — consider entry."

**Daily pre-market digest** (08:30 IST, Pro): global cues, watchlist
overnight news, upcoming corporate actions for held/watched names, stocks
entering or leaving saved screens.

**Anti-spam is a correctness requirement, not a nicety**: per-alert
cooldown, dedup within a window, a hard daily per-user cap, and an
exponential backoff on a repeatedly-flapping condition. A volatile stock
crossing a threshold 50 times must produce one message, not fifty. The
existing "no compulsive-engagement patterns" rule from Prompt 7 still
binds — digests are scheduled and predictable, never engineered for
urgency.

**Watchlist**: configurable columns, multiple watchlists (1 free /
unlimited Pro), shareable link, 30-day sparkline per row.

**Verify**: a screener-trigger alert fires when a stock newly matches a
saved screen — with the DB before/after shown. 10 alerts across 3 channels
all deliver. **A 50-crossing flap produces ≤ 1 message** — this is the test
that matters most. Digest content correct for a user with 5 watchlist
stocks. Free-tier user gets an upgrade prompt, not a silent failure.

---

## Prompt 20 — Monetization: Razorpay, Tiers & Gating

*Depends on: Prompt 16 (Pro features exist), Prompt 19 (the killer
feature exists), Prompt 14 (production, for real webhooks).*

**Do not start this prompt until Prompt 16's metric count is known.** The
pricing page is written from the registry, not from an aspiration (C5).

**Schema** — new `payments` namespace, following existing conventions
(UUID PKs, timestamptz, Alembic migration, schema-qualified):
`payments.plans`, `payments.subscriptions`, `payments.invoices`,
`payments.webhook_events`. Add `subscription_tier` (enum: free/pro/trader,
default free) and `subscription_expires_at` to `users.accounts`.

**Razorpay Subscriptions API**: UPI AutoPay, cards, net banking, wallets.
Webhook handler verifying HMAC SHA256 signatures, handling
`subscription.activated` / `charged` / `cancelled` / `payment.failed`,
writing every event to `payments.webhook_events` for audit, and processing
**idempotently by event ID** — Razorpay retries, and a double-processed
`charged` event double-credits.

**Tiers** (final feature lists written against what actually shipped):

- **Free ₹0** — visual screener on the core metric set, standard financial
  history, 1 watchlist (20 stocks), 3 alerts, email only, EOD refresh,
  watermarked exports.
- **Pro ₹349/mo or ₹2,999/yr** — full metric registry, DSL mode, custom
  formulas, full history depth, unlimited watchlists and alerts,
  WhatsApp + Telegram, daily digest, screener-trigger alerts, clean
  exports, backtesting (Prompt 21), editable metric headers, ad-free.
- **Trader ₹999/mo or ₹9,999/yr** — everything in Pro, plus webhook
  alerts, rate-limited API access, multi-view dashboard, priority support.
  *Broker integration is listed only if Prompt 23 clears its legal gate.*

**GST**: Indian SaaS must charge 18% GST. Decide inclusive vs exclusive
*before* publishing a price, and generate GST-compliant invoices with GSTIN,
HSN/SAC code, and place of supply. Retrofitting this is painful.

**Gating**: a single reusable FastAPI dependency `require_tier("pro")`
checking tier *and* expiry — never copy-pasted per route. Frontend shows
Pro features blurred behind a lock rather than hiding them; people upgrade
for what they can see. 3-day grace after expiry for payment retry. 14-day
Pro trial, no card required.

**Billing management**: active subscription, next billing date, payment
history, cancel (effective end of period), reactivate within period, PDF
invoice download.

**Verify**: full lifecycle — free → trial → expiry → subscribe → use →
cancel → downgrade at period end. Tampered webhook signature rejected. The
*same* webhook event ID delivered twice performs one action. **Enumerate
every Pro/Trader endpoint and hit each one directly as a free user with a
raw HTTP client** — UI hiding is not gating. Expired user gets an upgrade
prompt, not a 500. An invoice PDF passes a CA's GST-format check.

---

## Prompt 21 — Historical Backtesting Engine

*Depends on: Prompt 16 (screens), BUILD_PLAN Prompt 3 (price history),
Prompt 20 (Pro gating). The strongest Pro retention feature.*

Answers: *"If I had run this screen quarterly for 5 years, bought matches
equally weighted, and rebalanced, what would returns have been?"*

**Before promising a benchmark, verify `market_data.index_history` is
actually populated** — the table exists; whether it has real data is a
separate question (C7). If empty, either backfill it within the IndianAPI
rules or ship without benchmark comparison and say so plainly.

**Inputs**: any saved screen; lookback 1/2/3/5Y; rebalance
monthly/quarterly/annually; notional amount; benchmark.

**Engine**: at each rebalance date run the screen against data *as of that
date* — a point-in-time query, not today's data filtered by date, which is
the classic look-ahead bug. Compute period returns from IndianAPI close
prices (never Bhavcopy close, per C7), handling splits/bonuses via the
existing adjustment work. Track cumulative NAV.

**Outputs**: NAV curve vs benchmark, CAGR, max drawdown, Sharpe, win rate,
holdings per period.

**Runs on cached/pre-computed data as a background job**, never live API
calls (Rule 5). Cache by `(screen_hash, params)`. Free tier views sample
backtests on preset screens; Pro runs custom ones.

**Disclaimers — visible on every result, not in fine print**: past
performance does not guarantee future results; EOD prices only, no
transaction costs, slippage, or market impact modelled; **survivorship
bias — the Nifty 100 constituent list changes and backtests against
today's list ignore companies that left the index**; hypothetical and
educational only, not investment advice.

Survivorship bias is the one most likely to make a strategy look good that
wasn't. `core.index_membership` exists — if it carries historical
membership, use it for point-in-time constituents and say so. If it only
holds current membership, say *that*, prominently.

**Verify**: an equal-weight all-Nifty-100 1Y backtest lands close to
actual index performance — divergence explained by equal vs cap weighting,
not by a bug. A screen matching 0 stocks in some period degrades gracefully.
Disclaimers present on every result. **Deliberately construct a look-ahead
case** (a stock that only passed the filter after a later restatement) and
confirm the engine excludes it. Free tier cannot create custom backtests.

---

## Prompt 22 — Admin & Revenue Operations

*Depends on: BUILD_PLAN Prompt 11 (existing admin), Prompts 19, 20.
Delta only — the ingestion/data-quality/audit-log dashboards already exist.*

- **Revenue**: MRR, ARR, subscribers by tier, churn, trial-conversion rate,
  LTV, failed-payment recovery rate.
- **Subscriptions**: searchable list by status; per-subscription payment
  history and plan changes; extend/credit/refund; **manual tier override**
  for partnerships and support, written to `ops.audit_log` (this is the
  most abusable admin power in the system — it must be logged and
  reviewable).
- **Webhook log viewer**: recent Razorpay events, processing status,
  failures, and manual replay for a failed event.
- **Alert ops**: delivery counts per channel per day, failed-delivery log
  with provider error, top triggering stocks/screens, and a **global alert
  kill switch** for a runaway condition.
- **Content management**: glossary and Learn article CRUD with preview, so
  content changes don't need a deploy. Threshold editor for Prompt 17b's
  factual-observation rules.
- **Community moderation**: review reported public screens, unpublish,
  and ban a user from publishing.

**Verify**: non-admin gets 403 on every admin route. Admin grants Pro;
that user immediately has Pro access. MRR hand-computed from test
subscriptions matches the dashboard. Every override, refund, and takedown
appears in `ops.audit_log` with actor, target, timestamp, and reason.

---

## Prompt 23 — Broker Integration ⚠️ CONDITIONAL

> **DO NOT START THIS PROMPT** until a securities lawyer has confirmed in
> writing that routing orders does not require SEBI registration that
> IndiScreener lacks, and that a "Buy" control adjacent to screener output
> is not a recommendation under applicable rules. See C2.
>
> Every prompt before this one earns revenue without it. This is upside,
> not a dependency. If the legal answer is unclear, **ship 14–22, launch,
> and revisit with revenue in hand and a lawyer on retainer.**

If and only if cleared:

Adapter-pattern integration (`BrokerAdapter` ABC with `place_order`,
`get_portfolio`, `get_positions`) for Zerodha Kite Connect, Upstox, and
Angel One SmartAPI. OAuth2 only — **no broker credential ever persisted**,
session token only, expiring. Mandatory confirmation modal before every
order showing stock, side, quantity, estimated price, and broker. Order
history read from the broker API, not stored. Read-only portfolio sync
into Prompt 17e's tracker. Equity delivery only — no margin, no F&O.

Referral and revenue-share arrangements disclosed in the Terms of Service.
Undisclosed affiliate relationships on a financial platform are a
regulatory problem, not a growth tactic.

**Verify**: sandbox order round-trips. Adding a fourth broker touches only
a new adapter file. Non-Trader tier blocked at the API, not just the UI.
**Grep the schema and logs for any persisted broker secret — any hit is a
critical failure.** Confirmation modal cannot be bypassed by any code path.

---

## Prompt 24 — Ruthless Audit & Verification

*Depends on: everything above. Same discipline as BUILD_PLAN Prompt 13 —
fresh audit, no reuse of prior findings, no credit for code that exists but
isn't wired into the real path, every verdict carrying file:line or command
output, anything unverifiable marked UNVERIFIED rather than guessed.*

Re-check the Prompt 13 set (compliance stripping, split adjustment,
cross-user isolation, XSS on Learn markdown, Redis cache wiring, job-lock
recovery) plus everything new:

- **Rule 8 sweep** — grep the full codebase and rendered output for any
  composite score, star rating, 0–10 scale, or buy/sell/hold language.
  Include OG images and meta descriptions (Prompt 15), alert copy
  (Prompt 19), and factual observations (Prompt 17b).
- **DSL parser** — re-run the fuzz corpus; confirm no `eval`/`exec` path
  reachable from any user input.
- **Revenue leakage** — enumerate every gated feature and attempt access
  as free, expired-Pro, and trial-expired users. Look specifically for any
  code path granting Pro without a tier check.
- **Webhook security** — confirm signature verification is enforced on the
  *production* endpoint, not only in tests.
- **Alert flood control** — simulate a flapping condition; confirm cooldown
  and cap hold under real load.
- **Backtest look-ahead and survivorship** — confirm point-in-time
  correctness with a constructed case.
- **SEO** — crawl for indexation, duplicate content without canonicals,
  and stale meta.
- **Design tokens** — grep for hardcoded hex, spacing, or font sizes
  outside the tokens file. Every page in both modes at 375px.
- **PII** — confirm data export produces a complete artifact and deletion
  scrubs PII across the new `payments` tables too.

Output: Executive Summary → Findings by Category (severity-tagged,
evidence-backed) → Prioritized Punch List. **Report only — no fixes in
this pass.**

---

## Part 5 — Blocked on a Human (not solvable by any prompt)

Ordered by how badly each can hurt, and when it is needed.

**Before charging anyone money (blocks Prompt 20)**
- Razorpay merchant account: KYC, business PAN, GST registration.
- GST decision: 18% inclusive or exclusive, and compliant invoice format.
- Terms of Service and Privacy Policy — real documents, drafted by a lawyer.
- Business registration and a working customer support channel.

**Before launch (blocks Prompt 14)**
- **SEBI Research Analyst determination.** The highest-stakes question.
  Adopting Rule 8 (no first-party ratings) is a deliberate risk reduction,
  but it is not a legal opinion and does not substitute for one. Get this
  answered before public launch, not after.
- IndianAPI commercial terms — confirm a paid public product is permitted
  under the current licence. A screener that cannot legally redistribute
  its data source has no business model.
- Trademark search on "IndiScreener" in India — do this *before* spending
  on branding or a domain.
- DPDP Act compliance beyond the schema-level scaffolding already built.

**Before the features that touch them**
- WhatsApp Business API approval — Meta business verification plus message
  template approval, realistically 2–4 weeks. **Start this during Prompt 15**
  so it isn't the thing blocking Prompt 19.
- Chartered Accountant review of the STCG/LTCG logic in the portfolio
  module against current tax law.
- Broker API agreements — Kite Connect is a paid subscription with app
  review; Upstox and Angel One have their own onboarding.

**Ongoing**
- Independent human security review of auth, the DSL parser, the query
  evaluator, payment webhooks, and admin tooling.
- Professional liability / E&O insurance, given the financial data domain.

---

## Part 6 — Suggested Sequencing

| Phase | Prompts | Outcome |
|---|---|---|
| **Ship** | 14 | Live, monitored, backed up. Legal items in flight. |
| **Compound** | 15 | Indexing starts. WhatsApp approval submitted in parallel. |
| **Deepen** | 16, 17, 18 | Product genuinely worth ₹349/mo. |
| **Hook** | 19 | The retention lever exists before the paywall does. |
| **Earn** | 20 | Billing on, against features that actually shipped. |
| **Retain** | 21, 22 | Backtesting for users, revenue ops for you. |
| **Optional** | 23 | Only if legal clears it. |
| **Prove** | 24 | Fresh ruthless audit. |

The pivot point is Prompt 20. Everything before it is investment;
everything after compounds on a paying base. Do not move Prompt 20 earlier
to reach revenue sooner — charging for features that don't exist yet is
how a launch becomes a refund queue.
