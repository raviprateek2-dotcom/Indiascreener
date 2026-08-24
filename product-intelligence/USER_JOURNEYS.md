# IndiScreener Golden User Journeys

**Version:** 1.0 (August 2026)  
**Status:** Canonical End-to-End User Experience Flows  
**Governance:** Ranked by User Value, Frequency, and Strategic Importance.

---

## 1. Journey Hierarchy & Ranking Matrix

| Rank | Journey Name | Core User Job | Frequency | Strategic Impact | Primary Surfaces |
|---|---|---|---|---|---|
| **J1** | **The Alpha Discovery to Screening Funnel** | Discover → Screen | Daily | Very High | `/`, `/market`, `/screener` |
| **J2** | **The 360° Forensic Stock Investigation** | Research → Understand | Daily | Critical | `/stocks/[slug]`, `/learn` |
| **J3** | **The Peer Valuation & Growth Showdown** | Compare → Validate | Weekly | High | `/compare` |
| **J4** | **The Continuous Portfolio Health & Tax Audit** | Monitor → Optimize | Weekly / Monthly | High | `/portfolio` |
| **J5** | **Mutual Fund Overlap & Asset Allocation** | Validate → Allocate | Monthly | Medium | `/funds` |

---

## 2. Detailed Golden Paths

### Journey 1: The Alpha Discovery to Screening Funnel (Discover → Screen)
- **Step 1: Market Telemetry Scan:** Investor arrives at `/` (or `/market`), scans Index Benchmark bars (NIFTY 50, NIFTY 500, Bank Nifty), and checks Market Breadth (Advance/Decline ratio, 52W Highs vs Lows).
- **Step 2: Sector & Factor Rotation:** Investor identifies outperforming sectors on the Sector Matrix or spots Momentum Breakouts on the Technical Scanner.
- **Step 3: Transition to Screener Studio:** Investor clicks a curated preset (e.g. "Consistent Compounders", "Low Debt Growth", "52-Week High Breakouts") or launches ⌘K to open `/screener`.
- **Step 4: Custom Refinement:** Investor applies additional filters (e.g. `ROCE > 20%`, `Debt to Equity < 0.5`, `P/E < 30`).
- **Step 5: Tabular Analysis & Export:** Investor sorts results by market cap or 3Y CAGR, pins columns, and exports results to CSV or clones screen.

### Journey 2: The 360° Forensic Stock Investigation (Research → Understand)
- **Step 1: Rapid Lookup:** Investor searches for a ticker (e.g. `TCS`, `RELIANCE`, `INFY`) via Global Command Palette (`⌘K`) or direct link.
- **Step 2: Snapshot Dossier:** Investor immediately sees Company Name, verified Cap-Tier badge (`Large Cap`), Exchange tags (`NSE`, `BSE`), CMP, Day Change, and Key Financial Ratios (P/E, P/B, EV/EBITDA, Dividend Yield).
- **Step 3: Forensic & Quality Verification:** Investor inspects the QVGM Factor Matrix (Quality, Value, Growth, Momentum percentiles) and Forensic Scorecard (Piotroski F-Score /9, Altman Z-Score distress rating, Beneish M-Score manipulation risk).
- **Step 4: Financial Statement Trajectory:** Investor toggles between 10-Year Annual Statements and Quarterly Trends, inspecting Revenue, Operating Margins, and Cash Flow conversion.
- **Step 5: DuPont Deconstruction:** Investor explores the DuPont 3-Factor (Margin × Turnover × Leverage) or 5-Factor breakdown to isolate the exact drivers of ROE expansion or contraction.
- **Step 6: Ownership & Analyst Consensus:** Investor reviews Shareholding Pattern trends (FII/DII/Promoter pledge) and third-party analyst target spreads with informational disclaimers.

### Journey 3: The Peer Valuation & Growth Showdown (Compare → Validate)
- **Step 1: Comparison Launch:** Investor navigates to `/compare` from navigation or clicks "Compare with Peers" on a company page.
- **Step 2: Ticker Selection:** Investor selects 2 to 4 peer companies (or clicks a 1-click preset pair like `TCS vs INFY`, `HDFCBANK vs ICICIBANK`, `TATAMOTORS vs M&M`).
- **Step 3: Metric Comparison Grid:** Side-by-side comparison across Valuation (P/E, EV/EBITDA), Growth (3Y Sales CAGR, Profit CAGR), Profitability (ROCE, ROE, OPM), and Leverage (D/E, Interest Coverage).
- **Step 4: Rebased Alpha Chart:** Investor compares normalized percentage price performance over 1M, 6M, 1Y, 3Y, 5Y timeframes.
- **Step 5: Valuation Spread Analysis:** Visualizing historical P/E divergence between peers to identify relative mispricing.

### Journey 4: The Continuous Portfolio Health & Tax Audit (Monitor → Optimize)
- **Step 1: Portfolio View:** Investor opens `/portfolio` to review total portfolio value, day gain, overall unrealized P&L, and XIRR.
- **Step 2: Portfolio Doctor Diagnostic:** Investor triggers automated audit checking for high single-stock concentration (>20%), high sector concentration (>35%), and fundamentally deteriorating holdings (Piotroski score ≤ 3).
- **Step 3: Tax-Loss Harvesting Optimization:** Investor inspects the Tax-Loss Harvesting widget to identify unrealized short-term or long-term capital losses that can offset taxable capital gains before the financial year-end.
- **Step 4: Rebalancing Action:** Investor sets price or fundamental alert triggers to execute rebalancing when target thresholds are reached.

### Journey 5: Mutual Fund Overlap & Asset Allocation (Validate → Allocate)
- **Step 1: Fund Analytics:** Investor navigates to `/funds` to evaluate active mutual fund schemes across Large, Mid, Small, and Flexi Cap categories.
- **Step 2: Overlap X-Ray:** Investor selects two mutual fund schemes to calculate exact portfolio overlap percentage and identify duplicated stock holdings.
- **Step 3: SIP vs Lumpsum Modeling:** Investor uses the SIP Simulator to stress-test historical return scenarios across market cycles.
