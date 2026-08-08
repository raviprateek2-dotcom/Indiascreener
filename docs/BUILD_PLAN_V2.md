# IndiScreener — Build Plan V2: Revenue & Growth Series (Prompts 14–25)

**Version 2.1** — adds execution rigor to V2: a production soak before
traffic, unit economics before the features that consume them, sliced
prompts, per-prompt success metrics and kill criteria, and explicit
parallelism.

**Supersedes**: nothing. This *continues* `docs/BUILD_PLAN.md` (Prompts
1–13), which is complete except Prompt 9. It replaces a proposed "Ultimate
Production Build Series (17 Prompts)" — see the Conflict Register for why
that series could not be used as written.

**Status**: Prompts 1–8, 10–13 are built, verified, and committed. Prompt 9
(Production Deployment) is the single unbuilt item and becomes Prompt 14.

---

## Part 1 — Why the 17-Prompt Series Was Rewritten

The proposal is strong on product vision and weak on codebase fit. It is
written as a *from-scratch* build ("Build from scratch the core
infrastructure…") for a codebase that is already ~95% built. Executed
literally it would rebuild working systems, create duplicate parallel
tables, and restyle every page for no user benefit.

More seriously, two of its prompts contradict a compliance posture this
project spent an entire prompt establishing.

### Conflict Register

#### C1 — CRITICAL: The 6-Pillar Scorecard reverses the project's core compliance decision

Proposed Prompt 5 asks for a computed **0–10 score per pillar**, including
an "Entry Point" score rating how good a moment it is to buy.

This is the exact category of content `CLAUDE.md` Rule 2 exists to remove.
The project deliberately field-strips these from IndianAPI before storage:

```
analystView, recosBar, riskMeter, overallRating, overall_rating,
shortTermTrends, short_term_trends, longTermTrends, long_term_trends
```

`docs/PROMPT3_DATA_DICTIONARY.md` records that three further endpoints were
added to the strip list in Aug 2026 *after real inspection found they
carried identical rating content under camelCase spellings*. Ten tests
enforce it. The Prompt 13 audit re-verified it end to end.

Building a first-party 0–10 rating after stripping the vendor's is worse
than not stripping at all: a vendor rating is attributable to the vendor;
"Entry Point: 8/10" on your stock page is IndiScreener's own opinion on
whether to buy. That is a research recommendation, and it collides with the
highest-stakes item on the proposal's own "Needs a Human" list.

**Resolution**: Prompt 18 builds *factual, non-scored* equivalents — peer
percentile bands and neutral rule-based observations. No composite score,
no 0–10, no "Entry Point". If a scored product is wanted later it goes
behind legal sign-off, not into a build prompt.

#### C2 — CRITICAL: Broker trade routing contradicts the same series' own Prompt 3

Proposed Prompt 3: *"Explicitly block any trading/execution endpoints… we
are purely a screener/analytics platform."* Proposed Prompt 13 then adds
"Buy via Zerodha" buttons on stock pages, screener results, and watchlists.

Routing orders — even to the user's own broker — moves the product from
*informational tool* to *order-flow intermediary*, changes the liability
and insurance profile, and interacts directly with the unresolved SEBI RA
question. A buy button next to a screener result is functionally a
recommendation regardless of the disclaimer beneath it.

**Resolution**: kept as Prompt 24, marked **CONDITIONAL — legal gate**.
Everything upstream earns revenue without it.

#### C3 — Design tokens are a full-system replacement, not an addition

| | Proposed | Actual (`frontend/src/app/globals.css`) |
|---|---|---|
| Accent | `#6366F1` indigo | `--color-accent: 240 180 41` (gold `#F0B429`) |
| Format | hex literals | space-separated RGB triplets (Tailwind opacity) |
| Display font | Plus Jakarta Sans | Fraunces |
| Body font | Inter | Inter ✓ (only match) |
| Mono | JetBrains Mono | not used |

The real system has a full light palette, `docs/DESIGN_SYSTEM.md`,
`lib/theme.ts`, `useThemeColors`, an ESLint rule that *fails the build on
any hardcoded hex*, and a PWA manifest colour. Adopting the proposed tokens
means restyling every Prompt 8 page and re-doing both visual passes.

**Resolution**: keep existing tokens. The proposed palette is not better,
only different. Genuinely useful items from that section (8pt grid,
`tabular-nums`, skeletons over spinners, mobile card view, sticky first
column) fold into Prompts 18–19.

#### C4 — Schema namespaces don't exist as written

| Proposed | Actual |
|---|---|
| `users.accounts` | `users.accounts` ✓ |
| `market.companies` | `core.companies` |
| `market.historical_prices` | `market_data.price_history` |
| `market.fundamentals` | `fundamentals.annual` / `.quarterly` |
| `payments.*` | **does not exist — genuinely greenfield** |

The proposal is also internally inconsistent: its Prompt 2 defines
`market.historical_prices` while its Prompt 12 reads
`market_data.price_history` (the real name). Following Prompt 2 literally
creates a duplicate, empty, parallel price table.

**Resolution**: all prompts below use real names. Real schemas: `core`,
`market_data`, `fundamentals`, `content`, `funds`, `market_pulse`, `users`,
`ops`. Monetization adds `payments`.

#### C5 — The Pro tier sells features that don't exist

Proposed Pro promises **"200+ filters including custom formulas"** and
**"10-year financial history"**.

Reality: `backend/app/services/screener/metrics.py` defines **24 metrics**
and 8 presets, not 12–15. History depth is bounded by what IndianAPI
actually returned — documented as verified in
`docs/PROMPT3_DATA_DICTIONARY.md` — not by a number chosen for a pricing
page. Charging ₹349/mo for filters that don't exist is a refund liability.

**Resolution**: Prompt 17 expands the registry *before* Prompt 21 turns on
billing, and tier copy is written from the registry's real count at that
time.

#### C6 — Ordering leaves the compounding asset until last

The proposal puts programmatic SEO at #15 of 17. SEO takes 3–6 months to
compound; shipping it last starts the clock last.

**Resolution**: SEO moves to Prompt 16 — but *after* a production soak
(Prompt 15), because driving search traffic to data that has never run
against production ingestion means your first impression at scale lands on
unvalidated numbers. Soak is calendar-blocked, not effort-blocked, so
Prompts 17–19 build in parallel with it.

#### C7 — The Bhavcopy exception is narrower than the prompts assume

`CLAUDE.md` permits NSE Bhavcopy **only** for OHLC (open/high/low), because
IndianAPI has no OHLC endpoint. Close and volume stay IndianAPI-only and
Bhavcopy must never overwrite them. Backtesting (Prompt 22) computes
returns from IndianAPI close, not Bhavcopy close.

Benchmark data may exist — `market_data.index_history` and
`core.index_membership` are real tables — but Prompt 22 must confirm they
are actually *populated* before promising benchmark comparison.

### What was kept

Roughly 70% of the proposal's *new* content carries forward unchanged:
multi-channel alerts as the monetization lever, Razorpay + UPI AutoPay, the
free/Pro/Trader ladder, 14-day trial, dual-mode screener, community
screens, command palette, treemap heatmap, SIP calculator, backtesting,
programmatic SEO, revenue dashboards, and the audit structure. What changed
is sequencing, compliance framing, and grounding every reference in names
that exist.

---

## Part 2 — Do Not Rebuild

Already built, verified, and committed. Do not re-run. Deltas extracted
into Prompts 14–25.

| Proposed | Maps to | Status |
|---|---|---|
| P1 Foundation | BUILD_PLAN P1 | Done. Docker profiles, CI, pre-commit live. |
| P2 Schema & Security | BUILD_PLAN P2 | Done, minus `payments.*` → Prompt 21. |
| P3 Ingestion | BUILD_PLAN P3 | Done + audited. Allowlist, budget governor, circuit breaker, atomic Lua locks. |
| P4 Screener | BUILD_PLAN P4 | Visual builder done; DSL + community + presets → Prompt 17. |
| P5 Company Page | BUILD_PLAN P5 | Done incl. DuPont, peers, shareholding, valuation history. Deltas → Prompt 18. |
| P6 Home/Discovery | BUILD_PLAN P6 | Done incl. funds + commodities. Deltas → Prompt 19. |
| P7 Watchlist/Alerts | BUILD_PLAN P7 | Email alerts done. Multi-channel → Prompt 20. |
| P8 Design System | BUILD_PLAN P8 | Done. Tokens, Learn layer, onboarding, hex lint. Deltas → Prompt 19. |
| P10 Deployment | BUILD_PLAN P9 | **Not done** → Prompt 14. |
| P11 Portfolio | BUILD_PLAN P10 | Done (FIFO, XIRR, STCG/LTCG). Deltas → Prompt 18. |
| P14 Admin | BUILD_PLAN P11 | Done. Revenue dashboards → Prompt 23. |
| P16 Analytics/PWA | BUILD_PLAN P12 | Done — Umami, PWA, perf budget, Locust. |
| P17 Audit | BUILD_PLAN P13 | Done; punch list cleared. Re-run as Prompt 25. |

---

## Part 3 — Working Agreements

Rules for running this series. They exist because a 12-prompt plan with no
gates becomes a wish list.

**Effort key**: **S** ≈ 1–3 days · **M** ≈ 1 week · **L** ≈ 2–3 weeks ·
**XL** = must be sliced before starting.

**The gate.** Do not start prompt N+1 until prompt N's Verify section
passes *with evidence* — real command output, a file:line reference, or a
real before/after value. This is the same "a claim of done requires
evidence" rule from `CLAUDE.md`, applied at prompt granularity. A prompt
that ends with "should work" is not finished.

**Slicing.** Any prompt marked L or XL is broken into named slices before a
line of code is written, each independently shippable and independently
verifiable. Precedent: BUILD_PLAN Prompt 8 was sliced A–D and is the
largest prompt in this project that landed cleanly. Prompts that were not
sliced are the ones that sprawled.

**The escape hatch.** Real builds discover the plan was wrong. When a
prompt reveals a false assumption — a metric that isn't derivable, an API
that doesn't return what was assumed, a feature users don't want — **stop
and amend this document before continuing**. Record what was assumed, what
was found, and what changed. Do not silently build around it; that is how
`docs/PROMPT3_DATA_DICTIONARY.md` came to exist and why it is the most
useful file in the repo.

**Success metric and kill criterion.** Every prompt below states one number
that means it worked and one condition that means stop. A prompt with no
measurable outcome is a hobby. If a kill criterion trips, the correct move
is to amend the plan, not to push through.

**Parallelism.** Prompt 15 is calendar-blocked (weeks of real ingestion and
real users), not effort-blocked. Prompts 17–19 build during it. The
sequencing table in Part 6 shows what overlaps.

---

## Part 4 — Context Anchor

Paste at the top of every prompt.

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
8. PROPOSED: No first-party investment ratings, scores, verdicts, or
   buy/sell/hold language. Factual and comparative statements only.
   (Not yet ratified into CLAUDE.md — confirm before relying on it.)

Working style: plan first, pause for review, then implement. A claim of
"done" requires evidence — real command output, file:line, or a real
before/after value. Append a session summary to PROJECT_STATUS.md.
If this prompt's assumptions turn out to be wrong, STOP and amend
docs/BUILD_PLAN_V2.md before continuing.
```

---

# Part 5 — The Revised Series

Sequencing: **ship → prove it works on real data → make it findable →
make it worth paying for → charge → deepen → audit.**

---

## Prompt 14 — Deployment · **SPLIT: 14A local-first, 14B public**

> **Amended (escape hatch, v2.2)**: v2.1 assumed a VPS from day one.
> Decision taken: **host locally for now.** That is a reasonable call and
> it has one large upside — the ingestion soak (15a) is the longest
> calendar-blocked item in the entire plan and **does not need a public
> server**. Starting that clock this week on a local machine is strictly
> better than waiting weeks for infrastructure. Split accordingly.

### Prompt 14A — Local Production Profile & Soak Readiness · **M**

*Depends on: BUILD_PLAN Prompt 1. **Start here. Unblocks Prompt 15a
immediately.***

**Success metric**: the production compose profile runs unattended on the
local machine for 7 days, ingesting real IndianAPI data on schedule, and a
backup taken on day 1 restores cleanly into a scratch database on day 2.
**Kill criterion**: if restore-from-backup fails, stop everything else
until it works. A system holding portfolio data without a tested restore
path is not something to build on.

Goal is *production-shaped*, not *publicly reachable*. Everything here
transfers unchanged to a VPS later — nothing is throwaway.

- **Run the prod profile locally**: `docker-compose.yml` (not `.dev.yml`),
  real build, no hot reload, restart policies on.
- **PgBouncer** in front of PostgreSQL — screener aggregation plus the arq
  worker will exhaust naive connection handling.
- **Redis AOF persistence** — `snapshot_cache` and the screener cache
  should survive restart rather than cold-starting into a thundering herd.
- **Umami** self-hosted in the same compose stack, then set
  `NEXT_PUBLIC_UMAMI_URL` / `NEXT_PUBLIC_UMAMI_SITE_ID`. Until these are
  set, all Prompt 12 analytics silently no-op.
- **Automated local backups on a schedule**, written to a *different
  physical disk or a cloud bucket* — "off-machine" is the point. A backup
  on the same disk as the database is not a backup.
- **Restore drill**: restore yesterday's dump into a scratch database and
  diff row counts. Automate it so it runs weekly and shouts on failure.
- **Real secrets handling** — `.env` permissioned, never committed, never
  logged. Same discipline as production, because these become production.
- **Soak instrumentation**: confirm `ops.job_runs`, `ops.data_quality_flags`
  and `ops.api_usage_log` populate, and that the Prompt 11 admin dashboard
  renders them. This is the entire observation surface for Prompt 15a.
- **Verify the Prompt 12 deferrals that a local prod build can settle**:
  real Core Web Vitals against a production build, Locust run for real p95
  and error-rate numbers, Umami events actually landing. PWA installability
  needs HTTPS — defer to 14B or use a tunnel.

**Local-hosting limits — be honest about these.** No public access, no
CA-issued TLS, no PWA install, no SEO, and no external beta users without
a tunnel. Home hosting is fine for soak and a tunnelled closed beta; it is
**not** viable for a paid product (uptime, ISP terms, power, physical
security, no static IP). 14B is required before Prompt 21 takes money.

**Verify**: 7 unattended days with the worker running to schedule. Machine
reboot recovers every container without manual intervention. **A backup
actually restored into a scratch DB** — taken is not tested. Locust
produces real numbers recorded against `docs/PERFORMANCE_BUDGET.md`. Admin
dashboard shows real job history.

### Prompt 14B — Public Deployment, Staging & CD · **L**

*Depends on: 14A. **Required before Prompt 16 (SEO) and Prompt 21
(payments). Optional before 15b if a tunnel is used instead.***

Carry forward BUILD_PLAN Prompt 9 in full: VPS hosting, domain + TLS with
automated renewal, reverse proxy terminating TLS and serving the Prompt 2
security headers at the edge, CDN for static assets, continuous deployment
from main with a working rollback path, off-machine backups, production
secrets management, server hardening (SSH key-only, firewall, unattended
security updates), external uptime monitoring alongside the existing Sentry.

**Staging environment.** There is currently no staging: only
`docker-compose.yml` and `docker-compose.dev.yml`, and one CI workflow.
Deploying a payments product straight to production from main is not
acceptable. Add a third compose profile and a CI path deploying main to
staging automatically and production on manual promotion. Staging gets its
own database, its own Razorpay **test** keys, and seeded data — never a
copy of production user data.

**Interim option for 15b**: a Cloudflare Tunnel (or Tailscale Funnel)
fronting the local 14A stack gives real TLS and a public hostname with no
VPS, no port forwarding, and no static IP. Good enough for a 10–20 person
closed beta. Not good enough to take payments on.

**Also**: font CDN cache headers for Fraunces + Inter; PWA installability
verified once real HTTPS exists.

**Verify**: merged PR → staging → promoted → production, observed end to
end. TLS valid, renewal mechanism confirmed. Backup restored from
off-machine storage. Simulated reboot recovers unattended. **Rollback
exercised for real**, not just documented.

---

## Prompt 15 — Production Soak, Closed Beta & Unit Economics · **S build / 3–4 weeks calendar**

*Depends on: Prompt 14A only — **15a does not need a public server.**
Calendar-blocked, not effort-blocked; Prompts 17–19 build during it. 15b
needs either 14B or a tunnel.*

This prompt is mostly waiting and watching, and it is the highest-value
prompt in the series. Every number that follows — pricing, alert caps,
tier boundaries — should come out of it rather than out of a guess.

**15a — Ingestion soak (3–4 weeks minimum).** Run real ingestion against
production IndianAPI across at least one earnings cycle and one
corporate-action event. Watch `ops.data_quality_flags`, `ops.job_runs`, and
`ops.api_usage_log` daily via the existing Prompt 11 admin dashboard.

What you are looking for: does the budget governor hold under real
cadence? Does the circuit breaker trip on real provider flakiness and
recover? Do split/bonus events actually adjust correctly *in production*,
not just in the test fixture? Do quarterly results land when expected? How
many companies produce quality flags in a normal week?

**15b — Closed beta (10–20 real users).** People who actually screen
Indian stocks. Not friends being polite — users who will abandon it if it
is bad. Instrument with the Prompt 12 Umami events already in place and
watch what they *do*, not what they say.

**15c — Willingness to pay.** Interview every beta user about price
directly. Also do a real competitive scan — Screener.in, Tickertape,
Trendlyne, Tijori current published pricing, gathered on the day, not from
memory. The proposal's ₹349/mo is inherited from a draft, not researched.
It may be right; it must be *checked* before Prompt 21 publishes it.

**15d — Unit economics model.** Required before Prompt 20, which builds
features that cost money per use. Produce a real spreadsheet:

| Cost line | Per what | Notes |
|---|---|---|
| IndianAPI subscription | month | fixed |
| WhatsApp Business API | **per message** | the one that scales with usage |
| Telegram | free | bot API |
| Razorpay | ~2% + GST | per transaction |
| GST | 18% | remitted, not revenue |
| VPS + backups + CDN | month | fixed |
| Kite Connect | month | only if Prompt 24 clears |

Then answer the question that determines the whole alert design: **at
₹349/mo, how many WhatsApp messages can one user receive before that user
is unprofitable?** If a heavy user triggers 100 alerts a month, WhatsApp
per-message cost may exceed contribution margin after GST and gateway fees.
That number sets the alert cap in Prompt 20 — a product decision that must
be made from arithmetic, not vibes.

**Success metric**: 4 weeks of ingestion with no unexplained data-quality
flag, plus ≥ 5 beta users who return in week 3 unprompted, plus a unit
economics model that yields a defensible price and a defensible alert cap.
**Kill criterion**: if beta users do not return in week 3, do not proceed
to SEO and monetization. Fix retention first — driving traffic to a product
people don't come back to converts spend into nothing.

**Verify**: soak log covering ≥ 1 earnings cycle with flags triaged.
Umami funnel showing real week-1 → week-3 return rate. A written pricing
decision citing the competitive scan and the beta interviews. Unit
economics model with a stated break-even alert volume per user.

---

## Prompt 16 — Programmatic SEO & Growth Engine · **M**

*Depends on: Prompt 15 (do not index a product you haven't validated).*

**Success metric**: 500+ pages indexed in Google Search Console within 8
weeks of submission, with non-zero impressions on long-tail stock queries.
**Kill criterion**: if pages are indexed but bounce rate exceeds ~85% at
week 8, the problem is the page, not the SEO — go back to Prompts 18–19.

Screener.in and Trendlyne dominate Indian stock search through pSEO. Your
stock pages already exist and are already SSR'd; this makes them findable.

**URL architecture** (migrating from `/company/[symbol]`):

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
`/learn/[slug]`, `/funds/[id]`. Breaking existing links to gain SEO is a
net loss.

**Rendering**: ISR for stock pages (4h), ISR for preset screener pages
(12h), static for Learn/glossary, ISR 30min for home.

**Metadata**: per-page title and description templated from real stored
values, Open Graph, JSON-LD (`Organization` per company, `BreadcrumbList`
per page). Auto-generated OG cards via `@vercel/og` or `satori`.

*Compliance*: OG cards and meta descriptions are marketing surfaces
carrying financial data. "TCS: PE 31.2, ROE 45.1%" is fine; "Top pick" or
"Strong Buy" is not. Rule 8 applies to metadata exactly as to pages.

**Sitemap** generated from the DB (not hardcoded), `robots.txt` allowing
crawl, submitted to Search Console. **Internal linking**: every stock page
links to sector, peers, and screens it currently matches; breadcrumbs
everywhere. **Sector pages** built from `core.companies.sector`.

**Verify**: Lighthouse SEO ≥ 90 on stock, home, screener pages. View source
confirms title/meta/JSON-LD. OG card renders in a real WhatsApp and
LinkedIn preview. Sitemap valid XML with every expected URL. **Every old
URL 301s** — test at least 5. Search Console shows submitted and indexed
counts, not just submitted.

---

## Prompt 17 — Screener Depth · **XL — SLICED**

*Depends on: BUILD_PLAN Prompt 4. **Prerequisite for Prompt 21** — Pro
cannot honestly be sold until at least Slices A and B land (C5).*

**Success metric**: registry ≥ 100 real metrics, and ≥ 30% of beta users
run at least one DSL query in their first week with it.
**Kill criterion**: if DSL usage stays under ~10% after two weeks, cut
Slice B from the Pro pitch and lead with alerts instead — do not price a
tier around a feature nobody uses.

This is four independent workstreams. Ship them separately.

### Slice A — Expand the metric registry (24 → 100+) · M

**Audit derivability first.** Only add metrics with a real backing column
or a deterministic formula over stored columns, checked against
`docs/PROMPT3_DATA_DICTIONARY.md`. A metric that requires data IndianAPI
does not return is not a metric — it is a support ticket.

Families: growth (revenue/profit/EPS CAGR at 1/3/5/10Y), margins (gross,
operating, EBITDA, net — level and trend), efficiency (inventory and
receivable days, cash conversion cycle, fixed-asset turnover), leverage
(interest coverage, net debt/EBITDA, current and quick ratio), returns
(ROA, ROIC), cash flow (OCF/net profit, FCF, FCF yield, capex intensity),
valuation (EV/EBITDA, EV/Sales, PEG, earnings yield, P/FCF, dividend yield,
payout ratio), technical (EMA 20/50/200, ATR, Bollinger position, ADX, OBV,
52W-high distance, volume ratio, volatility), ownership (pledge trend,
FII/DII deltas QoQ), and named academic composites (Piotroski F-Score,
Altman Z-Score, Graham number).

Piotroski and Altman are acceptable under Rule 8 — published, externally
defined, transparent inputs, not IndiScreener's opinion. Display as
"Piotroski F-Score: 7/9" with component breakdown and citation, never as
"Quality: 7/10".

Each metric needs a `MetricDef`, a glossary term (enforced by
`test_metrics_glossary_coverage.py`), and a unit test on the derivation.

*Slice A verify*: `/screener/metrics` returns the claimed count; every
metric has a glossary entry and a passing derivation test; spot-check five
against hand-computed values from stored data.

### Slice B — Advanced DSL mode · M

Parse `Market Capitalization > 5000 AND Stock PE < 25 AND Return on Equity > 15`.

**Rule 3 is absolute.** Implement as tokeniser → parser → AST → validator,
emitting the *same structured JSON* the visual builder produces, then reuse
the existing whitelisted evaluator untouched. No `eval`, no `exec`, no
regex-to-SQL, no string interpolation into a query. Unknown identifiers
rejected, nesting depth capped, parser fuzz-tested with a committed corpus.

Autocomplete suggests metric names, operators, and each metric's real
min/max from current data. **Bidirectional sync** visual ↔ DSL, lossless
for anything the visual builder can express; a DSL query too complex to
represent visually must say so rather than silently dropping conditions.

*Slice B verify*: adversarial inputs (`__import__`, `1;DROP TABLE`,
500-deep nesting, unicode homoglyph metric names) all rejected, fuzz corpus
committed. Three-filter round trip visual→DSL→visual is lossless.

### Slice C — Community screens · S

`users.screens` already has `is_preset` and `share_slug` — scaffolding
exists. Add public/private flag, description, usage counter, clone action,
and a discovery feed sortable by popularity and recency showing name,
description, creator handle, live match count, last updated.

Cloning copies to the cloner's account; the original is immutable to them.
Public screens are user-generated content on a SEBI-adjacent platform: add
a report mechanism and admin takedown (Prompt 23), and sanitise names and
descriptions through `app/services/sanitize.py` rather than rendering raw.

*Slice C verify*: User A publishes, User B clones and edits, A's original
is byte-identical. A script-tag screen name renders inert.

### Slice D — Presets 8 → 15, intelligent empty states · S

Value (Graham net-net, undervalued growth), quality (high ROCE low debt,
Piotroski > 7), momentum (golden crossover, RSI reversal, 52W breakout with
volume), income (dividend champions, high yield low payout), safety
(debt-free, promoter holding > 60% unpledged).

Empty state names *which specific filter* is most restrictive and offers a
loosened value. Live match count updates as each filter changes.

*Slice D verify*: each new preset returns a plausible non-empty result set
against production data; empty state correctly identifies the binding
filter in a constructed over-constrained query.

---

## Prompt 18 — Stock Page Depth · **L**

*Depends on: BUILD_PLAN Prompt 5, Prompt 17 Slice A.*

**Success metric**: median time-on-page for `/stocks/*` rises measurably
against the Prompt 15 baseline.
**Kill criterion**: any first-party score, 0–10 scale, or buy/sell/hold
phrasing reaching a rendered page — treat as a build failure, not a nit.

### 18a — Peer percentile bands (replaces the 6-Pillar Scorecard)

**Read C1 first.** No composite score, no 0–10, no "Entry Point".

For each key metric, state where the company sits against sector peers as a
*factual distribution*:

> ROCE 58.2% — higher than 82% of Information Technology peers
> (sector median 28.4%, n=14)

Render as a percentile bar. Every band states peer set, sample size, and
period. Same at-a-glance comparison the scorecard reached for, but a
verifiable fact rather than a verdict. Nothing aggregates to one number.

### 18b — Rule-based factual observations (replaces "Pros & Cons")

Same mechanism, different framing. Emit *neutral factual statements* with
the triggering threshold inline — not green-tick "Pros" and red-cross
"Cons", because the colour and framing are what turn an observation into a
recommendation.

> • ROCE above 20% in each of the last 3 financial years (FY24, FY25, FY26)
> • Promoter holding 74.2%, of which 0% pledged
> • Revenue declined year-on-year in 2 of the last 3 years
> • Debt-to-equity 2.4 — above the Information Technology median of 0.3

Thresholds admin-configurable (Prompt 23) and shown to the user. Neutral
typography, no green/red — those stay reserved for gain/loss. Header states
these are mechanical observations from stored data, not analysis.

### 18c — Editable key metrics header

Default 8–10 ratios; "Edit" opens a picker over the Slice A registry;
preference persisted per user across sessions and devices. Free tier gets
the default set, Pro gets customisation — the first natural, non-punitive
tier boundary.

### 18d — Financial table enhancements

Compounded growth row (10Y/5Y/3Y/TTM CAGR — computed only for periods that
exist, labelled with real period count, never extrapolated). Sparklines in
row headers. Cells highlighted where YoY change exceeds ±20%. Sticky first
column on horizontal scroll. Mobile card view toggle. `tabular-nums`
enforced.

### 18e — Portfolio deltas

Allocation donut by sector and market-cap band; XIRR displayed
prominently; top gainers/losers within the portfolio; dividend tracking
auto-populated from `market_data.corporate_actions` with per-FY totals.
Keep the existing "not tax advice" disclaimer.

**Verify**: percentile bands recomputed by hand for TCS against stored
sector peers match the UI exactly, including n. Observations checked
against three companies with known characteristics — blue-chip, leveraged,
pledged-promoter. **Grep the full diff for composite scores, 0–10 scales,
or buy/sell/hold language — any hit fails the prompt.** User A's metric
selection persists and does not leak to User B. CAGR row labels the true
period count on a company with < 10Y of stored data.

---

## Prompt 19 — Discovery, Home, UI Polish & Accessibility · **M**

*Depends on: BUILD_PLAN Prompts 6 and 8.*

**Success metric**: command palette becomes the primary navigation path
(> 30% of sessions use it), and an automated axe scan reports zero
critical violations.
**Kill criterion**: none — this is polish; descope freely if Prompt 15's
beta signal points elsewhere.

- **Command palette (⌘K)** using `cmdk`: stocks, screens (preset +
  public), pages, actions. Arrow-key navigable, recent searches by default,
  replaces flat nav as primary navigation.
- **Treemap heatmap**: Nifty 100 weighted by market cap, sector-grouped,
  gradient from `--color-loss-strong` through `--color-heat-flat` to
  `--color-gain-strong` (tokens exist), click-through to stock page.
- **Market Pulse tabs**: Trending / Price Shockers / Most Active NSE /
  Most Active BSE / 52W High-Low, each with a freshness indicator. Backed
  by the existing `market_pulse` schema.
- **SIP & lumpsum calculator**: slider-driven, animated growth curve, pure
  frontend. Labelled as arithmetic projection at a user-chosen rate — not a
  forecast, not a return expectation.
- **Home order**: palette → index ribbon → treemap → Market Pulse →
  quick-screens grid with live match counts → results calendar → news → IPOs.
- **Skeleton loaders everywhere**, replacing spinners, mirroring final
  layout; numbers fade in; charts show a pulsing gradient.
- **Degraded states over error pages**: stale-cache banner with data age;
  offline banner; partial stock pages naming unavailable sections rather
  than rendering blank.
- **Mobile**: bottom-sheet filter drawer on the screener, sticky bottom
  action bar on stock pages, card-view toggle on financial tables.

**Accessibility — currently an untested gap.** 35 of 49 components carry
aria attributes, but there is **no automated a11y testing anywhere** in the
frontend. Add `axe-core` via `vitest-axe` to the existing Vitest setup,
wire a scan into CI, and fix to WCAG 2.1 AA: colour contrast in *both*
themes (the gold accent on light backgrounds is the likely failure),
keyboard reachability of the palette, treemap, and bottom sheets, focus
management in modals and drawers, and a non-colour cue on every gain/loss
indicator. Treemap and heatmap need a text alternative — colour-only data
encoding fails AA.

**Verify**: palette resolves a stock, a screen, and an action. Largest
market cap renders the largest tile. SIP output matches a hand-computed
compound-interest figure. No spinners remain. Every page renders at 375px
with no horizontal overflow. **axe reports zero critical violations in
both themes, enforced in CI.**

---

## Prompt 20 — Multi-Channel Alerts & Daily Digest · **L**

*Depends on: BUILD_PLAN Prompt 7, Prompt 17 (screener-trigger alerts), and
**Prompt 15d's unit economics — the alert cap is an arithmetic output, not
a product guess.***

**This is the feature that justifies the price. Build it before the
paywall, not after.**

**Success metric**: ≥ 40% of beta users enable at least one non-email
channel, and alert-enabled users show higher week-4 retention than
alert-less users.
**Kill criterion**: if per-user WhatsApp cost exceeds the contribution
margin from 15d at realistic volumes, cap harder or make WhatsApp
Trader-tier only. Do not ship a loss-making channel.

WhatsApp open rates in India exceed 90% against roughly 15% for email.
This is the strongest single reason a user pays.

**Channels**: email (existing, free), in-app notification centre (free),
WhatsApp Business API via Interakt/Wati/Twilio with OTP-verified number
linking and pre-approved templates (Pro), Telegram bot with `/start` token
linking (Pro), web push via the Prompt 12 service worker whose
`push`/`notificationclick` listeners are already written and inert.

**Alert types**: price threshold; technical signal (RSI, SMA cross);
corporate action (N days before ex-dividend); **screener trigger** — "a new
stock entered my saved screen", which links Prompt 17's engine to retention
and is the standout feature; shareholding change beyond N%.

Templates state a fact, never an instruction: "TCS crossed above its
200-day SMA. Price ₹4,120.50 (+1.29%), volume 2.3× average." Not "TCS is
breaking out — consider entry."

**Daily pre-market digest** (08:30 IST, Pro): global cues, watchlist
overnight news, upcoming corporate actions for held and watched names,
stocks entering or leaving saved screens.

**Anti-spam is correctness, not polish**: per-alert cooldown, dedup within
a window, a hard daily per-user cap **set from 15d**, and exponential
backoff on a flapping condition. A volatile stock crossing a threshold 50
times produces one message, not fifty. Prompt 7's "no compulsive-engagement
patterns" rule still binds — digests are scheduled and predictable, never
engineered for urgency.

**Watchlist**: configurable columns, multiple watchlists (1 free /
unlimited Pro), shareable link, 30-day sparkline per row.

**Verify**: screener-trigger alert fires when a stock newly matches a saved
screen, with DB before/after shown. 10 alerts across 3 channels all
deliver. **A 50-crossing flap produces ≤ 1 message** — the test that
matters most. Digest correct for a user with 5 watchlist stocks. Free-tier
user gets an upgrade prompt, not a silent failure. **Measured per-user
monthly channel cost is under the 15d break-even.**

---

## Prompt 21 — Monetization: Razorpay, Tiers & Gating · **L**

*Depends on: Prompt 17 (Pro features exist), Prompt 20 (the hook exists),
Prompt 14 (production, for real webhooks), Prompt 15c–d (price and cost
model). **Do not start until Prompt 17's real metric count is known** (C5).*

**Success metric**: ≥ 5% free→paid conversion within 60 days of launch, and
zero revenue-leakage findings in Prompt 25's audit.
**Kill criterion**: if trial→paid conversion is under ~2% after 100 trials,
stop and fix the product or the price — do not paper over it with more
upgrade prompts.

**Schema** — new `payments` namespace following existing conventions (UUID
PKs, timestamptz, Alembic migration, schema-qualified): `payments.plans`,
`.subscriptions`, `.invoices`, `.webhook_events`. Add `subscription_tier`
(enum free/pro/trader, default free) and `subscription_expires_at` to
`users.accounts`.

**Razorpay Subscriptions**: UPI AutoPay, cards, net banking, wallets.
Webhook handler verifying HMAC SHA256, handling `subscription.activated` /
`.charged` / `.cancelled` / `payment.failed`, writing every event to
`payments.webhook_events`, and processing **idempotently by event ID** —
Razorpay retries, and a double-processed `charged` double-credits.

**Tiers** — final feature lists written against what actually shipped, and
prices set by Prompt 15c, not inherited from a draft:

- **Free ₹0** — visual screener on the core metric set, standard history,
  1 watchlist (20 stocks), 3 alerts, email only, EOD refresh, watermarked
  exports.
- **Pro** — full registry, DSL mode, full history depth, unlimited
  watchlists and alerts (to the 15d cap), WhatsApp + Telegram, daily
  digest, screener-trigger alerts, clean exports, backtesting (Prompt 22),
  editable metric headers, ad-free.
- **Trader** — everything in Pro, plus webhook alerts, rate-limited API
  access, multi-view dashboard, priority support. *Broker integration
  listed only if Prompt 24 clears its legal gate.*

**GST**: Indian SaaS charges 18%. Decide inclusive vs exclusive *before*
publishing a price; generate compliant invoices with GSTIN, HSN/SAC, and
place of supply. Retrofitting this is painful.

**Gating**: one reusable FastAPI dependency `require_tier("pro")` checking
tier *and* expiry — never copy-pasted per route. Frontend shows Pro
features blurred behind a lock rather than hiding them; people upgrade for
what they can see. 3-day grace after expiry for payment retry. 14-day trial,
no card.

**Feature flags and staged rollout — there is no flag infrastructure
today.** Do not flip billing on for everyone at once. Add a minimal
server-side flag (a `users.accounts` column or a small `ops.feature_flags`
table is sufficient — no third-party service needed) so payments can be
enabled for an allowlist, then a percentage, then everyone, and **disabled
in seconds without a deploy** if webhooks misbehave. A payments bug you can
only fix by shipping is a payments bug that stays live for twenty minutes.

**Trial abuse**: decide the policy before launch — one trial per verified
email is the floor; consider per-phone or per-payment-method for a second
trial. Cheap now, expensive retrofitted.

**Billing management**: active subscription, next billing date, payment
history, cancel (end of period), reactivate within period, PDF invoice.

**Verify**: full lifecycle — free → trial → expiry → subscribe → use →
cancel → downgrade at period end. Tampered signature rejected. The *same*
event ID delivered twice performs one action. **Enumerate every Pro/Trader
endpoint and hit each directly as a free user with a raw HTTP client** — UI
hiding is not gating. Expired user gets an upgrade prompt, not a 500.
Invoice PDF passes a CA's GST-format check. **Kill switch disables payments
without a deploy** — exercised for real.

---

## Prompt 22 — Historical Backtesting Engine · **L**

*Depends on: Prompt 17 (screens), BUILD_PLAN Prompt 3 (price history),
Prompt 21 (Pro gating). The strongest Pro retention feature.*

**Success metric**: ≥ 25% of Pro users run at least one backtest in their
first month.
**Kill criterion**: if `market_data.index_history` proves unpopulated and
cannot be backfilled within the IndianAPI rules, ship without benchmark
comparison and say so — do not fabricate a benchmark.

Answers: *"If I had run this screen quarterly for 5 years, bought matches
equally weighted, and rebalanced, what would returns have been?"*

**Verify `market_data.index_history` is actually populated first** — the
table exists; whether it holds real data is a separate question (C7).

**Inputs**: any saved screen; lookback 1/2/3/5Y; rebalance
monthly/quarterly/annually; notional; benchmark.

**Engine**: at each rebalance date run the screen against data *as of that
date* — a point-in-time query, not today's data filtered by date, which is
the classic look-ahead bug. Compute returns from IndianAPI close (never
Bhavcopy close, per C7), handling splits and bonuses via existing
adjustment work. Track cumulative NAV.

**Outputs**: NAV curve vs benchmark, CAGR, max drawdown, Sharpe, win rate,
holdings per period.

**Runs on cached data as a background job**, never live API calls (Rule 5).
Cache by `(screen_hash, params)`. Free tier views sample backtests on
preset screens; Pro runs custom ones.

**Disclaimers — on every result, not in fine print**: past performance does
not guarantee future results; EOD prices only, no transaction costs,
slippage, or market impact modelled; **survivorship bias — the Nifty 100
constituent list changes, and backtests against today's list ignore
companies that left**; hypothetical and educational only.

Survivorship bias is most likely to make a bad strategy look good.
`core.index_membership` exists — if it carries historical membership, use
it for point-in-time constituents and say so. If it holds only current
membership, say *that*, prominently.

**Verify**: equal-weight all-Nifty-100 1Y backtest lands close to actual
index performance, divergence explained by equal vs cap weighting rather
than a bug. A screen matching 0 stocks in some period degrades gracefully.
Disclaimers on every result. **Deliberately construct a look-ahead case** —
a stock that only passed the filter after a later restatement — and confirm
the engine excludes it. Free tier cannot create custom backtests.

---

## Prompt 23 — Admin & Revenue Operations · **M**

*Depends on: BUILD_PLAN Prompt 11, Prompts 20–21. Delta only — ingestion,
data-quality, and audit-log dashboards already exist.*

**Success metric**: MRR, churn, and trial conversion are visible without
running a SQL query.
**Kill criterion**: none — but a manual tier override that isn't logged is
a critical defect, not a missing nice-to-have.

- **Revenue**: MRR, ARR, subscribers by tier, churn, trial conversion, LTV,
  failed-payment recovery rate.
- **Subscriptions**: searchable by status; per-subscription payment history
  and plan changes; extend/credit/refund; **manual tier override** written
  to `ops.audit_log` — the most abusable power in the system.
- **Webhook log viewer**: recent Razorpay events, processing status,
  failures, and manual replay of a failed event.
- **Alert ops**: delivery counts per channel per day, failed-delivery log
  with provider error, top triggering stocks and screens, **per-channel
  spend against the 15d model**, and a **global alert kill switch**.
- **Content management**: glossary and Learn article CRUD with preview, so
  content changes don't need a deploy. Threshold editor for 18b's
  observation rules.
- **Community moderation**: review reported public screens, unpublish, ban
  a user from publishing.

**Verify**: non-admin gets 403 on every admin route. Admin grants Pro; that
user immediately has Pro access. MRR hand-computed from test subscriptions
matches the dashboard. Every override, refund, and takedown appears in
`ops.audit_log` with actor, target, timestamp, and reason.

---

## Prompt 24 — Broker Integration ⚠️ CONDITIONAL · **L**

> **DO NOT START** until a securities lawyer confirms in writing that
> routing orders does not require SEBI registration IndiScreener lacks, and
> that a "Buy" control adjacent to screener output is not a recommendation
> under applicable rules. See C2.
>
> Every prompt before this earns revenue without it. This is upside, not a
> dependency. If the legal answer is unclear, **ship 14–23, launch, and
> revisit with revenue in hand and a lawyer on retainer.**

**Success metric**: referral revenue exceeds Kite Connect subscription cost
within 3 months.
**Kill criterion**: any broker credential found persisted, or any order
path that bypasses the confirmation modal — stop and remove the feature.

If and only if cleared: adapter-pattern integration (`BrokerAdapter` ABC
with `place_order`, `get_portfolio`, `get_positions`) for Zerodha Kite
Connect, Upstox, Angel One SmartAPI. OAuth2 only — **no broker credential
ever persisted**, session token only, expiring. Mandatory confirmation
modal before every order showing stock, side, quantity, estimated price,
broker. Order history read from the broker API, not stored. Read-only
portfolio sync into 18e. Equity delivery only — no margin, no F&O.

Referral and revenue-share arrangements disclosed in the Terms of Service.
Undisclosed affiliate relationships on a financial platform are a
regulatory problem, not a growth tactic.

**Verify**: sandbox order round-trips. A fourth broker touches only a new
adapter file. Non-Trader tier blocked at the API, not just the UI. **Grep
schema and logs for any persisted broker secret — any hit is critical.**
Confirmation modal cannot be bypassed by any code path.

---

## Prompt 25 — Ruthless Audit & Verification · **M**

*Depends on: everything above. Same discipline as BUILD_PLAN Prompt 13 —
fresh audit, no reuse of prior findings, no credit for code that exists but
isn't wired into the real path, every verdict carrying file:line or command
output, anything unverifiable marked UNVERIFIED rather than guessed.*

Re-check the Prompt 13 set (compliance stripping, split adjustment,
cross-user isolation, XSS on Learn markdown, Redis cache wiring, job-lock
recovery) plus everything new:

- **Rule 8 sweep** — grep codebase and rendered output for any composite
  score, star rating, 0–10 scale, or buy/sell/hold language. Include OG
  images and meta descriptions (16), alert copy (20), and factual
  observations (18b).
- **DSL parser** — re-run the fuzz corpus; confirm no `eval`/`exec` path is
  reachable from user input.
- **Revenue leakage** — enumerate every gated feature; attempt access as
  free, expired-Pro, and trial-expired users. Look for any path granting
  Pro without a tier check.
- **Webhook security** — signature verification enforced on the
  *production* endpoint, not only in tests.
- **Alert flood control** — simulate a flapping condition under real load.
- **Backtest look-ahead and survivorship** — point-in-time correctness with
  a constructed case.
- **Feature flags** — confirm the payments kill switch works in production.
- **SEO** — crawl for indexation, duplicate content without canonicals,
  stale meta.
- **Design tokens** — grep for hardcoded hex, spacing, or font sizes
  outside the tokens file. Every page, both modes, 375px.
- **Accessibility** — full axe pass plus manual keyboard-only traversal of
  the primary flows.
- **PII** — data export produces a complete artifact and deletion scrubs
  PII across the new `payments` tables too.

Output: Executive Summary → Findings by Category (severity-tagged,
evidence-backed) → Prioritized Punch List. **Report only — no fixes.**

---

## Part 6 — Sequencing & Parallelism

Prompt 15 is calendar-blocked. Building 17–19 during its soak window is the
difference between a 6-month plan and a 9-month one.

```
Week 1-2   14A ████ local prod profile + backups + restore drill
Month 1-2  15a ░░░░░░░░░░░░░░░░░░ ingestion soak    (calendar, LOCAL — starts now)
               17 ████████████ screener A→B→C→D     (parallel)
Month 2-3      18 ██████████ stock page depth       (parallel)
               19 ██████ discovery + a11y           (parallel)
Month 3    14B ██████ public deploy + staging + CD
           15b ░░░░░░ closed beta + economics       (needs 14B or a tunnel)
Month 4     16 ██████ SEO ─── indexing clock starts
            20 ██████████ alerts
Month 5     21 ██████████ monetization ◄── REVENUE STARTS (needs 14B)
Month 6     22 ██████████ backtesting
            23 ██████ revenue ops
Month 7     24 ░░ broker (only if legal clears)
            25 ██████ audit
```

The soak clock starts in week 1 on local hardware instead of month 3 on a
VPS. That is the single biggest schedule win available, and it is why 14
was split.

| Phase | Prompts | Outcome |
|---|---|---|
| **Ship (local)** | 14A | Production-shaped, restorable, soak-ready. Clock starts. |
| **Ship (public)** | 14B | Reachable, staged, CD, TLS. Required before 16 and 21. |
| **Prove** | 15 | Real data validated, real users retained, real price, real costs. |
| **Deepen** | 17, 18, 19 | Product genuinely worth paying for. Builds during soak. |
| **Compound** | 16 | Indexing clock starts on a validated product. |
| **Hook** | 20 | Retention lever exists before the paywall does. |
| **Earn** | 21 | Billing on, against features that shipped, at a researched price. |
| **Retain** | 22, 23 | Backtesting for users, revenue ops for you. |
| **Optional** | 24 | Only if legal clears. |
| **Prove again** | 25 | Fresh ruthless audit. |

The pivot is Prompt 21. Everything before is investment; everything after
compounds on a paying base. Do not move 21 earlier to reach revenue sooner
— charging for features that don't exist is how a launch becomes a refund
queue.

**Start WhatsApp Business API verification during Prompt 16.** Meta
verification plus template approval realistically takes 2–4 weeks; it
should not be the thing blocking Prompt 20.

---

## Part 7 — Blocked on a Human

Ordered by how badly each can hurt, and when it is needed.

**Before charging anyone (blocks Prompt 21)**
- Razorpay merchant account: KYC, business PAN, GST registration.
- GST decision: 18% inclusive or exclusive, and compliant invoice format.
- Terms of Service and Privacy Policy — real documents, drafted by a lawyer.
- Business registration and a working customer support channel.

**Before public launch (blocks Prompt 16 traffic, not Prompt 14 itself)**
- **SEBI Research Analyst determination.** The highest-stakes question.
  Adopting Rule 8 is deliberate risk reduction but is *not* a legal opinion
  and does not substitute for one.
- IndianAPI commercial terms — confirm a paid public product is permitted
  under the current licence. A screener that cannot legally redistribute
  its data source has no business model.
- Trademark search on "IndiScreener" in India — before spending on branding.
- DPDP Act compliance beyond the schema-level scaffolding already built.

**Before the features that touch them**
- WhatsApp Business API approval — start during Prompt 16 (see above).
- Chartered Accountant review of STCG/LTCG logic against current tax law.
- Broker API agreements — Kite Connect is paid with app review; Upstox and
  Angel One have their own onboarding.

**Ongoing**
- Independent human security review of auth, the DSL parser, the query
  evaluator, payment webhooks, and admin tooling.
- Professional liability / E&O insurance, given the financial data domain.

---

## Part 8 — Change Log

**v2.2** — Escape hatch invoked: hosting decision changed to local-first.
Split Prompt 14 into **14A (local production profile, soak-ready)** and
**14B (public deployment, staging, CD)**. Key consequence: Prompt 15a's
ingestion soak — the longest calendar-blocked item in the plan — needs no
public server and can start immediately on local hardware, moving the
soak clock from month 3 to week 1. Documented local-hosting limits
honestly, and named Cloudflare Tunnel as an interim path to a closed beta
without a VPS. 14B remains mandatory before Prompt 16 (SEO) and Prompt 21
(payments).

**v2.1** — Added Prompt 15 (production soak, closed beta, unit economics,
pricing validation) and made the calendar/effort distinction explicit;
sliced Prompt 17 into A–D; added per-prompt success metrics, kill criteria,
and effort sizing; added staging environment and rollback exercise to
Prompt 14; added feature flags, staged rollout, and trial-abuse policy to
Prompt 21; added automated accessibility testing to Prompt 19 (no a11y
testing exists today); added the Working Agreements section (gate, slicing,
escape hatch); added the parallelism map. Renumbered 15–24 → 16–25.

**v2.0** — Initial rewrite of the proposed 17-prompt series against the
real codebase. Conflict Register C1–C7.
