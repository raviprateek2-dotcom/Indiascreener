# IndiScreener Failed Approaches & Anti-Patterns

**Version:** 1.0 (August 2026)  
**Status:** Canonical Anti-Pattern Ledger  
**Enforcement:** Rule 17 (Never repeat failed approaches without new evidence)

---

## 1. Catalog of Documented Anti-Patterns

| Anti-Pattern / Failed Approach | Context / Where Attempted | Why It Failed | Canonical Alternative |
|---|---|---|---|
| **Hardcoding Synthetic Financial Numbers to Fill Gaps** | `segmental_revenue.py`, `backfill_250_complete.py` | Presents fabricated figures with the authority of real filings, violating user trust and SEBI-adjacent compliance standards. | If approved source lacks a field, return `None` and display `—` with tooltip. Never fabricate data. |
| **Frontend Recomputing Derived Classifications** | `SnapshotHeader.tsx` cap-tier calculation | Caused a universe-wide bug where crore-denominated market caps were compared against raw-rupee thresholds, making every stock a "Small Cap". | Derive classification once in a canonical backend service (`app/services/cap_tier.py`) and pass the label to frontend. |
| **Hardcoded Hex Colors / Inline CSS Styles** | `ForensicScorecard.tsx`, custom badges | Causes visual drift, breaks dark/light theme parity, and fails automated lint checks. | Always use semantic Tailwind classes mapped to CSS variables (`bg-surface`, `text-gain`, `text-loss`). |
| **Silent Default Fallback to 0.00 on Missing Financial Data** | Screener snapshot & financial tables | Misleads investors by making absent data look like a zero valuation or zero profit. | Explicitly render em-dash `—` with `title="Data unavailable"`. |
| **Sorting by `fiscal_year` String Column** | `Annual` statement queries across backend | Dual label conventions (`"2025-2026"` vs `"FY26"`) sorted alphabetically rather than chronologically, corrupting 3Y CAGR and DuPont trends. | Always order financial statements by `reported_date ASC / DESC`. |
| **Unprotected Python Sort on Nullable Columns** | `sorted(annuals, key=lambda a: a.reported_date)` | Python's `sorted()` raises `TypeError` when comparing `None` values, unlike SQL which handles `NULLS FIRST/LAST`. | Always provide a fallback sentinel: `key=lambda a: a.reported_date or dt.date.min`. |
| **Trusting Self-Reported Metrics Without Independent Test Runs** | Early audit scorecards (Cycles 0–4) | Allowed universe-wide data errors and broken endpoints (500s) to ship unnoticed under "Production Ready" claims. | Every cycle must independently execute `npm test`, `pytest`, and linters directly in the container. |
| **Fingerprinting Synthetic Data with a Single Ratio Check** | Initial fabrication audit in Cycle 8 | A single 2x revenue ratio flagged genuine blue-chip growth (TCS, Reliance) as "synthetic" false positives. | Require multiple simultaneous independent mathematical checkpoints before confirming data anomalies. |
| **Unlabelled Icon Buttons on Mobile Surfaces** | Early mobile action bars | Breaks screen-reader accessibility and leaves tap targets ambiguous. | Always include `aria-label`, visible text where possible, and minimum 44px touch targets. |
