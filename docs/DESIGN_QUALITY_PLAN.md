# Design-Quality Campaign — Ruthless Plan

**Owner:** Ravi · **Created:** 2026-08-29 · **Status:** proposed (awaiting approval)
**Governing skill:** `.claude/skills/frontend-design-review/SKILL.md`
**Companion docs:** `PRE_DEPLOYMENT_BASELINE.md`, `docs/BUILD_PLAN.md`, `PROJECT_STATUS.md`

> **Thesis.** The product is functionally strong and the design system is real.
> The gap to "premium" is *consistency and finish across 35 surfaces*, not a
> redesign. This plan uses the skills as a **repeatable review instrument** to
> close that gap surface-by-surface, fix-order-first, with zero regressions and
> **zero manufactured work** — a surface that already passes is left alone.

---

## 1. How the skills are actually used (the machinery)

| Skill | When it fires | Output |
|---|---|---|
| **frontend-design-review** | Before writing/reviewing ANY UI surface; once per surface in the campaign; on every UI PR | A findings list (`file:line` + severity) → targeted fixes |
| **compliance-guard** | Any change touching IndianAPI parsing / screener eval / disclaimers | Blocks dilution of the non-negotiables |
| **verify-before-done** | Before marking any surface "done" | Real before/after evidence, not a self-report |
| **e2e-testing** | Phase 0 tooling + per-surface regression | Playwright specs + visual snapshots |
| Rules (`coding-style`, `performance`, `security`, `testing`) | Always | Baseline gates |

**The per-surface loop (the atom of this plan) — run for each route:**
1. **Invoke** `frontend-design-review`, state the surface type (marketing vs product, §1 of the skill).
2. **Diagnose** against the skill's checklist → write findings to the surface's row in the tracker (§7 below) with `file:line` + P-level.
3. **Decide**: if the surface passes, mark ✅ and move on — *do not invent changes*.
4. **Fix** the smallest set of highest-impact findings, working with the existing stack (no font/token/framework swaps).
5. **Verify**: unit test the changed component; load the route at 3 breakpoints (375/768/1440); console clean; a11y quick-check (keyboard + focus + contrast); screenshot diff vs baseline.
6. **Commit** one surface (or one cross-cutting concern) per commit. Never a giant batch.

**Anti-goals (ruthless "do NOT"):** no redesign of clean surfaces; no new fonts/palettes/aesthetics (brutalist/glass/etc. from the source repo stay out); no fabricated data or numbers; no dropped disclaimers; no thinning of data-dense product surfaces; no new dependency without a budget check; no visual change that alters a financial calculation.

---

## 2. Phase 0 — Instrumentation (make quality measurable BEFORE changing anything)

Nothing in this plan ships until we can prove no regression. Build the rails first.

- **0.1 Real CWV in CI** (the one true gap from the audit). Add a CI job: `docker build` the frontend (Dockerfile, `NODE_ENV=production`) → `next start` → Lighthouse CI against the Tier-1 routes. Budgets: **LCP < 2.5s, INP < 200ms, CLS < 0.1**. This is the only place CWV can be measured (local dev container has no Chrome/Lighthouse — see baseline).
- **0.2 Visual-regression baselines.** Extend the existing Playwright suite (`frontend/e2e/`) with screenshot snapshots for every route at 375/768/1440, light+dark. Baseline captured on `main` BEFORE any change; every PR diffs against it. This is the regression backstop for the whole campaign.
- **0.3 Automated a11y gate.** Add `@axe-core/playwright` assertions to the e2e specs (0 serious/critical violations) for Tier-1 + Tier-2 routes.
- **0.4 Bundle budget.** Record the current numbers (3.0 MB JS / 457 KB top chunk / ~161 KB Sentry — from the baseline) as a budget file; CI fails a PR that grows First-Load JS on a route by >10% without justification.
- **0.5 States inventory.** Enumerate the 14 `useAsyncResource` surfaces (+ any manual fetch) into the tracker with a 4-box grid: loading / empty / error / stale. This is the Phase-2 worklist.
- **0.6 Token-debt inventory.** Triage the 55 hardcoded hex occurrences: legitimate (global-error inline tokens, JSON-LD, brand-fixed icons like Google "G") vs. real drift. Only the drift is Phase-5 work.

