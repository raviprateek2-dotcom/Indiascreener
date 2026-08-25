# Product North Star: Indiscreener

## 1. The North Star Metric (NSM)

$$\textbf{High-Conviction Analytical Decisions Generated per User per Month (HCAD)}$$

A High-Conviction Analytical Decision is measured when a user completes any of the following high-depth workflows:
1. Conducts a complete stock analysis (views Executive Verdict Dossier + interacts with DCF Sensitivity Matrix / Forensic Scores).
2. Generates and downloads an institutional 1-Click 10-Year Excel Financial Model.
3. Builds, filters, or clones a custom screener with $\ge 2$ rules and saves or shares the query.
4. Executes a multi-company peer comparison matrix with valuation spread benchmarking.
5. Inspects mutual fund factor overlap / asset allocation in the Discovery or Portfolio Studio.

---

## 2. Metric Hierarchy & Guardrails

```mermaid
graph TD
    NSM["North Star Metric: High-Conviction Analytical Decisions (HCAD)"]
    
    NSM --> U1["User Value: Time-to-Insight (< 2.5s)"]
    NSM --> U2["Activation: First Screen / Stock Dossier View within 60s"]
    NSM --> U3["Engagement: Multi-Asset Search (⌘K) & Peer Spread Usage"]
    NSM --> U4["Retention: 30-Day Active Research Return Rate"]
    NSM --> U5["Monetization: Institutional Tier Conversion"]
    
    NSM --- G1["Guardrail 1: Zero Synthetic Data (100% verified facts/em-dashes)"]
    NSM --- G2["Guardrail 2: SEBI Compliance (0 buy/sell/hold recommendations)"]
    NSM --- G3["Guardrail 3: Sub-100ms API Latency & 0 Frontend Errors"]
```

---

## 3. Anti-Gaming Principles (Rule 59)

- **Session Length $\ne$ Value:** If a user takes 15 minutes to find a single metric because of cognitive clutter, that is a failure. Time-to-Insight must decrease while decision clarity increases.
- **Click Count $\ne$ Engagement:** Requiring 6 clicks to view a 10-year P&L is friction, not engagement. 1-click progressive disclosure is our standard.
- **Data Volume $\ne$ Intelligence:** Dumping 100 unorganized ratios creates confusion. The 4-pillar Executive Verdict Card synthesizes quality in seconds.
