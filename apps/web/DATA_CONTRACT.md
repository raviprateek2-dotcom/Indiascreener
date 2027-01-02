# Indiscreener Next.js Strangler — Phase 0 Data Contract & Component Inventory

## 1. Component Inventory (18 Reusable Primitives)

1. `Header` — Brand, 5-item nav, Theme toggle, Number grouping toggle (`IN`/`INTL`), Consent trigger
2. `MegaMenu` — Accessible hover/click panel with link list + 1 Featured Card (mobile accordion)
3. `SearchBox` — 56px autocomplete search (`Ctrl+K` / `/`), `2px` accent focus ring
4. `Button` — Primary, Secondary/Outline, Ghost, Danger (`>= 44px` touch targets)
5. `Tag` — `type | topic` pill badges (`Result | 26 Nov`, `Bulk deal | 25 Nov`)
6. `Card` — `8px` radius, `1px solid var(--border)` surface container
7. `MetricTile` — Label, tabular figure, signed delta (`▲`/`▼`), source + `as-of`
8. `FreshnessBadge` — 3-state (`FRESH` green, `DELAYED` amber, `STALE` red)
9. `Banner` — Info / Warning / Error inline notice
10. `DataTable` — TanStack Table with sticky header, right-aligned tabular numbers, container scroll
11. `Sparkline` — Minimal 2px SVG trend line
12. `ChartFrame` — Title, takeaway headline, `as-of` note, Data Table toggle, CSV download
13. `EmptyState` — Explicit cause + next action
14. `ErrorState` — Explicit error + retry action
15. `Skeleton` — Accessible loading placeholder
16. `Tabs` — Accessible tablist
17. `SubNav` — Sticky section anchor nav (`#overview`, `#financials`, `#forensics`, `#peers`, `#ownership`, `#filings`)
18. `Footer` — 3-column structured footer (Product, Methodology & Data, Compliance & Support)

## 2. API & Zod Schema Map

| Route / Hook              | Backend Endpoint                         | Zod Schema                         |
| ------------------------- | ---------------------------------------- | ---------------------------------- |
| Global Freshness          | `GET /api/v1/status`                     | `StatusResponseSchema`             |
| Search Autocomplete       | `GET /api/v1/companies/search?q=`        | `z.array(CompanySearchItemSchema)` |
| Market Overview & Indices | `GET /api/v1/companies/market/indices`   | `MarketIndicesResponseSchema`      |
| Sector Medians            | `GET /api/v1/companies/sectors/all`      | `z.array(SectorSummarySchema)`     |
| Equities Directory        | `GET /api/v1/companies`                  | `DirectoryResponseSchema`          |
| Company Detail            | `GET /api/v1/companies/:symbol`          | `CompanyDetailResponseSchema`      |
| Market Feed               | `GET /api/v1/feed`                       | `z.array(FeedItemSchema)`          |
| Bulk & Block Deals        | `GET /api/v1/companies/intel/bulk-deals` | `z.array(BulkDealSchema)`          |
| Formula Screener          | `POST /api/v1/screener/query`            | `ScreenerQueryResponseSchema`      |
| Saved Screens             | `GET /api/v1/screener/screens`           | `z.array(SavedScreenSchema)`       |