**Exit criteria for Phase 0:** CI runs Lighthouse + visual-diff + axe on Tier-1; baselines committed; trackers populated. No UI behavior changed yet.

---

## 3. The campaign — phases in fix-order (do not polish a broken foundation)

Each phase is cross-surface for that concern, then we move down. Data/compliance first, polish last — matching the skill's §6.

### Phase 1 — Compliance & data integrity (P0-class, non-negotiable)
- Every screening/signal/analyst surface renders the correct `<Disclaimer />` (+ analyst-estimate variant where forecasts/targets show). Sweep all 35 routes.
- No fabricated data anywhere: audit for hardcoded sample numbers/tickers not sourced from an endpoint or a labeled fixture; missing values render `—`.
- Per-user isolation reflected in UI (no cross-user data leakage in watchlist/alerts/portfolio views).
- **Gate:** `compliance-guard`. **Done when:** a grep + per-surface pass confirms disclaimers present and no unlabeled fake data.

### Phase 2 — States coverage (empty / loading / error / stale)
- For all async surfaces (Phase 0.5 list): loading = shape-matched skeleton (not a bare spinner); **empty ≠ unavailable** (the cold-cache pattern — `snapshot_refreshed_at === null` → "updating", already fixed on the landing, apply everywhere); error = what-failed + is-data-safe + retry, never `alert()`; stale = `StaleDataBanner`.
- **Done when:** every surface in the inventory has all four boxes ticked, verified in the browser by forcing each state.

### Phase 3 — Accessibility
- Keyboard path + visible focus ring on every interactive element; focus order sane; `role="alert"` on surfaced errors; real `alt`; semantic landmarks; skip-to-content; contrast ≥ AA (AAA body — palette already verified, keep it); `prefers-reduced-motion` collapses all non-trivial motion.
- **Gate:** axe (Phase 0.3) at 0 serious/critical + manual keyboard walk of the golden path.

### Phase 4 — Responsive matrix
- Test 320/360/375/390/414/768/1024/1440/1920. Priority: **data tables on mobile** (horizontal scroll in an `overflow-x-auto` container, never body-level; sticky headers; tabular-nums), then modals/dropdowns/charts/nav.
- **Done when:** no body-level horizontal scroll on any route; every multi-column layout has an explicit `<768px` collapse.

### Phase 5 — Design-system consolidation
- Resolve the real token drift from Phase 0.6 (hardcoded hex → tokens); dedupe near-identical component variants; one radius/shadow/spacing scale; verify `useThemeColors` always gets a stable module-level array.
- **Done when:** hardcoded-hex count is only the justified set; a component-consistency pass (buttons/inputs/cards/badges/tables) shows one implementation each.

### Phase 6 — Anti-slop marketing polish (`/`, `/about`, `/pricing`, `/learn`, legal)
- Hero discipline, eyebrow restraint (≤ ceil(sections/3)), layout-family variety (no repeated zigzag/3-col), content density, copy self-audit (kill AI clichés, sentence case, confident error/success copy). *Landing already passes eyebrow + disclaimer — spend effort where the tracker shows real findings.*

### Phase 7 — Performance & CWV
- Act on Phase 0.1 numbers: lazy-load heavy below-the-fold widgets (`ClientDynamicComponents`), attribute & decide the **Sentry Replay/Performance trim** (~40–50 KB, product decision), reserve space to kill CLS, `next/image priority` on hero assets.
- **Done when:** Tier-1 routes meet the CWV budget in CI.

---

## 4. Route tiers (all 35 — priority = traffic × money × first-impression)

**Tier 1 — first impression & revenue (do first, most rigor):**
`/` · `/stocks/[slug]` · `/screener` · `/pricing` · `/login` · `/signup`

