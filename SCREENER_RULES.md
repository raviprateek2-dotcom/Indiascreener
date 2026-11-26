# Rhea Screener Engineering & Data Rules

1. **Zero Hardcoded Financial Figures:** Every financial, price, shareholding, and deal value must originate from a verified fixture or exchange/filing ingestion source and carry explicit `source` and `as_of` metadata.
2. **EOD Data & Exact Decimal Math:** Use End-of-Day (EOD) market data only. Represent all monetary, ratio, and share-count math with `decimal.Decimal` (Python) or `ExactDecimal` / PostgreSQL `NUMERIC` (TypeScript/SQL).
3. **Non-Advisory Compliance:** Never render investment advice, buy/sell recommendations, or price targets. Preserve SEBI non-advisory disclosures across all UI pages and APIs.
4. **Idempotent, Fail-Closed Pipelines:** Every pipeline stage (`ingest.py`, `validate.py`, `publish.py`, `check_freshness.py`, `backfill.py`) must be idempotent and exit non-zero on failure. Failed validation blocks publishing.
5. **Freshness Thresholds:** Every dataset must declare its freshness threshold in `freshness.yaml`, update `status.json` on publish, and flag stale data in `/status` and UI freshness badges.
