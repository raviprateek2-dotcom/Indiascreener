# IndiScreener Opportunity Backlog & Strategic Initiatives

**Version:** 1.0 (August 2026)  
**Status:** Prioritized Opportunity Backlog  
**Evaluation Model:** (User Impact × Strategic Value × Confidence) / (Effort + Complexity)

---

## 1. High-Leverage Opportunity Matrix

| ID | Title | Domain | User Impact | Strategic Value | Effort | Priority | Description |
|---|---|---|---|---|---|---|---|
| **OPP-01** | **Multi-Timeframe Valuation Percentile Bands** | Research / Compare | High | High | Low | **P0 (Immediate)** | Historical P/E and P/B 3Y/5Y/10Y median and standard deviation percentile bands on company and compare charts. |
| **OPP-02** | **One-Click 10Y Forensic Export Dossier** | Research / Forensics | High | High | Low | **P0 (Immediate)** | Export formatted institutional PDF / CSV forensic dossier with full DuPont and Piotroski breakdown. |
| **OPP-03** | **Interactive Screener Quick-Pills & Formula Autocomplete** | Screener | High | High | Medium | **P1** | Add instant interactive syntax suggestions and pre-populated formula tokens to the Screener DSL editor. |
| **OPP-04** | **Cross-Holding Mutual Fund Overlap Matrix (3+ Funds)** | Funds | Medium | High | Medium | **P1** | Expand Fund Overlap X-Ray from 2 schemes to an N-scheme portfolio overlap heatmap. |
| **OPP-05** | **Relative Rotation Graph (RRG) Visual Canvas** | Market / Discover | High | Very High | Medium | **P1** | Interactive canvas plotting sector/stock RS-Ratio vs RS-Momentum across Leading, Weakening, Lagging, Improving quadrants. |
| **OPP-06** | **Automated Corporate Actions Impact Simulator** | Research | Medium | Medium | Low | **P2** | Interactive calculator showing post-split/bonus adjusted share count and dividend yield cash projections. |
| **OPP-07** | **Smart Watchlist Dynamic Filtering & Grouping** | Watchlist | Medium | Medium | Low | **P2** | Filter active watchlists by cap tier, technical signal (Golden Cross, RSI breakout), or custom score. |

---

## 2. Detailed Opportunity Profiles

### OPP-01: Multi-Timeframe Valuation Percentile Bands
- **Hypothesis:** Displaying a company's current P/E ratio relative to its 3Y, 5Y, and 10Y median and ±1σ / ±2σ standard deviation bands allows investors to instantly determine if a stock is historically overvalued or undervalued without mental calculation.
- **Expected Benefit:** 10× faster valuation context in the Company Detail Dossier and Compare Studio.
- **Complexity Cost:** Very low (computed from existing `ValuationHistory` rows in `fundamentals.valuation_history`).

### OPP-02: One-Click 10Y Forensic Export Dossier
- **Hypothesis:** Allowing investors to export a complete, clean, unbranded forensic PDF/Excel dossier with Piotroski, Altman, Beneish, and DuPont tables gives IndiScreener utility beyond the browser (for offline committee review and investment journals).
- **Expected Benefit:** High institutional differentiation; high conversion to pro subscription.
- **Complexity Cost:** Low (extends existing `financial_export.py`).

### OPP-03: Screener DSL Visual Autocomplete & Quick-Pills
- **Hypothesis:** Novice and intermediate investors find typing raw DSL syntax intimidating. Providing clickable formula quick-pills (e.g. `[ROCE > 20%]`, `[P/E < Industry P/E]`, `[52W High Breakout]`) reduces barrier to entry while preserving DSL power.
- **Expected Benefit:** Increases screener adoption by 40% while keeping power-user flexibility.
