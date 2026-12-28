# Remediation working-tree verification — 28 Dec 2026

## Provenance

Repository: Indiascreener (formerly Indiscreener; stable GitHub repository ID 1327519488). Branch: fix/indiscreener-audit-p0-p1. Before this remediation batch the remote branch pointed at 90715fa2b78298d7dd62637ca6136f714bde6ce9, four commits ahead of bb897291799d2b8c82861d10670a5f94f066d3b7 and zero behind. All four commit IDs and subjects were confirmed. A clean, single-branch shallow checkout at the exact remote head was used for the working-tree changes. The original Windows worktree was not changed. The independent prior report for Indiscreener-Source was on a different repository and is not evidence for this target.

## Executed verification

Local environment used Node v24.24.0 and npm 11.21.3, install scripts disabled for the locked dependency installation, with no configured production database/Redis/AI provider credentials. API-origin overrides pointed at loopback. The local runtime did not provide Docker, PostgreSQL or Redis executables.

| Command / check | Result | Evidence boundary |
| --- | --- | --- |
| Root npm ci --ignore-scripts | PASS; 474 packages installed | Local dependency install |
| Web npm ci --ignore-scripts | PASS; 84 packages installed | Local dependency install |
| node scripts/audit/check_no_synthetic_ui.mjs | PASS | Guard also ran independently on all 114 applicable source/guard blobs from the original head; exact Git blob SHA match 114/114 |
| python -m unittest discover -s pipeline/tests -v | PASS, 8 tests | Mocked/offline Telegram transport, calendar and publisher safety |
| node scripts/sync-screener-profiles.mjs --check | PASS | Repository profile synchronization |
| npm run typecheck | PASS | Root typecheck rerun after TypeScript calendar changes |
| npx oxlint src/screener tests/screener --quiet | PASS | Screener lint |
| Vitest selected offline suites, no file parallelism | PASS, 15 files / 64 tests | Analytics, formula, calendar, EOD pipeline, scheduler mock, status, research fixture and other isolated tests |
| Vitest auditRemediation.test.ts -t E66 | PASS, 3 tests; 20 filtered out | Mocked DB and non-trading/uncovered-year behavior; not full integration verification |
| Web npm run typecheck | PASS | Generated tsbuildinfo ignored |
| Web npm test | PASS, 4 files / 25 tests | Web unit tests |
| Web npm run build | PASS; Next.js 15.5.31, 26/26 static pages generated | Built against loopback API origin, without a running real backend. Edge runtime static generation warning was non-blocking. |
| git diff --check / git diff --cached --check | PASS | Whitespace and tracked cache removal |
| Docker production image build, migrations down/up/v2/v3, seed, universe, full DB/Redis integration suite | NOT RUN LOCALLY | Disposable PostgreSQL 16 and Redis 7, Docker not present. Extended CI gate configured for the exact remediation branch. |
| Live/staging API payload, paired identities, load or provider checks | NOT EXECUTED | Requires authorized isolated staging/owner evidence |

An expanded offline run initially failed one research filing-citation test because its one-shot mock fell through to an actual loopback PostgreSQL lookup. The fixture now supplies deterministic responses for all its entity queries and the same test's citation assertions remain in place. The rerun passed all 64 selected tests. No live data was fetched for this test.

### Web route bundle evidence (A058–A063 partial only)

Production build output recorded first-load JS shared by all routes = 103 kB. Selected high-traffic routes: home 188 kB; companies 181 kB; company detail 213 kB; screener 195 kB; market 190 kB; sectors 182 kB; research 141 kB; status 179 kB; watchlist 186 kB. These are build-reported bundle sizes, not runtime latency/load/stress or physical-device UX measurements. The frontend files/dependencies were unchanged after the build; subsequent changes were backend calendar/test code and documentation.

## Release disposition

F24 source change implemented and verified against the local target: tracked generated cache removed, ignored, no new tracked cache after typecheck/build. Remote closure requires successful push and verification on the resulting branch.

F20 alert failure/redaction hardened, automated offline tests passed; approved feed worker, credentials and delivery trace remain pending. E66 calendar guards implemented and tested, including a missing-year test; avoid adding an upcoming calendar without verified exchange sources. Live holiday cleanup still pending. Python staging fixture is not an official calendar and year presence does not guarantee completeness.

F08/F95 candidates and fenced incident resolution prepared; F88, F52, F89, F90, F91, F25, F54, F48, F96 remain approval/evidence-dependent. See screener-audit-operations.md for details. The 96-finding December report, original 250-area definitions, staging evidence and six owner/external records are still missing; do not infer completion.

Release is **NO-GO** until target CI/full migration and integration gate, authorized production operations, required staging tests and independent approval are complete. No production mutation or deployment was performed for this batch.
