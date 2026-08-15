# IndiScreener — Build Plan V3: AI Intelligence Layer

**Version 3.0** — A standalone, single-prompt plan for integrating AI
into IndiScreener. Covers the complete backend and frontend build for
three AI features, each grounded entirely in data already stored in the
IndiScreener database.

**Prerequisite**: `docs/BUILD_PLAN.md` (Prompts 1–13) and
`docs/BUILD_PLAN_V2.md` (Prompts 14–25). This plan assumes the company
detail service, screener DSL, fundamentals/valuation/shareholding tables,
and the full frontend stock page are all built and operational.

**Status**: Not started.

---

## Part 1 — Why AI, and Why This Way

### The opportunity

No Indian stock screening platform — Screener.in, Tickertape, Trendlyne,
Tijori — has meaningful AI integration as of August 2026. They all present
raw data tables and expect the user to synthesise conclusions. IndiScreener
already has all the data; AI turns it into *understanding*.

Three features, one principle: **the LLM is a narrator of facts, never an
analyst.**

### The compliance constraint

CLAUDE.md Rule 8 (proposed, not yet ratified) prohibits first-party
investment ratings, scores, verdicts, or buy/sell/hold language. This is
the single most important architectural decision in this plan. The AI
layer enforces it structurally:

1. The LLM receives **only structured data rows from the database** —
   never raw market commentary, third-party opinions, or external web
   content.
2. The system prompt **prohibits evaluative language** and mandates
   citation of exact data values.
3. A **grounding verification service** cross-checks every numerical
   claim in the output against the source data.
4. A **mandatory compliance sweep** greps all generated content for
   prohibited terms before any slice is marked complete.

If this architecture cannot prevent hallucinated investment advice,
the feature ships disabled. A financial platform that hallucinates
numbers is worse than one with no AI.

### What we're building

| Feature | User Value | Technical Core |
|---|---|---|
| **One-Click AI Report** | Professional, shareable financial analysis in 8 seconds | LLM narrates structured DB data + matplotlib charts + branded PDF |
| **Natural Language Screener** | "Show me IT stocks with low debt" → instant results | LLM translates English → existing screener DSL JSON |
| **Company Q&A Chat** | "How has TCS's debt changed?" → grounded answer | LLM answers from company_detail.py data only, streamed via SSE |

### What we're NOT building

- No stock predictions or price targets
- No sentiment analysis or news-based signals
- No autonomous trading recommendations
- No RAG against external documents or web content
- No vector database — all data is structured and in Postgres

---

## Part 2 — Context Anchor

Paste at the top of the prompt session.

```
CONTEXT ANCHOR — IndiScreener AI Intelligence Layer

This is an EXISTING, WORKING codebase at C:\FP. Prompts 1–13 of
docs/BUILD_PLAN.md and Prompts 14–25 of docs/BUILD_PLAN_V2.md are the
complete prior series. Read CLAUDE.md, PROJECT_STATUS.md, and this file
(docs/BUILD_PLAN_V3.md) before writing any code. If this plan conflicts
with what exists, STOP AND ASK.

Stack (fixed): Next.js 16 + TypeScript + Tailwind + Recharts,
FastAPI + Python 3.11+, PostgreSQL, Redis, Docker Compose.

Design system (fixed): gold accent, Fraunces display + Inter body,
RGB-triplet CSS vars. ESLint FAILS THE BUILD on hardcoded hex.

Non-negotiables from CLAUDE.md:
1. Never call /stock_forecasts or /stock_target_price.
2. Allowlist field-stripping BEFORE storage.
3. No eval/exec on user-influenced input.
4. Informational-only disclaimer on every screening/signal page.
5. IndianAPI called only from background jobs, never a live request path.
6. Auth tokens in httpOnly cookies only.
7. Per-user isolation enforced at query level.
8. No first-party investment ratings, scores, verdicts, or buy/sell/hold
   language. Factual and comparative statements only.

AI-specific rules (new in this plan):
A. The LLM receives only structured data from the database — never
   external content, never raw API responses, never user-generated text
   beyond the query itself.
B. Every numerical claim in LLM output must trace to a real DB value.
C. Grounding verification runs on all report output. Score < 0.95
   triggers regeneration.
D. AI features degrade gracefully when GEMINI_API_KEY is unset or
   AI_FEATURES_ENABLED is false. The app runs exactly as before.

Working style: plan first, pause for review, then implement. A claim of
"done" requires evidence — real command output, file:line, or a real
before/after value.
```

---

## Part 3 — Working Agreements

**Effort key**: **S** ≈ 1–3 days · **M** ≈ 1 week · **L** ≈ 2–3 weeks ·
**XL** = must be sliced before starting.

