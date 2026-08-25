# Decisions Log: Indiscreener

## Architectural, Design & Strategic Decision Records

| Date | Problem / Context | Decision Made | Rationale & Evidence | Trade-off / Impact |
| :--- | :--- | :--- | :--- | :--- |
| **2026-08-25** | Duplicate annual filing rows in legacy company records. | Enforce `dedup_annual_rows` and period key normalization across all backend services. | Historical filings contained overlapping `YYYY-YYYY` and `FY##` labels; normalization ensures single clean filing per fiscal year. | Slight compute overhead during export, completely mitigated by caching. |
| **2026-08-25** | Single-symbol URL routing broke on complex corporate titles. | Implement `createStockSlug(symbol, name)` across all frontend components. | Standardizes SEO-compliant canonical URLs (e.g. `/stocks/TCS-tata-consultancy-services-ltd`) and eliminates 404s. | Required updating link references across table headers, cards, and search results. |
| **2026-08-25** | High-density vs relaxed viewing preferences on Screener Table. | Implement client-side `Compact` vs `Comfortable` density toggle with `localStorage` persistence. | Institutional power users need to view 50+ rows without vertical scrolling fatigue; relaxed users prefer comfortable padding. | Minimal CSS class conditional logic in `ScreenerResults.tsx`. |
| **2026-08-25** | Multi-company peer comparison lacked contextual valuation benchmarks. | Implement dynamic Peer Group Median calculation and percentage deviation badges in `CompareValuationSpread.tsx`. | Raw multiples (e.g. 28.5x P/E) lack context without knowing whether the peer basket median is 20.0x or 45.0x. | Recomputed dynamically on client for up to 10 companies. |
| **2026-08-25** | Siloed search across distinct asset classes. | Upgrade global `⌘K` palette to index Equities, MCX Commodities, Mutual Funds, and Super Investors. | Slashes navigation time; enables instant switching between asset classes without context drop. | Increased initial lazy-loaded search index size slightly, optimized with memoization. |
