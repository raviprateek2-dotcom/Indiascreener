# WS1 Data Integrity Audit Summary

Generated: 2026-11-27T10:17:10.621Z
Mode: Full Universe (4972 companies)
API Origin: https://rea-screener.vercel.app

## 1. Locked Data Integrity Score

- **Final Score**: **85.8 / 100**
- **Accuracy** (35%): 100.0%
- **Completeness** (25%): 43.3%
- **Freshness** (25%): 100.0%
- **Consistency** (15%): 99.9%

## 2. Defect Counts by Severity

- **Critical**: 0
- **High**: 0
- **Medium**: 6287
- **Low**: 2645

## 3. Universe Reconciliation

- **DB Total Rows**: 4972
- **Universe Tags**: {"MAINBOARD_ACTIVE":4651,"INACTIVE_OR_NO_PRICE":321}
- **Duplicate Symbols**: 0
- **Duplicate ISINs**: 0
- **Invalid ISIN Format**: 0

## 4. Frontend & Endpoint Checks

- `/api/v1/status`: HTTP 200 (overall_status: FRESH)
- `/api/v1/companies/market/indices`: HTTP 200 (6 indices)
- `/api/v1/feed`: HTTP 200 (10 items)
- `/api/v1/companies/intel/bulk-deals`: HTTP 200 (50 deals)
- `/api/v1/companies/sectors/all`: HTTP 200 (26 sectors)
- `/api/v1/screener/prebuilt`: HTTP 200 (8 screens)

## 5. Synthetic-Data & Static Bundle Scan

- **Benford's Law (Annual Sales First Digit, n=1699)**: Digit 1: observed 28.3% vs Benford 30.1% | Digit 2: observed 17.2% vs Benford 17.6% | Digit 3: observed 12.0% vs Benford 12.5% | Digit 4: observed 11.2% vs Benford 9.7% | Digit 5: observed 8.5% vs Benford 7.9% | Digit 6: observed 7.2% vs Benford 6.7% | Digit 7: observed 5.4% vs Benford 5.8% | Digit 8: observed 5.4% vs Benford 5.1% | Digit 9: observed 4.9% vs Benford 4.6%
- **Repo Static Pattern Hits (6)**:
  - `src/screener/ingestion/fullUniverse.ts:135` [Math.random]: `mcap = Math.round(20000 + Math.random() * 150000);`
  - `src/screener/ingestion/fullUniverse.ts:137` [Math.random]: `mcap = Math.round(5000 + Math.random() * 15000);`
  - `src/screener/ingestion/fullUniverse.ts:139` [Math.random]: `mcap = Math.round(500 + Math.random() * 4500);`
  - `src/screener/ingestion/fullUniverse.ts:141` [Math.random]: `mcap = Math.round(15 + Math.random() * 485);`
  - `src/screener/ingestion/fullUniverse.ts:265` [synthetic_source_tag]: `'SYNTHETIC_UNIVERSE'`
  - `src/screener/ingestion/fullUniverse.ts:291` [synthetic_source_tag]: `'SYNTHETIC_UNIVERSE'`

## 6. Recommended Actions per Defect Class

- **Altman Z-Score on Banks/NBFCs (High)**: Hide / return `N/A` for financial-sector companies in WS2.
- **Generic Fallback Pros/Cons (Low)**: Replace generic fallback with metric-cited rule or omit in WS2.
- **Missing XBRL / Price History on Small-Caps (Medium)**: Apply Coverage Policy (`Limited data` badge or hide from screener until backfilled).
- **Critical Mismatches (Critical)**: Fix producing pipeline / Bhavcopy vs `companies.current_price` sync in WS2 before UI merge.