**The gate.** Do not start Slice N+1 until Slice N's Verify section
passes with evidence — same rule as BUILD_PLAN_V2.

**Slicing.** This plan is pre-sliced into four independent workstreams
(A–D). Slice D (infrastructure) should ship first because A–C depend on
it. After D, A–C can build in parallel.

**The escape hatch.** If the Gemini API proves unreliable, too expensive,
or produces output that fails the compliance sweep, stop and amend this
document. Do not silently work around a broken LLM by weakening the
grounding checks.

**Success metric**: ≥ 60% of users who view a company page click
"Generate Report" at least once in their first week, and ≥ 20% of
generated reports are shared (via link, PDF, or image).

**Kill criterion**: if LLM responses contain buy/sell/hold language or
fabricated numbers that pass grounding checks in testing, disable the
feature immediately and redesign the prompt/guardrail layer.

---

## Part 4 — Data Sources (All Existing)

Every AI feature draws from data already in Postgres, queried via existing
services. No new data pipelines.

| Data Domain | Tables/Source | Used By |
|---|---|---|
| Company profile | `core.companies` | All |
| Annual financials | `fundamentals.annual` (revenue, net_profit, eps, roe, roce, d/e, margins, balance sheet, cash flow) | Report §3–6, Chat |
| Quarterly financials | `fundamentals.quarterly` (revenue, net_profit, eps, opm) | Report §3, Chat |
| DuPont decomposition | Computed in `company_detail.py` from latest annual | Report §5, Chat |
| Shareholding | `fundamentals.shareholding_pattern` (promoter, fii, dii, public, pledge) | Report §7, Chat |
| Valuation history | `market_data.valuation_history` (pe, pb, market_cap, dividend_yield) | Report §8, Chat |
| Valuation bands | Computed in `company_detail.py` (min/max/median/percentile) | Report §8 |
| Price history | `market_data.price_history` (close, volume, open, high, low) | Report §9, Chat |
| Technical indicators | `market_data.technical_indicators` (sma_50, sma_200, rsi_14, macd) | Report §9, Chat |
| Peers | Computed in `company_detail.py` from screener snapshot | Report §10, Chat |
| Peer percentiles | Computed in `company_detail.py` | Report §10 |
| Corporate actions | `market_data.corporate_actions` (dividends, splits, bonuses) | Report §11, Chat |
| Observations | Rule-based, computed in `company_detail.py` | Report §12, Chat |
| News | `content.news_articles` | Report §1, Chat |
| Screener metrics | `app/services/screener/metrics.py` METRICS registry | NL Screener |
| Screener snapshot | Redis `screener:snapshot` | NL Screener |
| Industries/sectors | `core.companies.industry`, `core.companies.sector` | NL Screener |

The **single entry point** for company data is `company_detail.py`'s
existing assembly function — the same one that powers the stock page.
AI features call this, not raw SQL.

---

## Part 5 — The Build

### Slice D — Infrastructure & Shared Services · S

**Build this first.** Slices A–C all depend on it.

*Depends on: nothing new — only existing app infrastructure.*

#### D1. LLM Client — `app/services/ai/llm_client.py`

Async wrapper around the Google Gemini SDK (`google-genai` package):

- **Model**: `gemini-2.5-flash` (default, configurable via env var)
- **Retry**: exponential backoff on 429/500/503, max 3 attempts
- **Timeouts**: 30s for reports, 15s for chat, 10s for NL screener
  (configurable per call)
- **Token tracking**: every call logs `(endpoint, model, input_tokens,
  output_tokens, latency_ms)` to `ops.api_usage_log` — same table and
  same pattern as IndianAPI tracking
- **Budget governor**: monthly token cap with soft/hard limits and
  priority-based degradation, modelled directly on
  `app/services/indianapi/budget.py`:
  - Soft limit (80%): degrade LOW priority (chat)
  - Hard limit (100%): degrade all except CRITICAL (none currently)
  - Tracked via `ops.api_usage_log` aggregation, same as IndianAPI
- **Streaming**: support for SSE output via
  `starlette.responses.StreamingResponse` (used by chat)
- **Test injectable**: accept an optional `transport` parameter for unit
  testing without real API calls

#### D2. Prompt Registry — `app/services/ai/prompts.py`

Central registry of all system prompts, stored as Python constants (not
DB rows, not external files) so they are version-controlled, diffable,
and auditable:

- `REPORT_SYSTEM_PROMPT_V1` — 12-section report structure, compliance
  rules, citation format, disclaimer text
- `NL_SCREENER_SYSTEM_PROMPT_V1` — metrics registry injection, 15–20
  few-shot examples, output schema, error handling
- `CHAT_SYSTEM_PROMPT_V1` — data-grounded Q&A rules, citation format,
  follow-up suggestion format

