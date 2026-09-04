# FEATURE INVENTORY & ARCHITECTURAL MAPPING
**TheScreener: Capability Inventory, Status Assessment & OS Integration**  
**Document Status:** Complete Inventory  
**Audit Date:** September 4, 2026  
**Repository Source of Truth:** `indiscreener` (`main` / `feat/investment-intelligence-os`)

---

## 1. Feature Lifecycle Assessment Rules

Every existing capability in the codebase is categorized into one of six actions:
- **KEEP:** Production-ready, validated, zero defects; preserve intact.
- **IMPROVE:** Valuable existing logic; enhance accuracy, performance, or visual clarity.
- **MERGE:** Functional but currently isolated; combine into the unified intelligence workflow.
- **REFACTOR:** Mechanically sound but tightly coupled or duplicative; streamline code.
- **DEPRECATE:** Legacy or redundant capability to be phased out gracefully without breaking URLs.
- **REMOVE:** Dead code or synthetic fallback unsupported by genuine data (requires evidence).

---

## 2. Complete Inventory by Product Domain

| Feature / Capability | Repository Location | Current Status | Action | Target OS Workflow |
|---|---|---|---|---|
| **10-Year Financial Statements** | `backend/app/services/company_detail.py`<br>`frontend/src/components/FinancialsTable.tsx` | Active & Verified | **KEEP** | `ANALYSE` → Detailed Financials |
| **5-Stage DuPont ROE Decomposition** | `backend/app/services/company_detail.py`<br>`frontend/src/components/DuPontBreakdown.tsx` | Active & Verified | **MERGE** | `ANALYSE` → Capital Efficiency |
| **Piotroski F-Score (0-9)** | `backend/app/services/forensic_scores.py`<br>`frontend/src/components/ForensicScorecard.tsx` | Active & Verified | **MERGE** | `INVESTIGATE` → Forensic Accounting |
| **Altman Z''-Score Model** | `backend/app/services/forensic_scores.py`<br>`frontend/src/components/ForensicScorecard.tsx` | Active & Verified | **MERGE** | `INVESTIGATE` → Solvency & Distress |
| **Beneish M-Score Model** | `backend/app/services/forensic_scores.py`<br>`frontend/src/components/ForensicScorecard.tsx` | Active & Verified | **MERGE** | `INVESTIGATE` → Earnings Manipulation |
| **2-Stage DCF Modeler & 5x5 WACC Matrix** | `backend/app/services/valuation_models.py`<br>`frontend/src/components/DcfCalculator.tsx` | Active & Verified | **IMPROVE** | `VALUE` → Intrinsic DCF |
| **Reverse DCF (Implied FCF Growth)** | `backend/app/services/valuation_models.py`<br>`frontend/src/components/ReverseDcfCalculator.tsx` | Active & Verified | **IMPROVE** | `VALUE` → Expectations Investing |
| **Historical Valuation Bands (±1σ, ±2σ)** | `backend/app/services/valuation_models.py`<br>`frontend/src/components/ValuationBandsChart.tsx` | Active & Verified | **KEEP** | `VALUE` → Multiples History |
| **Graham Number & Peter Lynch Multiple** | `backend/app/services/valuation_models.py` | Active & Verified | **MERGE** | `VALUE` → Valuation Summary |
| **Stock Screener Query Builder** | `backend/app/services/screener/`<br>`frontend/src/app/screener/page.tsx` | Active & Verified | **KEEP** | `SCREEN` → Quantitative Screener |
| **Custom Formula Backtester** | `backend/app/services/backtest/`<br>`frontend/src/app/backtest/page.tsx` | Active & Verified | **KEEP** | `SCREEN` → Strategy Validation |
| **Global Markets Intelligence (15 Pillars)** | `frontend/src/app/global/page.tsx`<br>`frontend/src/lib/globalMarketsData.ts` | Active & Verified | **KEEP** | `DISCOVER` → Macro Pulse & Flows |
| **Sector Rotation & Breadth Radar** | `backend/app/services/sector_rotation.py`<br>`frontend/src/app/market/page.tsx` | Active & Verified | **KEEP** | `DISCOVER` → Sector Allocation |
| **Super Investor Portfolios** | `backend/app/services/super_investors.py`<br>`frontend/src/app/market/super-investors/` | Active & Verified | **KEEP** | `DISCOVER` → Institutional Tracking |
| **Mutual Fund Portfolio Overlap** | `backend/app/services/funds.py`<br>`frontend/src/app/funds/overlap/page.tsx` | Active & Verified | **KEEP** | `DISCOVER` → Mutual Funds |
| **Insider Trading & Delivery Volume** | `frontend/src/components/InsiderTradingTracker.tsx`<br>`frontend/src/components/DeliveryVolumeOverlay.tsx` | Active & Verified | **MERGE** | `INVESTIGATE` → Governance Radar |
| **Corporate Document Vault** | `frontend/src/components/CorporateDocumentVault.tsx` | Active & Verified | **MERGE** | `VERIFY` → Primary Sources |
| **Factsheet & Institutional Excel Export** | `backend/app/services/financial_export.py`<br>`frontend/src/components/ExportExcelButton.tsx` | Active & Verified | **KEEP** | `VERIFY` → Institutional Factsheet |
| **Portfolio Doctor & Overlap Diagnostics** | `backend/app/services/portfolio_doctor.py`<br>`frontend/src/app/portfolio/page.tsx` | Active & Verified | **IMPROVE** | `MONITOR` → Portfolio Intelligence |
| **What Changed? Period Delta Engine** | *Missing Dedicated Engine* | **GAP (P0)** | **BUILD** | `MONITOR` → What Changed? |
| **Structured Investment Thesis Journal** | *Missing Structured Schema* | **GAP (P1)** | **BUILD** | `THESIS` → Thesis & Assumptions |
| **Unified Financial Quality Scorecard** | Scattered across multiple endpoints | **GAP (P1)** | **BUILD** | `ANALYSE` → Executive Snapshot |
| **Segmental Revenue Breakdown** | `backend/app/services/segmental_revenue.py` | Unwired (IndianAPI has no structured division data) | **KEEP UNWIRED** | N/A (Do not fabricate) |

