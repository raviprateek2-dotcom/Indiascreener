# IndiScreener Architecture Rules & System Governance

**Version:** 1.0 (August 2026)  
**Status:** Canonical Engineering Rules  
**Scope:** Backend Services, Frontend Architecture, Data Pipelines, and Security Boundaries.

---

## 1. Data Source Boundaries & Ingestion Laws

1. **Approved Primary Source:** **IndianAPI** is the primary data source.
2. **Narrow Approved Exception:** **NSE Bhavcopy** is strictly permitted *only* for OHLC (open/high/low) historical price data.
3. **Forbidden Sources:** No `yfinance`, no Angel One, no unvetted third-party scrapers, no crowd-sourced mock APIs.
4. **Asynchronous Ingestion Only:** IndianAPI is called **strictly within background jobs** (`app/worker.py`), never on a synchronous user HTTP request path.
5. **Pre-Storage Allowlist Parsing:** IndianAPI responses must pass through allowlist parsers (`parsers.SNAPSHOT_PARSERS`) before reaching database models. Any unlisted fields returned by the upstream provider must be stripped prior to insertion.
6. **No Data Fabrication:** Never synthesize or algorithmically generate financial metrics (revenue, profit, segment mix, margin) to fill gaps. If data is unavailable, store `None` and render `—`.

---

## 2. Financial Computation & Data Integrity

1. **Chronological Ordering of Statements:** All annual financial history queries must order by `reported_date ASC` (or `reported_date DESC`), never by the `fiscal_year` string. In-Python sorts must use null-safe keys: `key=lambda x: x.reported_date or dt.date.min`.
2. **Canonical Classification:** Derived classifications (e.g. Cap-Tier, Risk Category, Sector Alpha) must be calculated once on the backend in shared domain services (`app/services/cap_tier.py`) and returned to the frontend. The frontend must never duplicate business logic or reclassify from raw values.
3. **Strict Unit Discipline:** Market cap and financial statement line items are denominated in **Crores (Cr)** in core APIs. Ratios and percentages are expressed in decimals or explicit 0-100 scales as defined in `docs/PROMPT3_DATA_DICTIONARY.md`.
4. **No `eval` / `exec`:** Screener DSL queries are parsed via strict Abstract Syntax Tree (AST) interpreters without dynamic code execution.

---

## 3. Security, Privacy & DPDP Compliance

1. **Authentication & Session Tokens:** Auth tokens are stored solely in `httpOnly`, `secure`, `SameSite=Lax` cookies. Never write tokens to `localStorage` or `sessionStorage`.
2. **Per-User Query-Level Isolation:** All user data access (Watchlists, Alerts, Portfolios, Saved Screens) must enforce tenant isolation directly at the database query level (`WHERE user_id = :current_user_id`).
3. **DPDP Compliance:** User consent tracking, profile export (`/api/v1/user/export`), and complete account/data deletion (`/api/v1/user/delete`) must remain fully operational.
4. **No Secret Leakage:** Environment variables containing API keys, database credentials, or signing secrets must never be exposed to frontend client bundles.

---

## 4. Frontend Architecture & State Completeness

1. **Token Architecture:** All components must consume semantic design tokens (`bg-base`, `bg-surface`, `text-gain`, `text-loss`, `text-accent`) rather than raw Tailwind colors or inline CSS styles.
2. **State Completeness:** Every interactive component and data container must explicitly handle 6 core states:
   - `Default`
   - `Loading / Skeleton`
   - `Empty State` (with contextual CTA)
   - `Error / Offline Fallback`
   - `Hover / Focus Ring`
   - `Disabled`
3. **Cache Invalidation Discipline:** Next.js fetch caching (`next: { revalidate: N }`) must be paired with clear invalidation mechanisms. In local development or post-fix verification, `.next/cache` must be purged when data shapes change.
4. **Server vs. Client Boundaries:** Maintain clean boundaries between Next.js React Server Components (RSC) for data fetching and Client Components (`"use client"`) for interactive widgets.

---

## 5. Verification & Testing Mandates

1. **Verify Before Declaring Done:** Every change requires concrete proof—passing test suites (`npm test`, `pytest`), clean linter outputs (`ruff`, `eslint`), and verified live runtime behavior.
2. **0% Coverage Rule:** A 0%-coverage service must be thoroughly read and audited for correctness before writing tests. Never assume code with 0% coverage is functional.
3. **Regression Testing:** Every bug fix must include a targeted automated test preventing that specific regression.
