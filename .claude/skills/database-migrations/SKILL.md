---
name: database-migrations
description: Database migration patterns for IndiScreener's schema-namespaced PostgreSQL — safe schema changes, zero-downtime deployments, and PgBouncer considerations. Activate when writing migrations.
metadata:
  origin: ECC (adapted for IndiScreener)
---

# Database Migration Patterns — IndiScreener

## IndiScreener-Specific Rules

- **Bypass PgBouncer**: Run migrations with direct-to-postgres `DATABASE_URL` (see README.md Getting Started step 3)
- **Schema namespaces**: `core`, `market_data`, `fundamentals`, `content`, `users`, `ops`
- **Never mix DDL and DML** in one migration

## Migration Safety Checklist

- [ ] Migration bypasses PgBouncer (direct connection)
- [ ] New columns are nullable or have defaults
- [ ] Indexes created concurrently on existing tables
- [ ] Data backfill is separate from schema change
- [ ] Tested against production-sized data
- [ ] Rollback plan documented

## PostgreSQL Patterns

### Adding a Column Safely

```sql
-- GOOD: Nullable column, no lock
ALTER TABLE market_data.daily_prices ADD COLUMN open_price NUMERIC;

-- GOOD: With default (Postgres 11+ is instant)
ALTER TABLE users.watchlists ADD COLUMN is_default BOOLEAN NOT NULL DEFAULT false;

-- BAD: NOT NULL without default (locks table, rewrites all rows)
ALTER TABLE core.companies ADD COLUMN sector TEXT NOT NULL;
```

### Adding an Index Without Downtime

```sql
-- GOOD: Non-blocking
CREATE INDEX CONCURRENTLY idx_daily_prices_symbol
  ON market_data.daily_prices (symbol);

-- Note: CONCURRENTLY cannot run inside a transaction block
```

### Large Data Migrations (Batch)

```sql
DO $$
DECLARE
  batch_size INT := 10000;
  rows_updated INT;
BEGIN
  LOOP
    UPDATE market_data.daily_prices
    SET normalized_close = close_price
    WHERE id IN (
      SELECT id FROM market_data.daily_prices
      WHERE normalized_close IS NULL
      LIMIT batch_size
      FOR UPDATE SKIP LOCKED
    );
    GET DIAGNOSTICS rows_updated = ROW_COUNT;
    EXIT WHEN rows_updated = 0;
    COMMIT;
  END LOOP;
END $$;
```

## Zero-Downtime Strategy

```
Phase 1: EXPAND — Add new column (nullable/default), deploy app writing to both
Phase 2: MIGRATE — Backfill, app reads from new column
Phase 3: CONTRACT — Drop old column in separate migration
```

## Anti-Patterns

| Anti-Pattern | Fix |
|-------------|-----|
| Manual SQL in production | Always use migration files |
| Running through PgBouncer | Use direct-to-postgres connection |
| NOT NULL without default | Add nullable, backfill, then constrain |
| Inline index on large table | CREATE INDEX CONCURRENTLY |
| Schema + data in one migration | Separate migrations |
