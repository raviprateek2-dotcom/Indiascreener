# ARCHITECTURE AUDIT: THESCREENER.IN (INDISCREENER)
**Technical Architecture, Systems Design, and Execution Topology**  
**Document Status:** Complete Architecture Audit  
**Audit Date:** September 4, 2026  
**Repository Source of Truth:** `indiscreener` (`main` / `feat/investment-intelligence-os`)

---

## 1. System Topology Overview

The platform operates as a modern decoupled web architecture designed for financial data throughput, sub-second query performance, and strict compliance isolation:

```
                  ┌─────────────────────────────────────────┐
                  │          USER BROWSER / CLIENT          │
                  │   Next.js 16+ React App Router, SSR     │
                  └────────────────────┬────────────────────┘
                                       │ HTTPS / httpOnly Cookie
                                       ▼
                  ┌─────────────────────────────────────────┐
                  │             NEXT.JS FRONTEND            │
                  │   Tailwind CSS (Semantic Tokens AST)    │
                  │   Recharts / SVG Custom Visual Suite    │
                  │   Server-Side Rendering + Client Hydr.  │
                  └────────────────────┬────────────────────┘
                                       │ Internal API Proxy / HTTP
                                       ▼
                  ┌─────────────────────────────────────────┐
                  │           FASTAPI BACKEND CORE          │
                  │   Python 3.11+, Pydantic V2 Schemas     │
                  │   SQLAlchemy 2.0 ORM, Modular Routers   │
                  │   Deterministic Financial Engines       │
                  └──────────┬──────────────────┬───────────┘
                             │                  │
               SQLAlchemy    │                  │  Redis Client
               Direct / Pool │                  │  Caching
                             ▼                  ▼
       ┌───────────────────────────────┐  ┌───────────────────────┐
       │     POSTGRESQL 15+ DATABASE   │  │   REDIS IN-MEMORY     │
       │ Schema Namespaces:            │  │ Snapshot Screener     │
       │  - `core`: Companies, Sectors │  │ Cache, Rate Limits,   │
       │  - `fundamentals`: 10Y Statements│ Session Store       │
       │  - `market_data`: Prices, Tech│  └───────────────────────┘
       │  - `users`: Accounts, Portfolios│
       │  - `ops`: Ingestion Ledgers   │
       └───────────────▲───────────────┘
                       │ Bulk Upsert
       ┌───────────────┴───────────────┐
       │   BACKGROUND WORKERS & CRON   │
       │   `app/worker.py` Ingestion   │
       │   - IndianAPI REST Client     │
       │   - NSE Bhavcopy OHLC Parser  │
       │   - Screener Cache Rebuilder  │
       └───────────────────────────────┘
```

---

## 2. Frontend Architecture Deep-Dive (`frontend/`)

### A. Next.js App Router Structure
- **Framework:** Next.js 16.2.12 with React 19 / Server Components.
- **Key Route Handlers:**
  - `src/app/page.tsx`: Editorial markets overview and quick search launcher.
  - `src/app/stocks/[slug]/page.tsx`: Server-rendered canonical equity intelligence dossier (`generateMetadata`, parallel server fetches via `Promise.all`).
  - `src/app/screener/page.tsx`: High-performance screener table with frozen symbol columns, AST query interpreter, and custom formula presets.
  - `src/app/global/page.tsx`: Master Global Markets Intelligence platform (15 institutional pillars, money flow diagrams, 2D scatter matrix).
  - `src/app/compare/page.tsx`: Multi-stock comparison studio with rebased normalized return overlays.
  - `src/app/market/page.tsx`: Sector rotation, index breadth, FII/DII institutional flows.
  - `src/app/funds/page.tsx`: Mutual funds performance, category overlap, and expense ratio analytics.
  - `src/app/portfolio/page.tsx` & `src/app/watchlist/page.tsx`: Authenticated investor tracking.

### B. Design System & Token Governance
- **Tailwind Tokens:** Enforced via custom ESLint AST plugin in `eslint.config.mjs`.
- **Semantic Rule:** Direct raw Tailwind colors (e.g., `text-emerald-500`, `bg-red-500`) are banned. All components strictly consume:
  - `text-gain`, `bg-gain/10`, `border-gain/30`
  - `text-loss`, `bg-loss/10`, `border-loss/30`
  - `text-warning`, `bg-warning/10`, `border-warning/30`
  - `text-accent`, `bg-accent/10`, `border-accent/30`
  - `text-brand-primary`, `bg-brand-primary/10`
  - `text-surface-text-primary`, `text-surface-text-secondary`, `text-surface-text-muted`
