# Prompt 3 — IndianAPI Data Dictionary (real, verified responses)

Built from 21 live calls against `https://stock.indianapi.in` using the
subscribed key, made 2026-08-03. Raw responses are saved at
`backend/scripts/output/prompt3_raw_responses.json` and
`backend/scripts/output/prompt3_split_followup.json` for re-inspection.
`/stock_forecasts` and `/stock_target_price` were never called (CLAUDE.md
rule 1).

## Headline finding: split/bonus adjustment

**`/historical_data` returns split- and bonus-adjusted prices, not raw
exchange prices.** Evidence — corrected once, see note below:

- **Correction made during verification**: the first pass checked
  BAJFINANCE around an assumed June 2023 split date, which turned out to
  be wrong — no actual split happened then. The real corporate-action
  dates only became known after calling `/corporate_actions?stock_name=
  BAJFINANCE` directly (a separate real endpoint, see below), which
  returned actual dated records: a **1:2 split + 4:1 bonus, both on
  2025-06-16**, and an earlier **2:10 split + 1:1 bonus, both on
  2016-09-10**. This is exactly the "docs/assumptions can drift from
  real behavior" risk this prompt warns about — re-verified against the
  real dates rather than leaving the earlier, coincidentally-clean
  wrong-date check as the answer.
- **2025-06-16** (1:2 split *and* 4:1 bonus simultaneously — combined,
  roughly a 10x increase in share count): weekly price series is
  perfectly smooth through the date — `2025-06-06: 937.15` →
  `2025-06-13: 933.10` → `2025-06-20: 905.00` → `2025-06-27: 947.00`. A
  raw series would show the price crater to roughly 1/10th between two
  adjacent points here; instead it doesn't move outside normal weekly
  noise.
- **2016-09-10** (2:10 split + 1:1 bonus, combined ~10x): same check,
  same result — `2016-09-02: 111.40` → `2016-09-09: 115.36` →
  `2016-09-16: 108.79`, smooth.
- INFY had a 1:1 bonus in September 2018 (this date confirmed correct
  independently). No jump across `2018-09-14` → `2018-09-28`.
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

**Real discrepancy vs. BUILD_PLAN.md's assumed shape**: BUILD_PLAN.md
says to keep a top-level `tickerId` field from `/stock`. There isn't
one — confirmed absent from the real response for all 5 sample tickers.
The actual NSE symbol lives at `companyProfile.exchangeCodeNse` (BSE
code at `companyProfile.exchangeCodeBse`). Use that field to join back
to `core.companies.symbol`, not a nonexistent `tickerId`.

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
(price/pe/sm/evebitda/ptb/mcs). Response is a list of named datasets,
each a `[date, value]` array (Volume rows have a 3rd element,
`{"delivery": <pct>}`). Already split/bonus-adjusted — see headline
finding.

**Two more real corrections, found only by calling short-period and
non-price filters directly (not assumed):**

- `period=1m` gives **daily** granularity (`is_weekly: false`); `period=
  3yr` and longer give weekly. So daily ingestion needs a short period,
  not the long window used for the split-adjustment check.
- `filter=price` gives `Price`, `DMA50`, `DMA200`, `Volume` datasets —
  **`Price` is a single value per date (close-style), not full OHLC**.
  There is no open/high/low anywhere in this response. Decided with
  user: leave `market_data.price_history.open/high/low` null rather than
  fabricate them from close.
- `filter=sm` is **not** SMA/technical data as its name suggests — it
  returns `GPM`, `OPM`, `NPM` (gross/operating/net profit margin,
  quarterly) and `Quarter Sales`, i.e. fundamentals, not technicals. No
  filter value tested returns RSI or MACD. DMA50/DMA200 (available via
  `filter=price`) cover `technical_indicators.sma_50`/`sma_200`; RSI/MACD
  have no verified IndianAPI source anywhere. Decided with user: compute
  RSI-14/MACD ourselves from ingested close prices rather than leave
  them null or guess at another filter value.

### `/historical_stats`

Params: `stock_name`, `stats` (quarter_results/yoy_results/balancesheet/
cashflow/ratios/shareholding_pattern_quarterly/shareholding_pattern_yearly).
Response is a flat dict of line-item → {period: value}. Clean, nothing to
strip.

### `/stock`'s `financials[]` — fundamentals, resolved (was deferred)

Originally deferred out of Prompt 3 because the real field names inside
`financials[].stockFinancialMap.{INC,BAL,CAS}` hadn't been verified.
Resolved using a captured Reliance `/stock` response already on hand —
no new API call needed. Real structure: `financials` is a list of period
records, each with `Type` (`"Annual"` or `"Interim"`), `EndDate`, and
`stockFinancialMap.{INC,BAL,CAS}` — each section a list of `{key,
displayName, value}` items (e.g. `NetIncome`, `TotalRevenue`,
`TotalEquity`, `TotalDebt`, `TotalAssets`, `TotalCurrentLiabilities`,
`OperatingIncome`, `DilutedNormalizedEPS`). ROE, ROCE, debt/equity, net
margin, asset turnover, and equity multiplier are NOT direct fields —
computed from the raw INC/BAL numbers (see
`app/services/indianapi/parsers.py::parse_stock_financials`).