**Tier 2 — core product surfaces:**
`/compare` · `/portfolio` · `/watchlist` · `/alerts` · `/backtest` · `/funds` · `/funds/[id]` · `/funds/overlap` · `/market` · `/commodities` · `/scanners` · `/discover` · `/my-screens`

**Tier 3 — supporting / editorial / funnel / legal:**
`/about` · `/learn` · `/learn/[slug]` · `/calculator` · `/calculators/sip` · `/contact` · `/account` · `/billing` · `/verify-email` · `/forgot-password` · `/reset-password` · `/terms` · `/privacy` · `/refund`

**Tier 4 — internal / long-tail:**
`/admin` · `/market/super-investors/[slug]` · `/not-found`

Each phase walks the tiers in order (Tier 1 → 4). A phase is "done" when Tier 1–2 are green and Tier 3–4 are at least triaged.

---

## 5. Process integration (so quality doesn't regress after the campaign)

- **Pre-commit** (already runs eslint/tsc/ruff): keep as-is. Fast local gate.
- **CI PR gate** (new, from Phase 0): Lighthouse budgets + visual-diff + axe on Tier-1 must pass; bundle budget enforced. A UI PR that regresses any is blocked.
- **PR checklist** (add to the template): "Ran `frontend-design-review` on the touched surface? States (4)? Responsive (3 bkpts)? a11y? Disclaimer intact? No fabricated data?"
- **The skill is the standing gate:** every future UI change re-invokes `frontend-design-review` — the campaign hardens the surfaces; the skill keeps them hard.

---

## 6. Definition of done (per surface) — no false passes
A surface is done only when: findings triaged (fixed or explicitly deferred with reason) · all 4 states correct · responsive at 375/768/1440 · keyboard+focus+contrast pass · console clean · disclaimer present where required · no fabricated data · visual-diff reviewed · unit/e2e green · CWV within budget (Tier-1). Anything unverifiable is marked **UNVERIFIED**, never a pass (`verify-before-done`).

---

## 7. Tracking artifact
A single `docs/DESIGN_QUALITY_TRACKER.md` (or a checklist in this file): one row per route × columns [Compliance · States · a11y · Responsive · Tokens · Slop · CWV · Status]. Updated as each surface is walked. This is the single source of truth for progress and the anti-"did we miss one" backstop.

---

## 8. Suggested milestones (sequence, not calendar — solo pace)
1. **M0:** Phase 0 rails (CI Lighthouse + visual-diff + axe + trackers). *Highest leverage — everything else rests on it.*
2. **M1:** Phase 1 (compliance/data) across all tiers — cheap, high-stakes, fast.
3. **M2:** Phase 2 (states) Tier 1–2.
4. **M3:** Phase 3–4 (a11y + responsive) Tier 1–2.
5. **M4:** Phase 5 (tokens/consistency) global.
6. **M5:** Phase 6 (marketing polish) Tier 1 + Tier 3 editorial.
7. **M6:** Phase 7 (perf/CWV) Tier 1; Sentry-trim decision.
8. **M7:** Sweep Tier 3–4; final tracker green; update `PRE_DEPLOYMENT_BASELINE.md` scorecard.

---

## 9. Risks & mitigations
- **Scope creep / gold-plating** → the tracker + "clean surfaces are left alone" rule; one surface per commit.
- **Regressions** → Phase-0 visual-diff + e2e are mandatory before any Phase-1+ change.
- **Design drift** → all changes go through the existing tokens; no new palette/font; `frontend-design-review` §0 enforces it.
- **Compliance dilution** → `compliance-guard` on every relevant change.
- **CWV unmeasurable locally** → it lives in CI only (Dockerfile/NODE_ENV=production); never "measured" from the dev container.
- **Sentry trim breaks monitoring** → treat as a product decision, A/B the payload, don't silently disable Replay.

---

## 10. First concrete step if approved
Execute **M0 / Phase 0** only: wire the CI Lighthouse + Playwright visual-diff + axe jobs, capture baselines on `main`, and generate `DESIGN_QUALITY_TRACKER.md` pre-populated with all 35 routes. No user-visible behavior changes in this step — it only makes the rest measurable. Pause again for review before Phase 1.
