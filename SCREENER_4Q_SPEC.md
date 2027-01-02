# 4-Question Screener Specification (`SCREENER_4Q_SPEC.md`)

## 1. Design Principles

1. **2–3 Questions Per Audience Mode:** Every audience lens explicitly tags which **2–3** of the 4 decision questions (`IDENTIFY`, `WHEN_TO_BUY`, `HOW_MUCH`, `WHEN_TO_SELL`) it answers, and maps every filter and rule card to its question.
2. **Concrete Rules, Not Platitudes:** Every mode includes deterministic inputs/formulas for **How much to buy** (where applicable) and **When to sell** (thesis-break, valuation stretch, or stop/invalidation).
3. **Edge-Case & Null Safety:**
   - **Negative/Zero Earnings:** P/E is marked `N/M` (never `NaN` or negative P/E treated as "cheap"). Formulas using `Price to Earning > 0` exclude loss-making firms cleanly.
   - **Financials / Banks / NBFCs:** `ROCE` and `Debt to Equity` are non-meaningful (`n/m`) for lenders; presets warn or handle lender exclusions transparently.
   - **Empty / Zero-Match Results:** Provide a 1-click **"Relax threshold automatically"** fallback (`relaxFormulaThreshold`) plus plain-English reason why no equities matched.
4. **De-Densified Dual-Theme UI (WCAG AA+):** Progressive disclosure keeps the main results table clean (Symbol, Company, Price, MCap, P/E, ROCE, Question-tagged badges) while sizing calculators and exit-rule checklists live in a collapsible/focused decision drawer.

---

## 2. Audience Modes & Presets

### Mode A: Mature Investor (`mature_investor`) — _Core Primary_

- **Questions Answered (3):** `IDENTIFY`, `WHEN_TO_BUY`, `WHEN_TO_SELL`
- **Default Formula:** `Market Capitalization > 5000 AND Return on capital employed > 15 AND Debt to Equity < 0.8 AND Price to Earning > 0 AND Price to Earning < 35`
- **Question Mapping:**
  - **How to identify to buy (`IDENTIFY`):** `ROCE > 15%`, `Debt/Equity < 0.8`, `Mkt Cap > ₹5,000 Cr`, multi-year cash conversion (`CFO >= PAT`).
  - **When to buy (`WHEN_TO_BUY`):** `0 < P/E < 35` + Reverse DCF implied 10Y growth `<=` 5Y historical profit CAGR (margin of safety).
  - **When to sell (`WHEN_TO_SELL`):** Exit/review when **Beneish M-Score > -1.78**, `CFO / PAT < 0.70` for 2 consecutive years, `OPM %` compresses `> 200 bps` YoY, or `P/E` exceeds `2×` sector median without growth acceleration.

### Mode B: MF Investor Migrating to Stocks (`mf_migrator`) — _Core Primary_

- **Questions Answered (3):** `IDENTIFY`, `HOW_MUCH`, `WHEN_TO_SELL`
- **Default Formula:** `Market Capitalization > 25000 AND Return on equity > 14 AND Debt to Equity < 0.5 AND Dividend Yield > 0.5`
- **Question Mapping:**
  - **How to identify to buy (`IDENTIFY`):** Large-cap stability (`Mkt Cap > ₹25,000 Cr`), consistent `ROE > 14%`, low leverage (`D/E < 0.5`).
  - **How much to buy (`HOW_MUCH`):** **Core/Satellite Cap Calculator:** Max `5%` of equity portfolio per single stock, max `20%` per sector, and `25–40%` staggered tranche entry (e.g., `1/3` initial, `1/3` after next quarter results, `1/3` on 10% pullback).
  - **When to sell (`WHEN_TO_SELL`):** Rebalance/trim if a single position grows `> 8%` of portfolio, or exit if `ROE` falls `< 10%` for 2 consecutive quarters or Promoter stake drops `> 2pp` QoQ.

### Mode C: Mature Trader (`mature_trader`) — _High Fit_

- **Questions Answered (3):** `WHEN_TO_BUY`, `HOW_MUCH`, `WHEN_TO_SELL`
- **Default Formula:** `Market Capitalization > 2000 AND Current Price > 50 AND Return on capital employed > 10`
- **Question Mapping:**
  - **When to buy (`WHEN_TO_BUY`):** Liquidity filter (`Mkt Cap > ₹2,000 Cr`, price `> ₹50`), Delivery % `>= 45%` accumulation, and price holding above 50-DMA / 200-DMA trend context.
  - **How much to buy (`HOW_MUCH`):** **Fixed-Fractional Risk Sizing:** `Position Size (₹) = (Portfolio ₹ × Risk %) / Stop Distance %` (default `1.0%` portfolio risk per trade, hard cap `10%` gross exposure per position).
  - **When to sell (`WHEN_TO_SELL`):** Explicit invalidation stop (`-8%` or close below 50-DMA on elevated volume) + trailing `15%` profit-protect stop.