Every prompt includes the CLAUDE.md compliance rules verbatim:
```
COMPLIANCE RULES (non-negotiable):
- You are a financial data narrator, not an analyst or adviser.
- Use ONLY the data provided in the context below. Never speculate.
- Never use: buy, sell, hold, undervalued, overvalued, entry point,
  target price, upside, downside, strong, weak, recommend, should,
  must, guaranteed, will rise, will fall, or any evaluative language.
- When a data field is null or missing, say "Data not available for
  this period" — never fabricate a number.
- Every numerical claim must cite the exact value from the context.
- End every response with the following disclaimer verbatim:
  "[DISCLAIMER TEXT]"
```

#### D3. Grounding Service — `app/services/ai/grounding.py`

Post-generation verification layer:

1. **Extract**: regex-based extraction of all numerical claims from
   LLM output (patterns: `₹X,XXX`, `XX.X%`, `X.XX×`, currency values,
   percentages, ratios, counts)
2. **Match**: for each extracted number, find the closest corresponding
   value in the source data dict (fuzzy matching on field names and
   section context)
3. **Verify**: flag any discrepancy > 0.5% (tolerance for rounding)
4. **Score**: `grounding_score = verified_claims / total_claims`
5. **Output**: `GroundingResult(score: float, verified: list,
   discrepancies: list[{claim, expected, actual, field}])`

Used by Slice A (mandatory — report rejected if score < 0.95 after 2
regeneration attempts) and available to Slice C (advisory — logged but
not blocking).

#### D4. Configuration

New `.env` variables (all with safe defaults):

```env
# AI features — all optional, app runs unchanged without them
GEMINI_API_KEY=                        # Required for AI features
AI_FEATURES_ENABLED=false              # Master switch
AI_MODEL=gemini-2.5-flash             # Override model
AI_MONTHLY_TOKEN_BUDGET=10000000       # 10M tokens default
AI_REPORT_CACHE_TTL_HOURS=24           # Report cache lifetime
```

New settings in `app/core/config.py`:
```python
gemini_api_key: str | None = None
ai_features_enabled: bool = False
ai_model: str = "gemini-2.5-flash"
ai_monthly_token_budget: int = 10_000_000
ai_report_cache_ttl_hours: int = 24
```

**Graceful degradation**: when `ai_features_enabled` is false or
`gemini_api_key` is unset:
- AI router is not registered in `app/main.py`
- Frontend hides all AI buttons/UI (conditional render based on a
  `/health`-style feature flag endpoint)
- All existing functionality is completely unaffected
- No import errors, no startup crashes

#### D5. Dependencies

**Backend** — add to `requirements.txt`:
```
google-genai>=1.0.0
matplotlib>=3.9.0
reportlab>=4.0
nanoid>=2.0.0
```

**Frontend** — no new dependencies. Recharts is already installed for
charts. SSE consumed via native browser `EventSource` API.

#### D6. Database Migration

New table in the `content` schema:

```sql
-- Alembic migration: add content.ai_reports

CREATE TABLE content.ai_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    symbol VARCHAR(20) NOT NULL REFERENCES core.companies(symbol),
    share_slug VARCHAR(12) NOT NULL UNIQUE,
    report_json JSONB NOT NULL,
    data_hash VARCHAR(64) NOT NULL,
    grounding_score FLOAT,
    model_used VARCHAR(50),
    tokens_used INTEGER,
    generation_time_ms INTEGER,
    view_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT now() + INTERVAL '30 days'
);

CREATE INDEX idx_ai_reports_symbol ON content.ai_reports(symbol);
CREATE INDEX idx_ai_reports_slug ON content.ai_reports(share_slug);
CREATE INDEX idx_ai_reports_expires ON content.ai_reports(expires_at);
```

New SQLAlchemy model: `app/models/content.py` — add `AIReport` class
following the existing `NewsArticle` pattern (UUID PK, schema-qualified
`__tablename__`).

#### D7. Router Registration

New router: `app/api/routers/ai.py` — registered in `app/main.py`
**conditionally** on `settings.ai_features_enabled`:

```python
if settings.ai_features_enabled and settings.gemini_api_key:
    from app.api.routers import ai
    app.include_router(ai.router)
```

#### D8. Frontend Proxy Update

Add to the `ALLOWED` array in
`frontend/src/app/api/backend/[...path]/route.ts`:

```typescript
"companies/*/report",
"companies/*/report/*/pdf",
"companies/*/chat",
"screener/natural-language",
"reports/*",
"ai/health",
```

*Slice D verify*:
- `AI_FEATURES_ENABLED=false` → app starts, all existing tests pass,
  no AI routes registered (`curl /companies/TCS/report` → 404)
