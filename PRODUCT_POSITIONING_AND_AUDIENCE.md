# Indiscreener — Product Positioning & Audience Matrix

## 1. One-Sentence USP

> **Indiscreener** is India's decision-structured NSE/BSE equity terminal (~4,972 listed companies) that pairs multi-year XBRL fundamentals, forensic quality checks, and BYO-LLM MCP workflows with explicit **2–3 question decision presets**—showing investors what to buy, when to enter or size, and when a thesis breaks, without charting bloat or advisory claims.

---

## 2. Competitive Boundaries (Non-Negotiable)

| Competitor                                               | Their Territory                                                                                   | Indiscreener's Boundary & Advantage                                                                                                                                                                                                       |
| :------------------------------------------------------- | :------------------------------------------------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. TradingView** _(Adjacent — Do Not Compete Head-On)_ | Tick-level charting terminal, 3rd-party PineScript indicator IDE, mature intraday/swing chartists | **Do not build** a Pine-style indicator IDE or compete on intraday charting. Differentiate on structured multi-factor screening, explicit decision rules, and BYO-LLM / Remote MCP (`/mcp`) extensibility.                                |
| **2. Claude + MCP** _(AI Query Layer)_                   | Conversational ad-hoc analysis                                                                    | **Complementary.** Indiscreener provides the deterministic SQL/AST engine, exact `NUMERIC` provenance, and dual-theme UI behind the MCP/API layer.                                                                                        |
| **3. Banana Patterns** _(Narrow — Stay Distinct)_        | Contraction patterns (VCP) and Stage Analysis scanners                                            | **Do not pivot** into a single-methodology chart-contraction scanner. Treat technical/momentum signals strictly as supporting entry/exit context inside broader fundamental, valuation, and risk rules.                                   |
| **4. NSE Market Lens** _(Must Beat Decisively)_          | Free casual "today's market" snapshot with no multi-year history or backtest                      | **Beat decisively** by pairing fast, free daily market discovery (`NSE_BHAVCOPY`, bulk deals, sectoral medians) with 10-year XBRL/IndianAPI fundamentals, 5-year cash-conversion consistency, forensic scoring, and custom AST screening. |

---

## 3. Target Audience Matrix & The 4 Core Questions

Every market participant tries to answer four questions:

1. **How to identify to buy** _(selection & universe criteria)_
2. **When to buy** _(entry timing, valuation comfort, or setup trigger)_
3. **How much to buy** _(position sizing & concentration/risk guardrails)_
4. **When to sell** _(exit triggers, valuation stretch, thesis deterioration, or risk stop)_

Each supported segment is mapped to **2–3 of the 4 questions**—never all 4—to keep workflows focused and compliant:

| Segment                             | Fit                             | Questions Answered (2–3)                                                                   | Explicit Boundaries & Rules                                                                                                                                                                                            |
| :---------------------------------- | :------------------------------ | :----------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Mature Investor**                 | **Core Primary**                | **How to identify to buy** · **When to buy** · **When to sell**                            | Multi-year ROCE/ROE, cash-conversion consistency (`CFO >= PAT`), valuation comfort vs. peer/historical P/E & Reverse DCF, and thesis-break / valuation-stretch exit rules.                                             |
| **MF Investor Migrating to Stocks** | **Core Primary**                | **How to identify to buy** · **How much to buy** · **When to sell**                        | Quality consistency & low-leverage filters, core-vs-satellite portfolio caps (e.g., max `5%` single-stock / `20%` sector cap), and disciplined rebalance/deterioration exit rules.                                     |
| **Mature Trader**                   | **High Fit**                    | **When to buy** · **How much to buy** · **When to sell**                                   | Liquidity (`Mkt Cap`, volume/delivery %), trend/momentum context (50/200 DMA, RSI), risk-budget position sizing (`1%` portfolio risk / ATR-based stop), and explicit invalidation/exit rules. No PineScript IDE bloat. |
| **First-Time Market Participant**   | **Secondary (Guarded)**         | **How to identify to buy** · **How much to buy** _(+ simple **When to sell** safety rule)_ | Conservative large-cap/low-debt presets, plain-English metric explanations, strict starter allocation caps (e.g., max `3%` per stock), and simple fundamental safety-exit rules.                                       |
| **HNI with No Time**                | **Explicit Counter (Non-Core)** | _None — out of scope_                                                                      | **Do not** build DIY "autopilot" wealth workflows. Self-serve screening is not a substitute for a SEBI-registered Investment Adviser (RIA) or Portfolio Manager (PMS).                                                 |

---

## 4. Non-Advisory Compliance Framing

Indiscreener provides **analytical, educational screening rules and quantitative guardrails** derived from public NSE/BSE end-of-day filings and standardized financial statements. Sizing formulas, stop/invalidation rules, and exit triggers are user-parameterized analytical frameworks—**not** personalized investment advice or buy/sell recommendations under SEBI (Research Analysts) Regulations, 2014.