---

## 3. Structural Integration Mapping

```
THE INVESTMENT INTELLIGENCE OS
│
├── 1. DISCOVER
│   ├── Macro Pulse & Money Flows (/global)
│   ├── Sector Rotation & Market Breadth (/market)
│   ├── Super Investor Clones (/market/super-investors)
│   └── Curated Idea Screeners (/discover)
│
├── 2. SCREEN
│   ├── Structured Expression Screener (/screener)
│   ├── Quick Add Filter Pills & Custom Metrics
│   └── Historical Strategy Backtester (/backtest)
│
├── 3. ANALYSE (Primary Product Wedge: Company Intelligence)
│   ├── Executive Investment Snapshot (Quality, Valuation, Red Flags, Growth)
│   ├── Business Quality (ROCE, ROE, OPM stability, Capital Allocation)
│   ├── Financial Quality (Earnings Quality, OCF/PAT, Cash Conversion Cycle)
│   └── 5-Stage DuPont ROE Decomposition
│
├── 4. INVESTIGATE
│   ├── Forensic Accounting (Altman Z, Piotroski F, Beneish M-Score)
│   ├── Red Flag Radar (Debt spikes, Promoter Pledges, Accruals)
│   └── Governance (Insider Trading, Shareholding Dilution)
│
├── 5. VERIFY
│   ├── Deterministic Calculation Evidence Ledger
│   ├── Primary Filing Citations & Reporting Dates
│   └── 10-Year Multi-Sheet Excel Financial Model
│
├── 6. VALUE
│   ├── Interactive 2-Stage Intrinsic DCF Modeler
│   ├── Reverse DCF (Expectations Investing / Implied Growth)
│   ├── Historical Valuation Bands (±1σ, ±2σ PE / PB)
│   └── Peer Valuation & Margin Corridors
│
├── 7. MONITOR
│   ├── "What Changed?" Period-Over-Period Delta Engine
│   ├── Materiality Diagnostics (Top 3-5 Financial Shifts)
│   ├── Corporate Actions & Dividend Tracking
│   └── Watchlist Price & Financial Health Triggers
│
└── 8. THESIS
    ├── Structured Investment Thesis (Bull Case, Bear Case, Key Risks)
    ├── Monitored Assumptions & Milestones
    └── Periodic Thesis Review & Invalidation Alerts
```
