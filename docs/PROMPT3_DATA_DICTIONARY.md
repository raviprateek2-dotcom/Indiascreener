# Prompt 3 — IndianAPI Data Dictionary (real, verified responses)

Built from 21 live calls against `https://stock.indianapi.in` using the
subscribed key, made 2026-08-03. Raw responses are saved at
`backend/scripts/output/prompt3_raw_responses.json` and
`backend/scripts/output/prompt3_split_followup.json` for re-inspection.
`/stock_forecasts` and `/stock_target_price` were never called (CLAUDE.md
rule 1).

## Headline finding: split/bonus adjustment

**`/historical_data` returns split- and bonus-adjusted prices, not raw
exchange prices.** Evidence:

- BAJFINANCE did a real 1:2 stock split around June 28, 2023. The weekly
  price series shows no discontinuity across that date — `2023-06-23:
  698.97` → `2023-06-30: 716.06` → `2023-07-07: 762.24`, a smooth
  progression. A raw series would show the price roughly halve between
  those two points.
- INFY had a 1:1 bonus in September 2018. Same check, same result — no
  jump across `2018-09-14` → `2018-09-28`.
- The `period=max` BAJFINANCE series starts 2005-04-01 at **₹1.51**. That
  number only makes sense as a price retroactively adjusted for every
  split/bonus since 2005 — BAJFINANCE never traded at that level in
  nominal terms. This confirms the adjustment is cumulative across the
  full history, not just a one-off correction.

**Implication for ingestion:** store `/historical_data` prices as-is
(already adjusted) and do not apply any further split adjustment in our
own pipeline — doing so would double-adjust. Corporate action *events*
(the actual split/bonus dates and ratios) should still be ingested
separately from `stockCorporateActionData` for display and for any
event-driven logic (e.g. "flag recent corporate actions"), just not for
price adjustment.

## Auth & base URL (determined empirically, not assumed)

- Base URL: `https://stock.indianapi.in` (free/hobby tier)
- Header: `X-Api-Key: <key>` — confirmed by probing 3 candidate header
  names against `/trending`; this was the only one that returned 200.

## Per-endpoint field dictionary

### `/stock` (per-company, live)

Real top-level keys: `companyName`, `industry`, `companyProfile`,
`currentPrice`, `stockTechnicalData`, `percentChange`, `yearHigh`,
`yearLow`, `financials`, `keyMetrics`, `futureExpiryDates`,
`futureOverviewData`, `initialStockFinancialData`, `analystView`,
`recosBar`, `riskMeter`, `shareholding`, `stockCorporateActionData`,
`stockDetailsReusableData`, `stockFinancialData`, `recentNews`.

CLAUDE.md rule 2 names `analystView`, `recosBar`, `riskMeter`,
`futureExpiryDates`, `futureOverviewData` for exclusion — all five
confirmed present in the real response, so the rule targets real fields
correctly.

**New finding beyond CLAUDE.md's explicit list:** analyst-opinion-style
data also appears nested, not just at the excluded top-level keys:

- `companyProfile.peerCompanyList[].overallRating` (e.g. `"Bearish"`)
- `stockDetailsReusableData.stockAnalyst` (same shape as `recosBar`)
- `stockDetailsReusableData.averageRating` (e.g. `"Strong Buy"`)
- `stockDetailsReusableData.peerCompanyList[].overallRating`