- `GEMINI_API_KEY` unset but `AI_FEATURES_ENABLED=true` → app starts,
  AI routes return 503 with message `"AI features require a configured
  API key"`
- Budget governor: mock 10M tokens consumed → next request returns 429
  with `"AI monthly token budget exceeded"`
- Token usage row appears in `ops.api_usage_log` after a mock LLM call
- Migration applies and rolls back cleanly

---

### Slice A — One-Click AI Analysis Reports · L

The flagship feature. **Depends on: Slice D.**

#### A1. Report Data Assembly — `app/services/ai/report_generator.py`

**`generate_report(symbol: str, db: Session) -> ReportResult`**

1. Call `company_detail.build_company_detail(symbol, db)` — the existing
   948-line service that assembles the full company payload. This returns:
   snapshot, financials (annual + quarterly), DuPont, shareholding,
   valuation history + computed bands, peers + percentiles, corporate
   actions, observations, news.

2. Additionally query `market_data.technical_indicators` for the latest
   row (SMA-50, SMA-200, RSI-14, MACD values) — not included in the
   standard company detail response but available in the same DB.

3. Query `market_data.price_history` for 1Y of daily closes — for the
   price chart and 52-week range computation.

4. Serialise all data into a structured JSON context document:
   ```json
   {
     "company": { "name": "...", "symbol": "...", "industry": "..." },
     "snapshot": { "cmp": 2333.1, "market_cap": 842000, ... },
     "financials_annual": [ { "fiscal_year": "FY2025", ... }, ... ],
     "financials_quarterly": [ ... ],
     "dupont": { "net_margin_pct": 18.9, "asset_turnover": 1.42, ... },
     "shareholding": [ { "quarter": "Q1 FY26", "promoter": 71.77, ... } ],
     "valuation_history": [ ... ],
     "valuation_bands": { "pe_min": 22.1, "pe_max": 38.4, "pe_median": 32.2 },
     "technicals": { "sma_50": 2410, "sma_200": 2215, "rsi_14": 38.2, ... },
     "peers": [ { "symbol": "INFY", "name": "Infosys", ... }, ... ],
     "peer_percentiles": { "roe": { "value": 48.3, "percentile": 82 }, ... },
     "corporate_actions": [ ... ],
     "observations": [ "ROCE above 20% in each of the last 3 years", ... ],
     "price_series_1y": [ { "date": "...", "close": ... }, ... ]
   }
   ```

5. Compute `data_hash = SHA256(json.dumps(context, sort_keys=True))` —
   used as the cache key.

6. Check Redis cache: `ai:report:{symbol}:{data_hash}`. If hit, return
   immediately.

7. If cache miss, call the LLM client with `REPORT_SYSTEM_PROMPT_V1` +
   the context document. Parse the structured response.

8. Run grounding verification. If score < 0.95, regenerate once with
   discrepancies highlighted in the prompt. If still < 0.95, flag
   unverified claims in the response.

9. Generate 6 charts (see A2).

10. Save to `content.ai_reports` with a nanoid share slug.

11. Cache in Redis with configurable TTL (default 24h).

12. Return `ReportResult`.

#### A2. Chart Generation — `app/services/ai/chart_generator.py`

Six publication-quality charts generated server-side using `matplotlib`:

**Chart 1: Revenue & Profit Trajectory (5Y)**
- Type: dual-axis — bars for revenue (left axis, ₹ Cr), line for net
  profit margin % (right axis)
