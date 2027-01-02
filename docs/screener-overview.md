# Indiscreener

Indian equity research and screening platform. This repository contains the TypeScript API and equity analytics, Next.js web application, Python market-data pipeline, and Vercel scheduled entrypoints.

## Start here

- [Local development and CI runbook](screener-runbook.md): isolated database and cache, migrations, seeds, verification and web build.
- [Audit operations and change gates](screener-audit-operations.md): production recovery branches, runtime roles, market data repair, provider evidence and owner approvals.
- [Remediation verification record](screener-audit-verification.md): local test scope and unresolved production evidence.

## Repository map

| Directory            | Responsibility                                               |
| -------------------- | ------------------------------------------------------------ |
| `apps/web/`          | Next.js application                                          |
| `src/screener/`      | API, analytics, ingestion, persistence and schema migrations |
| `api/schedules/`     | Vercel scheduled job handlers                                |
| `pipeline/`          | Exchange EOD ingestion, validation, publication and alerts   |
| `tests/screener/`    | Unit, integration and regression tests                       |
| `.github/workflows/` | CI and data workflow definitions                             |

## Production safety

Use the documented disposable local database and Redis for test and seed operations. Do not run rollback migrations, synthetic seeds or load tests against production. Production schema/data changes need a verified recovery point and explicit approval. Deploy only after required CI and review on the exact commit, with scoped non-owner credentials and approved provider configuration. Do not assume an audit finding is closed because a local test passed.