Real observation used to confirm the fiscal-quarter labeling convention
rather than assume it: a period with `EndDate: "2026-06-30"` carried
`FiscalYear: "2027"` in the raw response, confirming Q1 (Apr-Jun) belongs
to the FY that *ends* the following March, not the calendar year it
falls in.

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

### `/corporate_actions` — real, separate endpoint, not in the original docs page

Requires `stock_name` (confirmed via a real 422: `{"detail":[{"type":
"missing","loc":["query","stock_name"],...}]}` — the error body itself
named the required param). Returns four/five clean tables —
`board_meetings`, `dividends`, `splits`, `bonus`, `rights` — each shaped
as `{title, header: [...column names], data: [[...row values], ...]}`,
going back to the company's listing (BAJFINANCE's goes back to 2006).
This is materially richer and more structured than `/stock`'s embedded
`stockCorporateActionData` (which only returned 1 bonus + 6 dividends +
0 splits + 0 rights for Reliance in the same call). **Recommendation:
use `/corporate_actions` as the primary source for corporate-action
ingestion, not the embedded field in `/stock`.**

### `/news` — real, separate market-wide endpoint, not in the original docs page

Called with no params, returns a flat list of 20 general financial news
items (`title`, `summary`, `url`, `image_url`, `pub_date`, `source`,
`topics`) — this is market-wide news, not scoped to a company. Different
from `/stock`'s embedded `recentNews`, which *is* per-company. Both are
real and both exist: `/news` for a general market news feed section,
`/stock`'s `recentNews` for a per-company news tab. My original
conclusion (in the first draft of this document) that no separate
`/news` endpoint exists was wrong — corrected here after a direct call.

### `/ipo` — real endpoint, likely out of scope

Returns `upcoming`/`listed` IPO lists with pricing/subscription data.
Every example seen (FabIndia, OYO, boAt, Zepto, PhonePe, various SME
listings) is outside the Nifty 100 universe — IPOs are by definition
newly-listed companies, not existing Nifty 100 constituents. BUILD_PLAN's
ingestion cadence mentions `/ipo` for market-wide refreshes, but nothing
in this endpoint's data is Nifty-100-scoped. Flagging as an open question
below rather than silently including or excluding it.

## No index-level benchmark endpoint found

None of the endpoints above return Nifty 100 (or Nifty 50) index-level
data for benchmark comparison — everything is per-stock or per-fund. If
benchmark comparison is needed, it likely has to be computed from
constituent stocks ourselves, or sourced elsewhere. Flagging as an open
question rather than assuming it doesn't exist anywhere in the API.

## OHLC re-verification (probe run 2026-08-03 22:19)

CLAUDE.md permits NSE Bhavcopy as a narrow exception, solely for
open/high/low, on the grounds that IndianAPI has no OHLC endpoint. That
is a load-bearing claim — it is the only reason a second data source
exists — so `backend/scripts/verify_ohlc_sources.py` re-tested it
against the live API rather than against Prompt 3's notes. Raw output:
`backend/scripts/output/prompt5_ohlc_probe.json`.

**Verdict: the exception stands. Bhavcopy cannot be retired.**

1. **No historical OHLC series anywhere.** `/historical_data?filter=price`
   returns exactly four datasets — `Price`, `DMA50`, `DMA200`, `Volume` —
   each a `[date, value]` pair. Ten guessed filter values (`ohlc`,
   `candle`, `candles`, `candlestick`, `intraday`, `daily`, `open`,
   `high`, `low`, `volume`) all return **HTTP 422**. There is no
   parameter that yields candles.

2. **`/stock` carries a day high and low but no open.**
   `stockDetailsReusableData` has `high`, `low`, `close` — and no `open`
   at any nesting depth. It is also an intraday snapshot
   (`date: "03 Aug 2026", time: "10:29:42"`), so `high`/`low` are the
   range *so far today*, not a settled daily bar. The captured values are
   mutually inconsistent besides: `high` 1177.60 exceeds `yhigh` 1151.20
   (the 52-week high), and `close` 1141.70, `price` 1140.90 and
   `currentPrice.NSE` 1153 disagree with each other. Not a basis for
   candles even if an open appeared.

3. **`/NSE_most_active`, `/BSE_most_active` and `/price_shockers` do
   carry true `open`/`high`/`low`** — the only IndianAPI endpoints that
   do. They are unusable as a source anyway: each returns whichever
   handful of stocks qualified as most-active or shocking that day, so
   coverage is arbitrary, rotating, and never the Nifty 100. Note these
   are also the three endpoints under the extended strip rule below;
   their OHLC fields are not currently allowlisted and would have to be
   added deliberately if this ever changed.

**A flaw in the probe itself, found reading the output.** In the 22:19
run the control case (`filter=price`) came back HTTP 200 with an
`{"error": ...}` body, which the script recorded as `ok: True` with zero
OHLC hits — identical in the output to a real "looked, found nothing".
All eleven `/historical_data` rows in that run are therefore
uninformative, and the script still printed its reassuring "Prompt 3's
conclusion holds" summary line. Conclusion 1 above rests on Prompt 3's
own status-200 capture in `prompt3_historical_shapes.json`, not on that
run. The script now treats an `error` body as a failure and refuses to
print the all-clear when the control case fails.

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
4. **Include `/ipo`** in the ingestion pipeline per BUILD_PLAN's cadence,
   even though nothing in its current data maps to an existing Nifty 100
   constituent today.