### Mode D: First-Time Market Participant (`first_time`) — _Secondary / Guarded_

- **Questions Answered (3, Guarded):** `IDENTIFY`, `HOW_MUCH`, `WHEN_TO_SELL`
- **Default Formula:** `Market Capitalization > 50000 AND Debt to Equity < 0.3 AND Return on equity > 15 AND Price to Earning > 0 AND Price to Earning < 40`
- **Question Mapping:**
  - **How to identify to buy (`IDENTIFY`):** Conservative mega-cap (`> ₹50,000 Cr`), near-zero debt (`D/E < 0.3`), profitable (`P/E > 0`, `ROE > 15%`).
  - **How much to buy (`HOW_MUCH`):** **Starter Guardrail:** Max `3%` of total savings/portfolio per stock; keep `>= 70%` in diversified index/mutual funds while learning.
  - **When to sell (`WHEN_TO_SELL`):** Simple safety rule: review/exit if the company reports a quarterly net loss, `Debt/Equity` rises above `1.0`, or accounting red flags appear (`M-Score > -1.78`).

### Counter-Segment: HNI with No Time (`hni_no_time`)

- Explicitly excluded from DIY screener presets; UI displays a clear note directing time-poor HNIs to SEBI-registered Investment Advisers (RIA) or Portfolio Managers (PMS).

---

## 3. Sizing & Edge-Case Math Specification

Implemented in `src/screener/domain/screener4q.ts`:

- `calculatePositionSizing(input)`:
  - Enforces bounded inputs (`portfolioValueInr > 0`, `riskPct` clamped to `[0.1, 5]`, `maxPositionPct` clamped to `[1, 25]`, `stopLossPct` clamped to `[1, 50]`).
  - Returns `riskBudgetInr`, `maxAllocationInr`, `recommendedAllocationInr = Math.min(riskBasedInr, maxAllocationInr)`, `estimatedShares` (when `currentPrice > 0`), and `tranches` (`3` equal tranches for investor modes).
- `evaluateScreenerRowSafety(row)`:
  - Flags `isNegativePe` (`pe_ratio === null || pe_ratio <= 0`), `isLender` (`/bank|nbfc|financ|insur/i.test(sector)`), and returns clean display strings (`N/M` for invalid P/E, `n/m (lender)` for lender ROCE/D:E).

---

## 4. Dual-Theme UI Layout (Light & Dark, WCAG AA+)

- **Top Mode Bar:** 4 audience pills (`Mature Investor`, `MF → Stocks`, `Mature Trader`, `First-Time Guarded`) + a non-intrusive `HNI / No Time?` info tooltip.
- **Active Question Badges:** Immediately below the mode bar, show the **2–3 answered questions** as crisp `Tag` pills (`1. Identify`, `2. When to Buy`, `4. When to Sell`, etc.).
- **Progressive Disclosure Panel:** Collapsible **"Sizing & Exit Rules"** drawer (closed by default on mobile, 1-click toggle on desktop) containing the interactive `How much to buy` calculator and `When to sell` checklist—keeping the main Screener `DataTable` uncluttered.
- **SEBI Non-Advisory Banner:** Always visible at the bottom of the decision drawer and page footer.

## Guided web and MCP Preview

- The four preset question mappings are shared with the API. After editing the domain source, run npm run screener:sync-profiles. The screener test gate detects drift.
- The match denominator is the number of records in the screener view. Browsing is sorted on the server; the text refinement applies to the displayed slice. A daily return is displayed only from comparable exchange EOD bars for consecutive trading sessions.
- MCP accepts stateless Streamable HTTP from modern clients and retains the legacy initialization and tool calls. Quotas fail closed when Redis is unavailable. The token drawer includes a Claude Desktop local bridge and direct Claude Code, Cursor and Gemini CLI instructions. Verify the versions you advertise on the intended endpoint. OAuth web connector sign-in still requires a trusted issuer and a tested authorization flow.
- Search-Bar AI is disabled without AI_GATEWAY_API_KEY and comma-separated INDISCREENER_AI_MODELS. Configure and budget model access in the intended environment. The API sends bounded public facts to the approved model, then displays the original facts chosen by ID with their metadata. Eligible signed-in users have distinct daily AI limits of 3 or 30 depending on tier. A submitted model attempt consumes an AI credit even if the provider fails. MCP calls have separate quotas.
- Filing text results require source-backed chunks in mcp_filing_chunks. Responses explicitly distinguish text excerpts from title-only matches. Indexed metadata does not establish text or transcript coverage.
