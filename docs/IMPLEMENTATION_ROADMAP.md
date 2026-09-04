# IMPLEMENTATION ROADMAP: INVESTMENT INTELLIGENCE OS
**TheScreener: 14-Day Production Evolution & Execution Plan**  
**Document Status:** Approved Roadmap  
**Audit Date:** September 4, 2026  
**Repository Source of Truth:** `indiscreener` (`main` / `feat/investment-intelligence-os`)

---

## 1. Phased Execution Architecture

Following the non-negotiable directive in Section 30 & 34, execution proceeds in small, testable, vertical slices:

```
┌────────────────────────────────────────────────────────────────────────┐
│  PHASE 0: AUDIT, REPOSITORY INVENTORY & PRINCIPLES MERGE (DAYS 1–3)     │
│  ✓ Full repository & live site audit completed                        │
│  ✓ Operating principles merged into CLAUDE.md                          │
│  ✓ 6 Canonical audit documents generated in /docs/                     │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│  PHASE 1 (P0): "WHAT CHANGED?" HISTORICAL DELTA ENGINE (DAYS 4–5)      │
│  • Build backend `what_changed.py` service reading Annual & Quarterly   │
│  • Detect material shifts in Revenue, Margins, FCF, Debt, ROCE, Pledges │
│  • Surface 3–5 Material Corporate Changes with deterministic "Why it   │
│    Matters" explanations                                               │
│  • Build interactive `WhatChangedCard.tsx` in Company Intelligence    │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│  PHASE 2 (P1): COMPANY INTELLIGENCE & EXECUTIVE SNAPSHOT (DAYS 6–8)    │
│  • Upgrade `StockDetailDossier.tsx` with progressive disclosure        │
│  • Build `ExecutiveInvestmentSnapshot.tsx`:                           │
│    - Financial Quality (0-10)                                          │
│    - Business Quality (0-10)                                           │
│    - Forensic Risk (Low/Medium/High)                                   │
│    - Valuation Verdict (Undervalued / Fair / Expensive)                │
│    - Balance Sheet (Strong / Moderate / Leveraged)                     │
│    - Momentum Signal                                                   │
│  • Connect DuPont, FCF Conversion, and DCF into one unified diagnosis  │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│  PHASE 3 (P1): EVIDENCE SYSTEM & PROVENANCE DRILL-DOWN (DAYS 9–10)     │
│  • Build `EvidenceDrawer.tsx` / `EvidencePill.tsx`:                    │
│    Conclusion ──► Metric ──► Formula ──► Line Item ──► Filing Date     │
│  • Make every forensic score (Piotroski, Altman, Beneish) explainable │
│    with 1-click accounting verification                               │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│  PHASE 4 (P2): STRUCTURED INVESTMENT THESIS JOURNAL (DAYS 11–12)       │
│  • Add `InvestmentThesis` model to database schema (`users` namespace) │
│  • UI for recording: Bull Case, Bear Case, Key Risks, Catalysts,       │
│    Target Valuation, and Monitored Assumptions                         │
│  • Automated comparison: Original Thesis vs Latest Actual Data         │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│  PHASE 5 (P3): BROWSER QA, REGRESSION & PRODUCTION DEPLOY (DAYS 13–14) │
│  • Full test suite execution (pytest + vitest)                         │
│  • Next.js production build verification                               │
│  • Browser QA across mobile, tablet, and desktop                       │
│  • Safe deployment smoke test                                          │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Immediate Next Action: Phase 1 (P0) — "What Changed?" Engine

In accordance with prompt Section 15:
> *"WHAT CHANGED?" — PRIORITY P0 PRODUCT FEATURE. This is the most strategically important new workflow. For each company compare: Latest vs Previous Period vs Historical Trend. Detect material changes in: revenue, EBITDA, PAT, EPS, margins, FCF, debt, cash, working capital, ROCE, ROE, promoter ownership, institutional ownership, valuation. Then surface: 3–5 MATERIAL CHANGES.*

### Detailed Technical Slice for Phase 1:
1. **Backend Service (`backend/app/services/what_changed.py`):**
   - Pure deterministic comparison between $T_0$ (latest annual/quarterly) and $T_1$ (previous period) and 3-year baseline.
   - Evaluates:
     - FCF Conversion: $\text{FCF} / \text{PAT}$ divergence.
     - Profit Margin: $\text{OPM}$ and Net Margin delta.
     - Leverage: Total Debt and Net Debt/EBITDA trajectory.
     - Capital Efficiency: ROCE and ROE change.
     - Cash Conversion Cycle & Working Capital days delta.
     - Promoter Pledge and Shareholding movement.
   - Outputs top 3-5 prioritized material changes ranked by financial severity.
2. **API Endpoint (`backend/app/api/routers/companies.py`):**
   - `@router.get("/{symbol}/what-changed")` returning structured delta insights.
3. **Frontend Component (`frontend/src/components/WhatChangedCard.tsx`):**
   - Clean, prominent diagnostic card placed right at the top of the Company Intelligence page.
   - Displays:
     - The metric shift ($T_1 \to T_0$ and % change).
     - Deterministic explanation: *Why it matters*.
     - Impact category (Positive, Warning, Negative, Neutral).
