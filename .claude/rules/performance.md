# Performance Guidelines — IndiScreener

## Build Troubleshooting

If build fails:
1. Use **build-error-resolver** agent
2. Analyze error messages
3. Fix incrementally
4. Verify after each fix

## Database Performance

- Index all WHERE/JOIN columns
- Use EXPLAIN ANALYZE for complex screener queries
- Cursor pagination for stock lists
- Redis caching for IndianAPI data
- Batch operations for multi-stock fetches

## Frontend Performance

- Memoize Recharts data transformations
- Virtualize long stock lists (100 Nifty companies)
- Lazy load heavy chart components
- Code split at route level

## API Performance

- Parallel independent requests with `Promise.all`
- Debounce search/filter inputs (300ms)
- Redis cache layer for computed screener results
- Background job efficiency for IndianAPI refresh

## Context Window Management

Lower context sensitivity tasks:
- Single-file edits
- Independent utility creation
- Documentation updates
- Simple bug fixes
