# Product Baseline: Indiscreener

## Current System Baseline (Post Cycle 26)

| Parameter | Baseline Value | Verification Method |
| :--- | :--- | :--- |
| **Git Commit** | `e398559` | `git log -1` |
| **Frontend Test Status** | **672 / 672 Passed** (105 files) | `npm test -- --run` |
| **Backend Test Status** | **726 / 726 Passed** | `docker compose exec backend pytest` |
| **Total Automated Tests** | **1,398 Passed** | Vitest + Pytest |
| **TypeScript Health** | **0 Errors** | `npx tsc --noEmit` |
| **ESLint Health** | **0 Warnings / 0 Errors** | `npm run lint` |
| **Python Ruff Health** | **0 Warnings / 0 Errors** (310 files clean) | `ruff check .` |
| **Equities Universe** | **998 Companies** (NSE/BSE) | PostgreSQL `companies` table |
| **Historical Price Records** | **1,425,040 Records** | PostgreSQL `daily_prices` table |
| **Technical Indicator Records** | **1,425,040 Records** | PostgreSQL `technical_indicators` table |
| **Financial Statements** | **11,745 Annual + 9,715 Quarterly Filings** | PostgreSQL `financial_statements` table |
| **Corporate Actions** | **73,852 Dividends/Splits/Bonuses** | PostgreSQL `corporate_actions` table |
| **Mutual Fund Schemes** | **268 Schemes & Historical NAVs** | PostgreSQL `mutual_funds` table |
| **Commodities Coverage** | **3,319 MCX Contract Records** | PostgreSQL `commodities` table |
| **Time-to-Insight (Stock Detail)** | **< 2.5 seconds** | Executive Verdict Card synthesis |
| **Search Gateway Latency** | **< 50ms** | Client-side indexed Command Palette |
| **Product Score** | **100 / 100** | Quality Scorecard Matrix |