- **Theme Parity:** Full dark/light mode parity managed via `ThemeProvider.tsx` and CSS custom properties (`globals.css`).

---

## 3. Backend Architecture Deep-Dive (`backend/`)

### A. Service Layer Structure (`app/services/`)
- **`company_detail.py` (50 KB):** Central aggregation engine. Assembles 10-year financials, quarterly trends, shareholding patterns, insider trading, and corporate actions.
- **`forensic_scores.py` (13 KB):**
  - Piotroski F-Score (0-9) evaluating Profitability, Leverage, and Operating Efficiency.
  - Altman Z''-Score calibrating emerging market insolvency risk:
    $$Z'' = 6.56(X_1) + 3.26(X_2) + 6.72(X_3) + 1.05(X_4)$$
  - Beneish M-Score detecting financial reporting anomalies (DSRI, GMI, AQI, SGI, DEPI, SGAI, TATA, LVGI).
  - CAMEL scorecard for banking and financial institutions.
- **`valuation_models.py` (12.5 KB):**
  - 2-Stage DCF model with terminal value calculation and 5x5 WACC vs terminal growth sensitivity matrix.
  - Reverse DCF calculating the market-implied 5-year FCF CAGR embedded in current market price.
  - Historical statistical PE and PB valuation bands (±1σ, ±2σ channels).
  - Graham Number and Peter Lynch fair value multiples.
- **`financial_health.py` (6 KB):** Deterministic evaluation of corporate balance sheet strength, solvency, and operational margins.
- **`factor_rankings.py` (6.3 KB):** Computes multi-factor percentiles across Quality, Value, Growth, and Momentum (QVGM).
- **`screener/`:** Whitelisted AST expression evaluator (zero `eval()` / `exec()`). Safely evaluates boolean expressions like `roce > 20 AND pe < 30 AND debt_to_equity < 0.5`.

---

## 4. Database Architecture (`PostgreSQL`)

The database utilizes clear schema-namespacing to isolate domain responsibilities:

| Schema | Core Tables | Responsibility |
|---|---|---|
| `core` | `companies`, `sectors`, `industries` | Canonical metadata, symbol master list, exchange listings (NSE/BSE). |
| `fundamentals` | `annual`, `quarterly`, `shareholding_patterns` | 10-year audited financial statements, balance sheets, cash flows, and shareholding patterns. |
| `market_data` | `price_history`, `valuation_history`, `corporate_actions`, `dividends`, `stock_forecasts`, `target_prices` | Daily OHLCV series, technical indicators, analyst consensus, and corporate action adjustments. |
| `users` | `accounts`, `watchlists`, `portfolios`, `user_screens`, `alerts` | User authentication, personalized research workspaces, encrypted credentials. |
| `ops` | `ingest_ledgers`, `api_audit_logs` | Background pipeline tracking, data freshness timestamps, and health audits. |

---

## 5. Architectural Strengths & Bottlenecks

### Strengths
1. **Zero Client-Side Calculation Drift:** All core accounting formulas are executed centrally in Python on the server, guaranteeing identical numbers across web, API, and export formats.
2. **Separation of Ingestion from User Request:** Background workers (`worker.py`) poll IndianAPI and NSE Bhavcopy asynchronously; user API requests read exclusively from indexed PostgreSQL and cached Redis layers.
3. **Strict Validation Before Storage:** Pydantic models strip unapproved third-party fields before database entry.

### Bottlenecks & Gaps to Address
1. **Unified Diagnostic Engine:** Currently, `company_detail.py`, `forensic_scores.py`, and `valuation_models.py` operate as separate endpoints. The frontend must issue 6 parallel network calls to construct the full dossier.
2. **Historical Delta Engine:** The backend stores annual and quarterly rows, but lacks a dedicated `what_changed.py` service that calculates period-over-period delta vectors (YoY and QoQ) and translates them into material diagnostic conclusions.
3. **Thesis Persistence Schema:** The `users` schema has `watchlists` and `portfolios`, but lacks a structured `investment_theses` table to store bull/bear arguments, key assumptions, and review dates.