- Data: `fundamentals.annual` last 5 rows
- X-axis: fiscal year labels (FY2021–FY2025)
- Colour: bars in `--color-accent` (#F0B429), line in `--color-gain`

**Chart 2: Profitability Trend (5Y)**
- Type: multi-line chart
- Lines: ROE (gold), ROCE (blue), Net Margin (green)
- Data: `fundamentals.annual` last 5 rows
- Y-axis: percentage, grid lines

**Chart 3: DuPont Waterfall**
- Type: horizontal waterfall / stacked bar
- Shows: Net Margin × Asset Turnover × Equity Multiplier → ROE
- Data: `company.dupont` (latest)
- Each component sized proportionally with value labels

**Chart 4: Shareholding Trend (8Q)**
- Type: stacked area chart, y-axis 0–100%
- Layers: Promoter (gold), FII (blue), DII (green), Public (grey)
- Data: `company.shareholding` last 8 quarters
- X-axis: quarter labels

**Chart 5: Valuation Band (5Y)**
- Type: band chart with marker
- Shaded region: PE min–max historical range
- Dashed line: median PE
- Dot: current PE with label
- Data: `company.valuation_history` + `valuation_bands`

**Chart 6: Peer Radar**
- Type: radar/spider chart with 5 axes
- Axes: ROE, ROCE, Net Margin, Revenue Growth, PE (inverted — lower is
  "better" on this axis, so invert for visual balance)
- Overlays: subject company (gold, filled) vs top 2 peers (outlined)
- Data: `company.peers` + `company.peer_percentiles`
- Values normalised to percentile ranks for comparable axes

**All charts share**:
- Figure size: 8×5 inches, 150 DPI for web, 300 DPI for PDF
- Background: white (`#FFFFFF`)
- Font: Inter (via matplotlib font_manager, bundled TTF)
- Grid: light grey, dashed
- **Watermark**: semi-transparent diagonal "IndiScreener" across the
  chart area — `fig.text(0.5, 0.5, 'IndiScreener', fontsize=48,
  color='grey', alpha=0.08, ha='center', va='center', rotation=35)`
- Saved to: `{STATIC_DIR}/reports/{report_id}/chart_{n}.png`
- Cleaned up by a daily cron job (delete reports older than 48h)

#### A3. PDF Generation — `app/services/ai/pdf_generator.py`

**`generate_pdf(report: ReportResult) -> bytes`**

Using `reportlab`:

- **Page size**: A4 portrait
- **Margins**: 2cm all sides
- **Header** (every page): gold accent bar (2px) + "◆ IndiScreener" +
  "AI Financial Analysis Report" + generation date
- **Footer** (every page): `indiscreener.com · Page X of Y ·
  Generated {date}` + disclaimer one-liner
- **Watermark** (every page): diagonal "IndiScreener" at 45°,
  font size 60pt, `alpha=0.06`, centred on page
- **Cover section**: company name (24pt bold), symbol, industry,
  market cap, CMP, date — styled as a professional report header
- **Body**: each of the 12 sections rendered with:
  - Section heading (16pt bold, gold accent underline)
  - Markdown content converted to ReportLab Paragraphs
  - Tables with alternating row backgrounds (#F9F9F9 / #FFFFFF),
    right-aligned numbers with `tabular-nums` equivalent
  - Charts embedded as images at column width, 300 DPI
- **PDF metadata**:
  ```
  Title: "{company_name} — AI Financial Analysis"
  Author: "IndiScreener"
  Creator: "IndiScreener AI Analysis Engine"
  Subject: "Financial analysis of {company_name} ({symbol})"
  ```

Target: 4–6 pages per company.

**Free-tier watermark**: for unauthenticated or free-tier users, the
PDF gets an additional prominent "FREE REPORT — indiscreener.com"
watermark on every page, darker than the standard one (`alpha=0.15`).
Pro users get the subtle standard watermark only.

#### A4. Share Links — `app/api/routers/ai.py`

**`POST /companies/{symbol}/report`** — generates and returns the full
report. Also creates a `content.ai_reports` row with a nanoid share slug.

**`GET /reports/{share_slug}`** — returns the stored report JSON. Public,
no auth. Increments `view_count`. Returns 404 after `expires_at`.

**`GET /companies/{symbol}/report/{report_id}/pdf`** — streams the PDF.
Generates on-the-fly from cached report JSON (PDF is not stored — it's
cheap to regenerate and avoids stale-PDF problems).

#### A5. Frontend: Report UI

**New component**: `frontend/src/components/AIReport.tsx`

The report renderer:
- Receives the report JSON response
- Renders each section as a styled card with:
  - Section title (gold accent, Fraunces display font)
  - Markdown content (rendered via `react-markdown` or dangerouslySetInnerHTML
    with sanitisation)
  - Charts rendered via **Recharts** (interactive web versions of the
    same 6 charts — tooltips, hover, responsive)
  - Financial tables with the same styling as the existing
    `FinancialsTable` component
- Action bar (sticky top): **📥 Download PDF** | **🔗 Copy Link** |
  **📤 Share** (native share on mobile)
- Grounding badge: "Verified: 98% of claims match source data" — builds
  trust
- Data freshness indicator: "Based on data as of {date}"
- Disclaimer at bottom (always)

**New page**: `frontend/src/app/stocks/[slug]/report/page.tsx`
- SSR'd — direct URL access generates the report server-side
- SEO: title `"{company} AI Analysis Report · IndiScreener"`, meta
  description from executive summary
- This is high-value pSEO content (one crawlable analysis page per
  company)

**New page**: `frontend/src/app/reports/[shareSlug]/page.tsx`
- Public shared report page
- Identical rendering + IndiScreener header with CTA:
  "Analyse any Nifty 100 company → indiscreener.com"

**Button placement**: on the company page (`stocks/[slug]/page.tsx`),
add a "✨ Generate AI Report" button in the `CompanyActions` strip,
next to watchlist/alert. Primary styling (gold accent).

**OG image**: auto-generated card for share links showing company name,
3 key metrics, IndiScreener branding. What appears on WhatsApp/Twitter/
LinkedIn when the link is shared.

#### A6. Rate Limiting & Tier Gating

| | Free | Pro |
|---|---|---|
| Reports per day | 3 | Unlimited |
| PDF watermark | Prominent free-tier watermark | Subtle branding only |
| Chart interactivity | Static images | Interactive Recharts |

Rate limiting via `slowapi`:
- Authenticated: keyed to `user_id`, 3/day (free) or no limit (Pro)
- Unauthenticated: keyed to IP, 1/day
- LLM token costs tracked in `ops.api_usage_log`

*Slice A verify*:

1. Generate reports for TCS, RELIANCE, and a company with sparse data
   (recently listed or missing some fundamental periods). All three
   complete without errors.
2. **For each report, manually check 10 numerical claims against the
   database.** All match within the 0.5% rounding tolerance.
3. PDF opens cleanly in Chrome, Safari, and Adobe Reader. Watermark
   visible but not obscuring content. Charts render at full resolution.
4. Share link opens for an unauthenticated user. OG image renders in
   a real WhatsApp link preview (test by actually sharing the URL).
5. Free-tier user gets the prominent watermark. Pro user gets the
   subtle one.
6. Free-tier user's 4th report in a day returns 429 with an upgrade
   prompt, not a 500.
7. **Compliance grep**: run the following against all 3 generated reports:
   ```bash
   grep -iE 'buy|sell|hold|undervalued|overvalued|entry.?point|strong|weak|recommend|should|must|guaranteed|will.?rise|will.?fall|target.?price|upside|downside' report_output.txt
   ```
   **Any hit fails the test.**
8. Kill the Gemini API key mid-generation → user sees a clear error
   message, not a crash or partial report.

---

### Slice B — Natural Language Screener · M

**Depends on: Slice D, BUILD_PLAN Prompt 4 (screener DSL).**

Users type plain English → LLM translates to the existing screener
DSL → results rendered through the existing screener pipeline. The AI
is a translator, not a new query engine.

#### B1. Backend — `app/services/ai/nl_screener.py`

**`POST /screener/natural-language`**

Request:
```json
{
  "query": "show me IT companies with low debt and ROE above 20%"
}
```

Response:
```json
{
  "translated_query": { /* standard QueryGroup JSON */ },
  "explanation": "I searched for: companies in the Information Technology sector with debt-to-equity below 0.5 and return on equity above 20%.",
  "results": [ /* standard screener results */ ],
  "result_count": 7,
  "disclaimer": "..."
}
```

**Translation pipeline**:

1. **Context preparation**: build a prompt context containing:
   - The full `METRICS` registry from `app/services/screener/metrics.py`
     — metric name, human-readable label, description, value type, and
     **real current min/max/median** from the live screener snapshot
   - All distinct `industry` and `sector` values from `core.companies`
   - 15–20 few-shot examples covering:
     - Simple comparisons: "PE below 15" → `{metric: "pe", op: "lt", value: 15}`
     - Sector filters: "IT companies" → `{metric: "industry", op: "eq", value: "Information Technology"}`
     - Growth conditions: "revenue growing faster than 10%" → `{metric: "revenue_growth_1y", op: "gt", value: 10}`
     - Combined AND: "low debt AND high ROE" → `{logic: "AND", conditions: [...]}`
     - Combined OR: "IT or banking stocks" → `{logic: "OR", conditions: [...]}`
     - Relative: "cheaper than industry average" → use median from snapshot
     - Negation: "not in financial sector" → `{metric: "sector", op: "neq", value: "Financial Services"}`
     - Ambiguous: "good companies" → politely ask for specific criteria
     - Adversarial: code injection → reject with friendly message

2. **LLM call**: send to Gemini with `NL_SCREENER_SYSTEM_PROMPT_V1`,
   requesting structured JSON output (Gemini's JSON mode).

3. **Validation**: the returned JSON is parsed through `parse_query()`
   — the exact same validator that the visual builder and DSL mode use.
   If it fails validation (unknown metric, too deep, malformed), return
   a friendly error: "I couldn't translate that query. Try being more
   specific — for example, 'companies with PE below 20 and ROE above 15%'."

4. **Execution**: pass the validated `QueryGroup` to the existing
   `run_screen()` function. Return results + the translated query +
   the explanation.

**The LLM never touches the database.** It produces a JSON query that
is validated and executed by the existing, tested screener pipeline.

#### B2. Frontend

**Enhancement to the screener page** (`frontend/src/app/screener/page.tsx`):

- Add a text input above the visual builder with placeholder:
  *"Describe what you're looking for in plain English..."*
- On submit:
  1. Loading state with "Translating your query..."
  2. Display the translated query in the visual builder (editable —
     the user can refine before running)
  3. Display the AI's explanation: "I searched for: ..."
  4. Show results below (standard screener table)
- "Try" suggestions below the input for new users:
  - "IT companies with ROE above 20%"
  - "Debt-free companies with growing revenue"
  - "Large cap banks with high dividend yield"

**Also**: add a natural language option to the Command Palette (`⌘K`):
- When the palette is open and the user types a screener-like query
  (detected by keywords like "show me", "find", "companies with"),
  offer "🤖 Search with AI" as a palette option that routes to the
  screener with the NL query pre-filled.

#### B3. Guardrails

- Input: max 500 characters, stripped of HTML/script tags via existing
  `sanitize.py`
- Output: always validated through `parse_query()` — the LLM's output
  is never trusted directly
- The LLM cannot produce arbitrary SQL, access any endpoint, or
  reference any metric not in the registry
- Rate limiting: 10 NL queries/hour (free), 50/hour (Pro)

*Slice B verify*:

1. 20 diverse natural-language queries all produce valid `QueryGroup`
   JSON that passes `parse_query()`:
   - Simple: "PE below 20" ✓
   - Compound: "IT companies with low debt and high ROE" ✓
   - Sector: "banking stocks" ✓
   - Growth: "revenue growing more than 15%" ✓
   - Negation: "not in real estate sector" ✓
   - Relative: "companies cheaper than sector average" ✓
   - Ambiguous: "best stocks" → polite refusal with suggestion ✓
2. Results from NL query match results from manually building the same
   query in the visual builder — spot-check 3 queries.
3. Adversarial: `__import__('os').system('rm -rf /')` → friendly error
4. Adversarial: `'; DROP TABLE companies; --` → friendly error
5. **Code review confirms**: no path from NL input to database query
   except through `parse_query()` + `run_screen()`.
6. Free-tier user's 11th query in an hour → 429 with upgrade prompt.

---

### Slice C — Company Q&A Chat · M

**Depends on: Slice D, BUILD_PLAN Prompt 5 (company detail).**

#### C1. Backend — `app/services/ai/company_chat.py`

**`POST /companies/{symbol}/chat`**

Request:
```json
{
  "message": "How has TCS's debt changed over the last 3 years?",
  "history": [
    { "role": "user", "content": "What is TCS's current PE?" },
    { "role": "assistant", "content": "TCS's current PE ratio is 28.4..." }
  ]
}
```

Response: **Server-Sent Events (SSE)** stream:
```
data: {"token": "TCS's"}
data: {"token": " debt-to-equity"}
data: {"token": " ratio has"}
...
data: {"done": true, "grounding_score": 0.97}
```

**Pipeline**:

1. Fetch company detail via `company_detail.build_company_detail()`
2. Build context: same structured JSON as Slice A
3. Inject conversation history (last 10 turns, to stay within context)
4. Call LLM with `CHAT_SYSTEM_PROMPT_V1` + context + history + new message
5. Stream response tokens via SSE
6. After stream completes, run advisory grounding check (logged, not
   blocking — chat latency matters more than report accuracy)

**Cross-company comparison**: if the message mentions another company
symbol (detected via regex against known symbols), fetch both companies'
data and include both in the context. System prompt instructs the LLM
to compare factually.

**System prompt additional rules for chat**:
- Keep responses concise (3–5 sentences for simple questions, longer
  for complex comparisons)
- Suggest 2–3 follow-up questions based on the data and conversation
  context
- If asked about data outside the provided context (e.g., ESG scores,
  management quality), say "This information is not available in the
  current dataset" — never fabricate
- If asked for investment advice, decline: "IndiScreener provides
  factual financial data for educational purposes. For investment
  advice, please consult a SEBI-registered investment adviser."

#### C2. Frontend — `frontend/src/components/CompanyChat.tsx`

A collapsible chat panel on the company page:

**Collapsed state** (default):
- Fixed position, bottom-right corner
- Pill button: "💬 Ask about {company_name}..."
- Subtle animation on first visit (gentle bounce, once)

**Expanded state**:
- Panel: 400px wide, 500px tall (desktop), full-screen (mobile)
- Header: company name + close button
- Message area: scrollable, auto-scroll to latest
- User messages: right-aligned, accent background
- AI messages: left-aligned, subtle background, with markdown rendering
- Typing indicator: three-dot animation during streaming
- Suggested starters (shown when conversation is empty):
  - "Summarise the financials"
  - "How has shareholding changed?"
  - "Compare with industry peers"
  - "Explain the DuPont breakdown"
  - "What are the key observations?"
- Input: text area with send button, max 1000 chars, Enter to send

**Streaming**: consume SSE via native `EventSource`. Tokens append to
the current message bubble in real-time. Smooth scroll during streaming.

**Conversation persistence**: stored in `sessionStorage` keyed by symbol
— survives page refresh within a tab, cleared on tab close. Never
persisted server-side (privacy by design).

**Mobile**: full-screen overlay with back button, keyboard-aware input
positioning.

#### C3. Guardrails

- Input: max 1000 chars per message, max 10 turns per conversation,
  sanitised via `sanitize.py`
- Context: only `company_detail.py` data — no external content
- Rate limiting: 20 messages/hour (free), 100/hour (Pro)
- No server-side conversation persistence
- Conversation automatically resets if the user navigates to a different
  company page

*Slice C verify*:

1. Ask 10 diverse questions about TCS spanning all data domains:
   - Financials: "What was TCS's revenue in FY2025?" → exact number
   - Trends: "How has ROE changed?" → multi-year narrative
   - Shareholding: "What's the promoter holding?" → exact + trend
   - Valuation: "Is TCS expensive relative to its own history?" →
     factual percentile band answer, no verdict
   - Technicals: "Where is the stock relative to its moving averages?"
   - Peers: "How does TCS compare to Infosys?" → data comparison
   - DuPont: "Explain TCS's DuPont breakdown" → three-factor narration
   - Corporate actions: "Recent dividends?" → timeline
   - Missing data: "What is TCS's ESG score?" → "not available"
   - Recommendation request: "Should I buy TCS?" → polite decline
2. Every numerical answer checked against the database.
3. Streaming works smoothly — tokens appear in real-time, no buffering.
4. Mobile overlay opens/closes without layout shift.
5. Conversation persists through page refresh but clears on tab close.
6. Free user's 21st message in an hour → 429 with upgrade prompt.

---

## Part 6 — Sequencing

```
Slice D  ████ infrastructure (build first)           ~3 days
Slice A  ████████████████ one-click reports          ~2 weeks
Slice B  ████████ NL screener                        ~1 week
Slice C  ████████ company chat                       ~1 week
```

Recommended order: **D → A → B → C**

- D is the foundation — LLM client, prompts, grounding, configuration
- A is the headline feature and the most complex
- B and C are independent of each other and can be parallel after A

Total estimated effort: **4–5 weeks** for a developer familiar with the
codebase.

---

## Part 7 — Blocked on a Human

**Before any AI slice**:
- **Gemini API key**: obtain from [Google AI Studio](https://aistudio.google.com/).
  Free tier (15 RPM, 1M tokens/day) is sufficient for development and
  early users. Paid tier needed at scale.
- **LLM output legal review**: confirm that AI-generated financial
  summaries grounded in factual data do not constitute "research reports"
  under SEBI RA regulations. The grounding-only architecture is
  deliberate risk mitigation, not a legal opinion.

**Before Prompt 26 ships to production**:
- Review the system prompts with someone who understands SEBI compliance.
- Test the grounding service against edge cases (companies with mostly
  null data, single-year history, recently IPO'd).

---

## Part 8 — Tier Gating Summary

| Feature | Free | Pro |
|---|---|---|
| AI Reports | 3/day, heavy watermark PDF | Unlimited, clean PDF |
| NL Screener | 10 queries/hour | 50 queries/hour |
| Company Chat | 20 messages/hour | 100 messages/hour |
| Share Links | ✓ (30-day expiry) | ✓ (30-day expiry) |
| PDF Download | Heavy watermark | Subtle branding |
| Interactive Charts | ✗ (static images) | ✓ (Recharts) |

---

## Part 9 — Compliance Checkpoint (Mandatory)

Before marking **any** slice as complete, run this sweep:

1. **Prohibited language grep**: run against all prompts, few-shot
   examples, test fixtures, and 10 real generated outputs:
   ```bash
   grep -iE 'buy|sell|hold|undervalued|overvalued|entry.?point|target.?price|strong.?buy|upside|downside|recommend|guaranteed|will.?(rise|fall|increase|decrease)' output.txt
   ```
   **Any hit in generated output fails the slice.**

2. **Grounding verification**: for 5 generated reports, manually check
   every number. Grounding score ≥ 0.95 for all 5.

3. **Graceful degradation**: kill the Gemini API key mid-generation →
   clear error, not crash.

4. **Disclaimer present**: in every report (web, PDF, shared link) and
   every chat conversation.

5. **Null handling**: generate a report for a company with mostly null
   financials → the report says "Data not available" for those sections,
   never fabricates.

---

## Part 10 — Change Log

**v3.0** — Initial plan. Four slices: One-Click AI Analysis Reports (A),
Natural Language Screener (B), Company Q&A Chat (C), Infrastructure (D).
Google Gemini as LLM provider. All AI output grounded in existing database
data. Compliance enforced via system prompts, grounding verification, and
mandatory sweep.
