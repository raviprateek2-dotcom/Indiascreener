# Data Lineage: Indiscreener

## End-to-End Data Pipeline Architecture

```mermaid
graph TD
    Sources["External Upstream APIs<br>• NSE / BSE Official Feeds<br>• MCX Commodity Feeds<br>• AMFI Mutual Fund NAV Portal<br>• Corporate Filings & MCA Disclosures"]
    
    Ingest["Ingestion Services (Python / FastAPI)<br>• update_all_live_data.py<br>• annual_utils.py (dedup_annual_rows)<br>• deduplication & period key normalization"]
    
    DB["PostgreSQL 16 Tables<br>• companies (998 records)<br>• daily_prices (1.425M records)<br>• technical_indicators (1.425M records)<br>• financial_statements (21.4K filings)<br>• corporate_actions (73.8K records)<br>• mutual_funds (268 schemes)<br>• commodities (3.3K contracts)"]
    
    Services["Core Analytics & Scoring Services<br>• forensic_scores.py (Piotroski, Altman, CAMEL)<br>• financial_health.py (Governance radar, pledge tiers)<br>• dcfCalculator.ts & financial_export.py (10Y Models)<br>• super_investors.py (Ace portfolios)"]
    
    Cache["Redis In-Memory Cache (Port 6379)<br>• Screener query memoization<br>• Sub-millisecond snapshot caching"]
    
    Frontend["Next.js 14 Frontend Views<br>• Stock Detail Dossier (/stocks/[slug])<br>• Screener Studio (/screener)<br>• Compare Studio (/compare)<br>• Command Palette (⌘K)"]
    
    Sources --> Ingest
    Ingest --> DB
    DB --> Services
    Services --> Cache
    Cache --> Frontend
    Services --> Frontend
```

---

## Normalization & Deduplication Standards

1. **Annual Period Key Normalization (`annual_utils.py`):**
   - Standardizes fiscal periods (`"2023-2024"`, `"FY24"`, `"FY2024"`) to canonical ending fiscal year dates (`2024-03-31`).
   - Prioritizes authentic hyphenated corporate filings over legacy abbreviated records.
2. **Missing Data Handling:**
   - Strict absence of synthetic filler values. Absent values render as `null` in API JSON payloads and format as `—` (em-dash) in the UI.
