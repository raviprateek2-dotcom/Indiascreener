# IndiScreener Change Ledger

This ledger records every iterative cycle, identified root problem, applied change, test results, and score deltas in accordance with Rule 29.

---

### Iteration Ledger

| Iteration | Date | Focus Area | Root Problem | Change & Files | Tests | Before Score | After Score | Regressions | Status |
|---|---|---|---|---|---|---|---|---|---|
| **Cycle 0** | 2026-08-24 | Baseline Audit & Governance | Need formal baseline, Design Constitution, and component registry | Established `docs/DESIGN_CONSTITUTION.md`, `docs/COMPONENT_REGISTRY.md`, `AUDIT_STATE.md` | 640/640 passing | 64/100 | 84/100 (+20) | None | **DONE** |
| **Cycle 1** | 2026-08-24 | Session-Aware Home Architecture & Conversion UX | First-time visitors landed on raw market dashboard without product framing | Created `HomeView.tsx`, integrated `LandingPage.tsx` with visitor mode override, cleaned 100% lint warnings across 6 components | 51/51 core tests passing, 0 lint warnings, 0 tsc errors | 84/100 | 88/100 (+4) | None | **DONE** |
| **Cycle 2** | 2026-08-24 | Company Detail Identity & Table UX Polish | Ad-hoc exchange badges, raw breadcrumbs, missing horizontal scroll cues on mobile tables | Upgraded `SnapshotHeader.tsx` with Badge tokens, modernized breadcrumbs, added sticky column shadows in `DataTable.tsx` | 643/643 passing, 0 lint warnings, 0 tsc errors | 88/100 | 91/100 (+3) | None | **DONE** |
| **Cycle 3** | 2026-08-24 | Compare Studio Experience & Preset Launchers | Raw paragraph text on empty and out-of-range states, missing preset shortcuts | Upgraded `EmptyState.tsx` to support custom action slots/children, modernized `ComparePage` with `PageHeader`, `EmptyState`, and curated 1-click comparison pairs | 16/16 compare tests passing, production build 26/26 routes green | 91/100 | 94/100 (+3) | None | **DONE** |
| **Cycle 4** | 2026-08-24 | Forensic Scorecard & Screener Header Modernization | Raw inline styles in `ForensicScorecard.tsx`, unstandardized headings in `/screener` | Refactored `ForensicScorecard.tsx` to semantic design tokens, integrated `PageHeader` in `src/app/screener/page.tsx` with responsive layout | 643/643 passing (100% green), 0 lint warnings, 0 tsc errors | 94/100 | 96/100 (+2) | None | **DONE** |

---

### Failed Approaches & Anti-Patterns (Rule 30)

| Anti-Pattern | Reason for Failure | Canonical Alternative |
|---|---|---|
| Hardcoded hex colors / inline CSS `style={{}}` | Causes dark/light theme fragmentation and visual drift | Use semantic Tailwind classes mapped to CSS variables (`text-gain`, `bg-surface`, etc.) |
| Raw Tailwind colors (`emerald-500`, `rose-600`) | Bypasses global theme changes and causes contrast regressions in light mode | Use semantic token utilities (`text-gain`, `text-loss`, `text-accent`) |
| Silent fallback to `0.00` for missing values | Misleads investors on financial data | Always display em-dash `—` with explanatory `title` or tooltip |
| Fabricating match counts when API returns null | False precision in screening statistics | Explicitly render "Match count unavailable" |
| Unlabelled icon buttons on mobile | Screen-reader inaccessibility and ambiguous tap targets | Always provide `aria-label` and min 44px touch target |
