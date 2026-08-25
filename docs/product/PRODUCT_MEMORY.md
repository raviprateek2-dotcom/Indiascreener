# Product Memory: Indiscreener

## Architectural & Evolutionary History

### Cycle Evolution Overview (Cycles 1 – 26)

| Cycle Range | Focus Area | Key Decisions & Structural Breakthroughs |
| :--- | :--- | :--- |
| **Cycles 1–17** | **Platform Grounding & Stabilization** | • Stabilized full Next.js 14 frontend and FastAPI backend with Docker compose orchestration.<br>• Replaced all hardcoded/synthetic values with verified DB relations.<br>• Unified design tokens across Tailwind CSS. |
| **Cycle 18** | **Comprehensive Live Data Ingestion** | • Built `update_all_live_data.py` and ingested 1.42M price/indicator records, 73.8K corporate actions, 268 mutual fund schemes, 3.3K commodity records, and rebuilt Redis cache across all 998 companies. |
| **Cycle 19** | **Backend Core Services Coverage Hardening** | • Achieved 100% backend test coverage on forensic scores, CAMEL banking scorecard, email digests, and Razorpay webhook validation. |
| **Cycle 20** | **Phase 1: Executive Moat & Valuation Verdict Dossier** | • Created `<ExecutiveVerdictCard />` synthesizing 4 institutional pillars, reducing Time-to-Insight from 12s to < 2.5s. |
| **Cycle 21** | **Phase 2: Interactive DCF Sensitivity Matrix Studio** | • Upgraded `DcfCalculator.tsx` with clickable 2D Sensitivity Matrix (WACC vs g), Valuation Spectrum bar, and CAPM breakdown. |
| **Cycle 22** | **Phase 3: 1-Click 10-Year Excel Financial Model Generator** | • Built `financial_export.py` with `dedup_annual_rows` and `<ExportExcelButton />` delivering 5-sheet institutional workbooks. |
| **Cycle 23** | **Phase 4: Auditor & Corporate Governance Quality Radar** | • Upgraded `financial_health.py` with multi-tier promoter pledge alerts (>20% critical vs >5% monitor) and persistent negative CFO flags. |
| **Cycle 24** | **Phase 5: Multi-Asset Unified Search & Global Command Palette** | • Upgraded `CommandPalette.tsx` (`⌘K`) with multi-asset indexing across Equities, Commodities, Funds, and Super Investors. |
| **Cycle 25** | **Phase 6: Multi-Company Peer Comparison Matrix & Spread Studio** | • Upgraded `CompareValuationSpread.tsx` with 6 valuation multiples and dynamic peer group median benchmarking (`+X% vs Peer Median`). |
| **Cycle 26** | **Phase 7: Custom Screener Multi-Column Density & Customizer** | • Upgraded `ScreenerToolbar.tsx` with `Compact` vs `Comfortable` density toggle (`localStorage` persisted), 16 custom column choices, and canonical slug links. |

---

## Current Automated Quality State
- **Backend Tests:** 726 / 726 passing (100% green).
- **Frontend Tests:** 672 / 672 passing across 105 files (100% green).
- **Total Stack Tests:** **1,398 passing tests**.
- **Static Analysis:** TypeScript 0 errors, ESLint 0 warnings, Ruff 0 warnings.