None of these are named in CLAUDE.md rule 2 because they weren't visible
without a real call. Since the parser will be a strict allowlist (per
rule 2's "parse only named allowed fields"), building the internal model
field-by-field from `companyProfile` and `stockDetailsReusableData`
rather than copying those sub-objects wholesale naturally excludes them —
flagging here so it's a deliberate exclusion, not an accident.

Fields worth keeping, mapped to internal model areas:

| Source field | → | Internal model |
|---|---|---|
| `companyName`, `industry`, `companyProfile.companyDescription`, `.isInId`, `.exchangeCodeBse`, `.exchangeCodeNse` | → | `core.companies` |
| `currentPrice.{BSE,NSE}`, `percentChange`, `yearHigh`, `yearLow` | → | `market_data` live quote |
| `stockTechnicalData` (DMA points) | → | `market_data` technicals |
| `financials.stockFinancialMap.{CAS,BAL,INC}` (cash flow / balance sheet / income statement) | → | `fundamentals` |
| `keyMetrics.*` (margins, valuation, growth, per-share, mgmt effectiveness) | → | `fundamentals` ratios |
| `shareholding[].{categoryName,categories[].{holdingDate,percentage}}` | → | `fundamentals` shareholding pattern |
| `stockCorporateActionData.{bonus,dividend,rights,splits,annualGeneralMeeting,boardMeetings}` | → | `content`/`ops` corporate actions (event log, not price adjustment — see headline finding) |
| `recentNews[]` | → | `content` news — this is the *only* source of news; there is no separate `/news` endpoint, so "daily news per company" cadence in BUILD_PLAN means re-pulling `/stock` and diffing `recentNews`, not a distinct call |

Note: `financials` and `stockFinancialData` are duplicates of each other
in the real response (identical structure and content) — an API quirk,
not something to model twice.

### `/industry_search`

Real keys: `id`, `commonName`, `mgIndustry`, `mgSector`, `stockType`,
`exchangeCodeBse`, `exchangeCodeNsi`, `bseRic`, `nseRic`,
`activeStockTrends`. CLAUDE.md's exclusion of `activeStockTrends` is
confirmed correct — it's a live field.

### `/trending`

Real shape: `{"trending_stocks": {"top_gainers": [...], "top_losers":
[...]}}`. Each item carries `overall_rating`, `short_term_trends`,
`long_term_trends` exactly as CLAUDE.md names them, plus useful fields:
`ticker_id`, `company_name`, `price`, `percent_change`, `volume`, `date`,
`time`, `year_low`, `year_high`.

### `/NSE_most_active`, `/BSE_most_active` — not named in CLAUDE.md, same issue found live

Both carry `overall_rating`, `short_term_trend`, `long_term_trend`
(singular, unlike `/trending`'s plural field names — inconsistent naming
across endpoints, worth normalizing in our internal model rather than
mirroring IndianAPI's naming). These endpoints aren't in CLAUDE.md's
explicit strip list because they weren't enumerated there, but they carry
the same category of content the rule is clearly meant to exclude.
**Recommendation: extend the same exclusion to these two endpoints** —
they're new information from this verification pass, not a scope
decision I should make silently per CLAUDE.md's "if a task conflicts
with what's already in the codebase, stop and ask" — flagging for your
confirmation below.

### `/price_shockers`

Same pattern again: `BSE_PriceShocker`/`NSE_PriceShocker` items carry
`shortTermTrends`, `longTermTrends`, `overallRating`. Same
recommendation as above.

### `/fetch_52_week_high_low_data`

Clean — `ticker`, `company`, `price`, `52_week_high`/`52_week_low` only.
No rating fields, nothing to strip.

### `/historical_data`

Params: `stock_name`, `period` (1m/6m/1yr/3yr/5yr/10yr/max), `filter`
(price/pe/sm/evebitda/ptb/mcs). Response is a list of named datasets
(`Price`, `DMA50`, `DMA200`, `Volume` when `filter=price`), each a
`[date, value]` array, weekly granularity (`is_weekly: true`) at longer
periods. Already split/bonus-adjusted — see headline finding.

### `/historical_stats`

Params: `stock_name`, `stats` (quarter_results/yoy_results/balancesheet/
cashflow/ratios/shareholding_pattern_quarterly/shareholding_pattern_yearly).
Response is a flat dict of line-item → {period: value}. Clean, nothing to
strip.

### `/mutual_funds`, `/mutual_fund_search`

Clean. `/mutual_funds` items include a `star_rating` (1–5, NAV/returns-
derived, Morningstar-style) — this is quantitative, not an analyst
opinion, so it doesn't fall under rule 2's rationale the way
`analystView`/`recosBar` do. Flagging as a judgment call rather than
deciding unilaterally: keep or strip `star_rating`?

### `/commodities`

Clean. Futures contract data (gold, aluminium, etc.) — no rating fields.
Not Nifty-100-relevant on its own; only worth ingesting if commodities
are in this sprint's scope.

## No index-level benchmark endpoint found

None of the endpoints above return Nifty 100 (or Nifty 50) index-level
data for benchmark comparison — everything is per-stock or per-fund. If
benchmark comparison is needed, it likely has to be computed from
constituent stocks ourselves, or sourced elsewhere. Flagging as an open
question rather than assuming it doesn't exist anywhere in the API.

## Decisions (confirmed 2026-08-03)

1. **Extend the field-strip exclusion** to `/NSE_most_active`,
   `/BSE_most_active`, and `/price_shockers` — same
   `overall_rating`/`short_term_trend(s)`/`long_term_trend(s)` fields as
   `/trending`, excluded the same way even though CLAUDE.md rule 2 didn't
   originally name these two endpoints. Implementation must apply the
   same allowlist treatment to all five endpoints now.
2. **Keep `star_rating`** on `/mutual_funds` entries — quantitative,
   NAV/returns-derived, not an analyst opinion.
3. **No index-level benchmark endpoint exists.** Compute a synthetic
   Nifty 100 benchmark ourselves from the constituent stocks already
   being ingested, rather than sourcing it externally or deferring it.
