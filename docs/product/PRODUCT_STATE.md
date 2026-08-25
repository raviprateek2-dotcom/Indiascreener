# Product State: Indiscreener

## Current Operational & Architecture State

```mermaid
graph TD
    Client["Next.js 14 App Router (Port 3000)<br>• React 18, Tailwind CSS, Recharts, Radix UI<br>• Theme: Light / Dark / System<br>• LocalStorage State Persistence"]
    
    API["FastAPI Backend (Port 8000)<br>• Async SQLAlchemy, Pydantic v2<br>• REST Routers: /companies, /screener, /portfolio, /market, /mutual_funds, /commodities, /auth, /admin"]
    
    DB["PostgreSQL 16 (Port 5432)<br>• 998 Companies, 1.42M Prices/Indicators, 21.4K Financial Filings"]
    
    Cache["Redis Cache (Port 6379)<br>• Sub-millisecond Screener Query Cache & Rate Limiting"]
    
    Client --> API
    API --> DB
    API --> Cache
```

### Module Status Matrix

| Module | Route / Component | Operational Status |
| :--- | :--- | :--- |
| **Global Search** | [`CommandPalette.tsx`](file:///c:/FP/frontend/src/components/CommandPalette.tsx) (`⌘K`) | 🟢 Multi-Asset Active (Stocks, MCX, Funds, Ace Investors) |
| **Stock Detail Dossier** | [`StockDetailDossier.tsx`](file:///c:/FP/frontend/src/components/StockDetailDossier.tsx) | 🟢 4-Pillar Executive Verdict, 10Y Statements, Ratios, DCF |
| **Valuation Studio** | [`DcfCalculator.tsx`](file:///c:/FP/frontend/src/components/DcfCalculator.tsx) | 🟢 Interactive 2D Matrix, Valuation Spectrum, CAPM Drawer |
| **Financial Export** | [`ExportExcelButton.tsx`](file:///c:/FP/frontend/src/components/ExportExcelButton.tsx) | 🟢 1-Click 5-Sheet Institutional Excel Workbook Generator |
| **Peer Comparison** | [`CompareValuationSpread.tsx`](file:///c:/FP/frontend/src/components/CompareValuationSpread.tsx) | 🟢 6 Multiple Tabs, Dynamic Peer Median Benchmarking |
| **Screener Studio** | [`page.tsx`](file:///c:/FP/frontend/src/app/screener/page.tsx) | 🟢 Compact/Comfortable Density, 16 Custom Columns |
| **Market Intelligence** | [`MarketRegimeAndSurge.tsx`](file:///c:/FP/frontend/src/components/home/MarketRegimeAndSurge.tsx) | 🟢 Regime Detection, Sector Matrix, Corporate Actions |
| **Mutual Funds Studio** | [`/funds`](file:///c:/FP/frontend/src/app/funds/page.tsx) | 🟢 Fund Categories, Overlap X-Ray, NAV Performance |
| **Commodities Studio** | [`/commodities`](file:///c:/FP/frontend/src/app/commodities/page.tsx) | 🟢 MCX Futures, Spot Prices, Contract Unit Specs |
| **Portfolio Doctor** | [`PortfolioDoctorWidget.tsx`](file:///c:/FP/frontend/src/components/PortfolioDoctorWidget.tsx) | 🟢 Risk Matrix, Alpha Chart, Concentration Advisor |
| **Tax-Loss Harvesting** | [`TaxLossHarvestingWidget.tsx`](file:///c:/FP/frontend/src/components/TaxLossHarvestingWidget.tsx) | 🟢 FY26 Capital Gains Offset Calculator (STCG/LTCG) |
