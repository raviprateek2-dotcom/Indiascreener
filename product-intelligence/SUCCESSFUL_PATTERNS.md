# IndiScreener Successful Patterns & Reusable Architectures

**Version:** 1.0 (August 2026)  
**Status:** Institutional Engineering & Design Patterns  
**Usage:** Reusable templates for product evolution and architecture.

---

## 1. High-Leverage Architectural Patterns

### Pattern 1: Canonical Backend Classification & Frontend Badge Mapping
- **Problem:** Different pages display classification badges (Cap Tier, Risk Band, Quality Tier) with inconsistent thresholds or conflicting logic.
- **Solution:** A single backend service (e.g. `app/services/cap_tier.py`) performs the authoritative classification using standardized business rules and returns a string enum (`"Large Cap"`, `"Mid Cap"`, `"Small Cap"`). The frontend component (`Badge.tsx`) maps this directly to semantic badge variants (`variant="large-cap"`).
- **Benefit:** Zero logic duplication, zero unit-conversion bugs, 100% platform consistency.

### Pattern 2: Window-Function Deduplication on High-Volume Ingestion
- **Problem:** Commodity futures and corporate actions can accumulate duplicate historical rows for the same symbol and expiry date.
- **Solution:** Apply a SQL window function `ROW_NUMBER() OVER (PARTITION BY symbol, expiry_date ORDER BY ingested_at DESC)` in queries to guarantee only the single latest snapshot is selected per contract.
- **Benefit:** Resolves display duplication live without requiring destructive database purges.

### Pattern 3: Monospace Tabular Number Formatting
- **Problem:** Dynamic stock prices, market caps, and percentage returns cause numbers to jitter and layout to shift on live updates.
- **Solution:** Strict application of `font-mono tabular-nums` via `format.ts` and `<Delta />` components.
- **Benefit:** High visual stability, instant numerical scanability, institutional look and feel.

### Pattern 4: Extensible Slot Architecture for Empty States
- **Problem:** Generic empty states without clear actions increase cognitive load and drop user engagement.
- **Solution:** `<EmptyState>` with customizable header, descriptive copy, and a dynamic action slot (`children`) allowing preset shortcut pills (e.g. Compare Studio 1-click presets).
- **Benefit:** Converts dead ends into high-engagement discovery funnels.

### Pattern 5: Read-Before-Test Auditing for Legacy Services
- **Problem:** Writing unit tests against unread code can cement existing bugs into test expectations.
- **Solution:** Carefully read the service implementation and cross-reference field names with real schemas/snapshots before authoring test suites.
- **Benefit:** Successfully uncovered and fixed 4 critical production bugs (Portfolio Doctor 500s, QVGM Growth flatline, Commodities duplicates, and Technical Scanner 0-matches).
