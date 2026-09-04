# PRODUCT AUDIT: THESCREENER.IN (INDISCREENER)
**Strategic Transformation: Financial Screener → Investment Intelligence OS**  
**Document Status:** Complete Baseline Audit  
**Audit Date:** September 4, 2026  
**Auditor:** Autonomous Systems Architect  
**Live Production Target:** https://www.thescreener.in  
**Repository Source of Truth:** `indiscreener` (`main` / `feat/investment-intelligence-os`)

---

## 1. Executive Summary & Core Diagnosis

TheScreener is an active, live, production-grade financial web application covering **998+ NIFTY1000 Indian listed equities**. It possesses deeply capable financial calculation engines, including 10-year consolidated statements, 5-stage DuPont ROE decomposition, academic forensic models (Altman Z''-Score, Piotroski F-Score, Beneish M-Score), and an interactive 2-stage DCF model with a 5x5 WACC sensitivity matrix.

### The Strategic Problem
Despite having institutional-grade math, the user experience currently risks falling into the **"Screener.in with more tabs"** category trap:
1. **Insight Overload Without Synthesis:** When opening a company like `TCS` or `RELIANCE`, the investor is confronted with hundreds of metrics, 9 sub-sections, and standalone calculators, without an immediate, synthesized diagnostic answer to:
   - *What is this business?*
   - *How good is the financial quality?*
   - *Are there accounting or debt red flags?*
   - *Is the stock cheap or expensive under realistic assumptions?*
   - *What changed in the most recent fiscal period, and why does it matter?*
2. **Missing Longitudinal Thesis Loop:** Investors research a company, but the platform does not help them articulate, test, monitor, or review an **Investment Thesis** (`Bull Case`, `Bear Case`, `Key Risks`, `Catalysts`, `Assumptions`).
3. **Evidence & Provenance Friction:** While formulas are calculated deterministically in backend services, the UI often displays the output score without a 1-click drill-down to the underlying accounting ledger lines, formulas, and filing dates.

---

## 2. Live Production UX & Journey Audit (https://www.thescreener.in)

| User Journey Step | Production Route | Live Status | UX Findings & Defect Inventory |
|---|---|---|---|
| **1. Landing & Positioning** | `/` | **Live (Clean)** | Editorial monospace aesthetic; ⌘K search bar works smoothly; popular stock pills (`TCS`, `RELIANCE`) route accurately; value proposition emphasizes "Zero sponsored tips" and "Audited filings". |
| **2. Global Navigation** | App Header | **Live (Functional)** | Primary links: Markets (`/`), Global (`/global`), Screener (`/screener`), Community (`/discover`), Sectors (`/market`), Compare (`/compare`), Funds (`/funds`). Fast client-side navigation; system/light/dark theme toggle works without flashing. |
| **3. Search Experience** | ⌘K Command Palette | **Live (Fast)** | Sub-second fuzzy search across 998 equities with sector badges and exchange identifiers. |
| **4. Company Detail** | `/stocks/[slug]` | **Live (Rich)** | Server-rendered Next.js page. Contains 10Y financials, DuPont breakdown, Forensic scorecard, DCF calculator, Valuation bands, Shareholding trend, Insider trading tracker, and Peer comparison. **Defect:** Visual cognitive overload; lacks an executive diagnostic "Investment Snapshot" and "What Changed?" delta engine. |
| **5. Financial Analysis** | Tab `#financials` | **Live (Accurate)** | Full 10-year P&L, Balance Sheet, Cash Flow, and DuPont ROE tables. Clean monospace numbers, formatted in Indian notation (₹ Cr). |
| **6. Forensic Accounting** | Tab `#forensics` | **Live (Solid Engine)** | Piotroski (0-9), Altman Z''-Score, Beneish M-Score, and CAMEL ratings. **Defect:** Explanations are static; needs transparent step-by-step evidence linkage. |
| **7. Valuation Modeling** | Tab `#valuation` | **Live (Advanced)** | 2-Stage DCF with interactive WACC and terminal growth sliders; reverse DCF calculating market-implied FCF CAGR; historical PE/PB valuation bands (±1σ, ±2σ). |
| **8. Screener Query Builder** | `/screener` | **Live (Functional)** | Visual builder + structured DSL interpreter with Quick Add pills; 0 `eval()` calls (secure AST parser); community screens. |
| **9. Peer Comparison** | `/compare` | **Live (Functional)** | Side-by-side metric comparison (2-4 companies); rebased price chart overlay. |
| **10. Watchlist & Portfolio** | `/watchlist`, `/portfolio` | **Live (Functional)** | Authenticated user routes with per-user data isolation. |
| **11. Monetization** | `/pricing` | **Live (Clean)** | Transparent free vs pro tiers. |

---

## 3. Detailed Dimension Audit (19 Product Dimensions)

1. **Information Architecture (Score: 88/100):** Comprehensive but siloed. The company page is organized by accounting artifacts (P&L, Balance Sheet, Forensics, DCF) rather than an investor's cognitive investigation funnel.
2. **Deterministic Calculations (Score: 99/100):** High standard. All academic models (Piotroski, Altman, Beneish, DuPont, DCF) are implemented in pure Python in `backend/app/services/` with verified math.
3. **Data Integrity (Score: 96/100):** 998 NIFTY1000 members seeded. Consolidated filings prioritized. Fabricated data scripts from prior legacy experiments were permanently deleted in Cycle 8; ordering bugs resolved.
4. **Evidence & Explainability (Score: 78/100):** Current gap. User sees "Altman Z = 4.2", but has to mentally cross-reference Balance Sheet line items to verify the working capital and EBIT inputs.
5. **"What Changed?" Delta Detection (Score: 20/100):** Critical gap. No dedicated engine compares latest quarterly/annual filings against historical baselines to surface the top 3-5 material corporate changes.
6. **Investment Thesis Management (Score: 10/100):** Critical gap. Users can add a stock to a watchlist, but cannot document their Bull/Bear thesis, key risks, or monitored catalysts.

---

## 4. Strategic Prescription: The Investment Intelligence OS

To establish an enduring moat against Screener.in, Trendlyne, and Tijori, TheScreener must orchestrate its existing features into a seamless **8-Stage Intelligence Pipeline**:

```
1. DISCOVER     → Macro cycle radar, global capital flows, sector rotation, curated ideas
2. SCREEN       → High-conviction multi-factor screening (QVGM, FCF conversion, low debt)
3. ANALYSE      → Company Intelligence: Executive Snapshot, Business & Financial Quality
4. INVESTIGATE  → Forensic Red Flag Radar, Accruals, Working Capital, Governance
5. VERIFY       → Evidence Ledger: Conclusion → Metric → Formula → Filing Date
6. VALUE        → Intrinsic DCF, Reverse DCF (Expectations Investing), Peer Corridors
7. MONITOR      → "What Changed?" Automated Delta Engine, Corporate Action Triggers
8. REVIEW THESIS→ Structured Thesis Journal: Bull/Bear Cases, Catalysts, Assumptions
```
