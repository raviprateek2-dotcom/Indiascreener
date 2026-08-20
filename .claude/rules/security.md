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
- [ ] IndianAPI responses parsed through allowlist before storage
- [ ] `/stock_forecasts` and `/stock_target_price` shown with analyst-estimate disclaimers
- [ ] Error messages don't leak sensitive data
- [ ] Rate limiting on public endpoints

## Secret Management

- NEVER hardcode secrets in source code
- ALWAYS use environment variables or Docker secrets
- Validate required secrets at startup
- Rotate any secrets that may have been exposed

## IndiScreener-Specific Security

- Screener query evaluator: whitelisted structured interpreter ONLY
- IndianAPI responses: allowlist-parsed before storage, never raw-stored
- All analyst/forecast data displayed with disclaimers (not investment advice)

## Security Response Protocol

If security issue found:
1. STOP immediately
2. Use **security-reviewer** agent
3. Fix CRITICAL issues before continuing
4. Rotate any exposed secrets
