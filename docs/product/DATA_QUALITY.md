# Data Quality & Integrity: Indiscreener

## Verification Matrix & Audit Results

| Data Dimension | Criteria & Quality Gate | Audit Result | Status |
| :--- | :--- | :--- | :---: |
| **Completeness** | 998 active companies indexed across NSE and BSE. | 998 / 998 companies populated with profiles, market caps, sectors, and industries. | 🟢 PASS |
| **Accuracy** | Financial ratios match authentic corporate balance sheets and audited P&L filings. | Golden unit test cases verify ROCE, ROE, P/E, P/B, and Debt/Equity calculations. | 🟢 PASS |
| **Freshness** | Live price updates, corporate actions, and technical indicators up to date. | Daily price series (1,425,040 rows) and technical indicators fully populated. | 🟢 PASS |
| **Deduplication** | 10-year historical tables contain exactly 1 row per fiscal year without duplicates. | `dedup_annual_rows` applied across export, health, DCF, and forensic services. | 🟢 PASS |
| **Zero Synthetic Data** | Missing values render as em-dash `—` rather than fabricated zeroes or placeholder guesses. | Enforced in `format.ts` and verified across 105 frontend test suites. | 🟢 PASS |
| **Compliance** | Zero buy/sell recommendations or algorithmic trading signals. | Audited in test suites (`expect(body).not.toMatch(/\b(buy|sell|score|recommend)\b/i)`). | 🟢 PASS |
| **Unit Consistency** | Indian Crores (`Cr`), Lakhs (`L`), and ₹ INR formatting across all financial screens. | Enforced via `formatIndianCurrencyScaled` and `formatCurrency`. | 🟢 PASS |
