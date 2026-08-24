# IndiScreener Regression Ledger & Defect Tracking

**Version:** 1.0 (August 2026)  
**Status:** Canonical Regression History & Guardrail Catalog  
**Enforcement:** Rule 20 & Rule 21 (Always Verify & Always Regression Test)

---

## 1. Verified Regressions & Mitigations

| Incident ID | Discovered In | Description | Root Cause | Automated Test / Guardrail | Resolution Status |
|---|---|---|---|---|---|
| **REG-01** | Cycle 5 | `NameError: idx_list` during Cap-Tier refactoring. | Incomplete variable renaming when extracting shared cap-tier classification helper. | Immediate post-change test run caught the error before deployment; verified in `test_company_detail.py`. | **FIXED & GUARDED** |
| **REG-02** | Cycle 8 | `TypeError: '<' not supported between instances of 'NoneType' and 'datetime.date'` in `forensic_scores.py`. | Switching Python-level `sorted(annuals, key=lambda a: a.reported_date)` on a nullable column caused failure when mock test fixtures left `reported_date` as `None`. | Replaced sort key with null-safe sentinel: `key=lambda a: a.reported_date or dt.date.min`. Guarded in `test_financial_export.py` and `test_portfolio_doctor.py`. | **FIXED & GUARDED** |
| **REG-03** | Cycle 8 | `AssertionError: assert 3 > 73` in `test_factor_rankings.py`. | Test fixture `_seed_annual_years` did not populate `reported_date`, causing `screener/snapshot.py`'s `annual_history` window function to tie on `NULL` and order arbitrarily. | Updated test fixture to seed authentic Indian FY `reported_date` timestamps (`03-31`). Guarded in `test_factor_rankings.py`. | **FIXED & GUARDED** |
| **REG-04** | Cycle 9 | Flaky test assertion in `test_technical_scanner.py` against live shared DB snapshot rebuild. | Synthetic test rows with modest RSI values were crowded out of top-12 relevance results by real companies in the dev database. | Hardened test assertions to use extreme values (RSI 10, 95) and assert on count/existence rather than volatile ranking. Guarded in `test_technical_scanner.py`. | **FIXED & GUARDED** |

---

## 2. Regression Testing Protocols

1. **Untargeted Full Suite Runs:** Before closing any iteration, the complete backend suite (`pytest`, 670+ tests) and frontend suite (`npm test -- --run`, 643 tests) must run in their entirety.
2. **Null-Safety Inspection:** Any change touching database column sorts or date arithmetic must explicitly test `None` values and missing keys.
3. **Cross-Component Blast Radius:** When modifying shared services (`screener/snapshot.py`, `cap_tier.py`, `market_pulse.py`), verify all downstream consumers across both frontend and backend.
