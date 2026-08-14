# Security Guidelines — IndiScreener

## Mandatory Security Checks

Before ANY commit:
- [ ] No hardcoded secrets (API keys, passwords, tokens)
- [ ] All user inputs validated
- [ ] SQL injection prevention (parameterized queries)
- [ ] XSS prevention (sanitized HTML)
- [ ] Auth tokens in httpOnly secure cookies only (never localStorage)
- [ ] Per-user data isolation at query level (watchlist, alerts, screens, portfolio)
- [ ] No `eval`/`exec` on user-influenced input
- [ ] IndianAPI responses field-stripped before storage (allowlist pattern)
- [ ] No calls to `/stock_forecasts` or `/stock_target_price`
- [ ] Error messages don't leak sensitive data
- [ ] Rate limiting on public endpoints

## Secret Management

- NEVER hardcode secrets in source code
- ALWAYS use environment variables or Docker secrets
- Validate required secrets at startup
- Rotate any secrets that may have been exposed

## IndiScreener-Specific Security

- Screener query evaluator: whitelisted structured interpreter ONLY
- IndianAPI field stripping: allowlist before storage, never denylist at read time
- Forbidden API fields: `analystView`, `recosBar`, `riskMeter`, `futureExpiryDates`, `futureOverviewData`, `activeStockTrends`, `overall_rating`, `short_term_trends`, `long_term_trends`, `overallRating`, `shortTermTrends`, `longTermTrends`

## Security Response Protocol

If security issue found:
1. STOP immediately
2. Use **security-reviewer** agent
3. Fix CRITICAL issues before continuing
4. Rotate any exposed secrets
