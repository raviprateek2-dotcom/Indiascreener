# WS8 Rollout, Monitoring & Rollback Runbook

## Release Path

1. **Local Verification**: `tsc --noEmit`, `vitest`, `next build`, `npm run screener:test`, and `node scripts/audit/check_no_synthetic_ui.mjs`.
2. **Staging / Preview**: Deploy `apps/web` preview URL and verify `/`, `/company/TCS`, `/screens`, `/status`, `/glossary`, `/pricing`, `/legal`.
3. **10% Canary → 100% Production**: Promote behind feature flags in `config/feature_flags.yaml`.

## Rollback Procedure

- Toggle the affected flag in `config/feature_flags.yaml` to `false`, OR re-alias the previous known-good Vercel deployment:
  `npx vercel rollback <previous-deployment-url>`

## 14-Day Post-Release Monitoring

- API `5xx` error rate & p95 latency (`/api/v1/*`)
- Core Web Vitals (`LCP <= 2.5s`, `INP <= 200ms`, `CLS < 0.1`)
- Weekly WS1 Data Integrity Score & open Critical/High defect counts
- Data-defect reports via `Report a data issue`
