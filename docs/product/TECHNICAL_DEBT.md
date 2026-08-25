# Technical Debt Register: Indiscreener

## Current Technical Debt & Maintenance Backlog

| Item | Component / Subsystem | Impact / Risk | Mitigation Strategy | Priority |
| :--- | :--- | :--- | :--- | :---: |
| **Legacy Raw Symbol Links** | Secondary legacy pages (e.g. some internal portfolio links) | Broken link risk if company name changes or special characters appear. | Audit all remaining `<Link href="/stocks/..." />` and ensure 100% usage of `createStockSlug`. | 🟢 Low |
| **Vitest DOM Act Warnings** | Several test suites emit React `act(...)` console warnings during async state transitions. | Minor test console noise, though 100% of assertions pass. | Wrap async event triggers in `await waitFor(...)` or `act(...)` in test helpers. | 🟢 Low |
| **Redis Cache Eviction Policy** | Redis cache on screener run queries | Stale screener results if fresh price bulk ingestion runs during market hours. | Hook `update_all_live_data.py` to trigger immediate Redis flush of screener keys. | 🟢 Low |
| **Bundle Size Optimization** | Next.js vendor chunks (Recharts + Lucide icons) | Initial page load on 3G mobile connections could be 200ms faster. | Implement dynamic `import()` for heavy technical chart and radar chart components. | 🟡 Medium |
