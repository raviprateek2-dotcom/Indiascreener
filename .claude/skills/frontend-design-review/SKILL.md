---
name: frontend-design-review
description: Audit-first frontend design-quality pass for TheScreener/IndiScreener. Use when building, reviewing, or redesigning any UI surface (landing, about, pricing, learn, screener, stock pages, tables, charts, forms) to catch generic "AI-slop" patterns and raise quality WITHOUT breaking the existing design system, data integrity, or SEBI compliance. Diagnose → fix, working with the current stack.
---

# Frontend Design Review — TheScreener

Adapted for this codebase from the MIT-licensed **taste-skill** / **redesign-skill**
(github.com/Leonxlnx/taste-skill). The generic rules are kept; the parts that
would break *this* product (data fabrication, font/token swaps, "marketing-only"
assumptions) are corrected below. **Read this whole file before proposing UI
changes** — several of its rules invert the generic advice.

## 0. NON-NEGOTIABLES (these override every aesthetic rule below)

1. **Never fabricate data.** The generic advice to use "organic messy numbers
   (47.2%)" or "invent believable brand names" is **BANNED here** — this is a
   SEBI-adjacent financial tool. Every number, ticker, and company name on a
   surface must come from a real endpoint or a fixture explicitly marked as
   sample. A missing value renders as `—` (see `lib/format.ts`), never a
   plausible-looking fake. If you need placeholder rows for a demo, label them.
2. **Keep the design system.** Do NOT swap fonts (Fraunces display + Inter body),
   invent new colors, or hardcode hex. Use the CSS variable tokens
   (`--color-*`, `text-text-primary`, `bg-surface`, …) and `useThemeColors` for
   colors that must reach SVG/canvas (Recharts/PriceChart). Pass a **stable
   module-level array** to `useThemeColors` — a fresh literal each render loops.
3. **Disclaimers are mandatory.** Every screening/signal/analyst surface renders
   `<Disclaimer />`; analyst/forecast/target-price surfaces add the
   third-party-estimate disclaimer. A redesign must not drop them.
4. **Density is a feature, not a bug, on product surfaces.** The generic "double
   the whitespace, dense layouts are only for dashboards" rule applies to the
   *marketing* surfaces only (see §1). The screener, stock dossier, compare, and
   portfolio pages are information instruments — do not thin them out to look
   airy; use progressive disclosure instead.

## 1. Know which surface you're on (scope split)

- **Marketing / editorial surfaces** — `/`, `/about`, `/pricing`, `/learn`,
  `/contact`, legal pages. The anti-slop layout/hero/density rules in §3 apply in
  full here.
- **Product / data surfaces** — `/screener`, `/stocks/[slug]`, `/compare`,
  `/portfolio`, `/watchlist`, `/backtest`, `/admin`, `/scanners`. Here, clarity,
  scan-ability, tabular-nums alignment, sticky headers, and correct empty/
  loading/error/stale states matter more than "breaking symmetry". Do not import
  marketing-hero rules onto a data table.

## 2. Workflow: Diagnose → Fix (do not rewrite from scratch)

1. **Scan** the target component/route and its tokens. Identify the surface type (§1).
2. **Diagnose** against §3–§5. List concrete findings with `file:line`.
3. **Fix** the smallest number of highest-impact issues, working with the existing
   stack. Test after each batch (`npm test`, the affected route in the browser).
4. **Verify** per the `verify-before-done` skill — real before/after, not a claim.

## 3. Anti-slop audit — marketing surfaces

**Hero & layout discipline (hard rules):**
- Hero fits the first viewport: headline ≤ 2 lines, subtext ≤ 20 words / ≤ 4 lines,
  CTA visible without scroll. A 4-line headline is a font-size error. Hero top
  padding ≤ `pt-24`. Max 4 text elements in the hero (eyebrow *or* brand strip,
  headline, subtext, ≤ 2 CTAs). Trust/logo strips go in a section *below* the hero.
- **Eyebrow restraint** (the #1 slop tell): the small uppercase tracking label
  above a heading may appear at most once per ~3 sections. Count
  `uppercase tracking` usages; if `> ceil(sections/3)`, cut some. Usually the
  headline alone is enough.
- **No layout-family repetition.** A 3-col card row, a split text/image, a
  full-width quote — each family appears at most once per page. Max 2 consecutive
  image+text "zigzag" splits, then break the pattern.
- **Bento grids have exactly as many cells as content** (no blank filler tile),
  and real visual variation in ≥ 2 cells (not 6 identical white cards).
- Nav renders on one desktop line, height ≤ 80px.
- Every multi-column layout declares its `<768px` collapse explicitly.

**Content density (marketing):** short heading (≤ 8 words) + short sub (≤ 25
words) + one visual/CTA per section. A long list (> 5 items) needs a different
component (grouped columns, cards, tabs, scroll-snap), not a longer `<ul>`.

**Copy self-audit (before ship):** re-read every visible string. Cut AI clichés
("Elevate", "Seamless", "Unleash", "Next-Gen", "Game-changer", "Delve",
"tapestry", "In the world of…"), forced wordplay, and passive voice. Sentence
case on headers, not Title Case. No exclamation marks in success text; direct
error copy ("Connection failed. Please try again.", not "Oops!"). The project's
own market-sayings (`lib/marketSayings.ts`) are the sanctioned flourish — don't
invent new cute copy elsewhere.

## 4. Universal quality checklist (both surfaces)

**Interactive states — every interactive element needs the full set:**
- hover (bg/scale/translate), active/pressed (`scale(0.98)` / `translateY(1px)`),
  visible **focus ring** (a11y requirement, not optional), disabled.
- Transitions 150–300ms on `transform`/`opacity` only — never animate
  `top/left/width/height`.
- **Loading** = skeleton matching the layout shape (`SkeletonLines`/`DataTable`
  `loading`), not a bare spinner. **Empty ≠ unavailable:** distinguish "genuinely
  no matches" from "data not ready" — e.g. a cold snapshot cache
  (`snapshot_refreshed_at === null`) shows "updating", not "No records found"
  (see `LandingScreenerPreview`). **Error** states say what failed, whether data
  is safe, and offer retry — never `window.alert`. **Stale** data shows freshness
  (`StaleDataBanner`).
- No dead links (`href="#"`). Active nav item is styled.

**Numbers & tables (product surfaces):** `font-variant-numeric: tabular-nums` /
`font-mono` for aligned figures; right-align numerics; negative values styled
(loss token) with an explicit sign for a11y; missing = `—`; large lists
virtualized; sticky headers; explicit mobile behavior (horizontal scroll in an
`overflow-x-auto` container, never body-level horizontal scroll).

**Accessibility:** semantic HTML (`<nav>/<main>/<section>/<table>`), keyboard
path + focus order, real `alt` on meaningful images, `role="alert"` on
dynamically-surfaced errors, contrast ≥ WCAG AA (AAA for body — the token palette
is already contrast-verified; keep it). Honor `prefers-reduced-motion`: any
non-trivial motion collapses to static.

**Code quality:** no div soup; no hardcoded hex/px where a token/relative unit
fits; z-index only for systemic layers (nav, modal, overlay) — no arbitrary
`z-[9999]`; verify every import exists in `package.json` before using it; check
Tailwind is **v3** (this repo) before touching config.

## 5. This-project gotchas (learned the hard way)

- **Measuring Core Web Vitals / bundle size requires the real production build.**
  `next build` inside the dev container (`NODE_ENV=development`) crashes with a
  null React dispatcher — that is an environment trap, not a code bug. The
  `prebuild` guard (`frontend/scripts/check-build-env.mjs`) now blocks it. Build
  via the Dockerfile / `NODE_ENV=production`. Lighthouse/Chrome are not in the
  container, so a true CWV run is a CI/staging task.
- **CWV targets:** LCP < 2.5s, INP < 200ms, CLS < 0.1. Reserve space for images/
  charts to avoid shifts; lazy-load heavy below-the-fold widgets
  (`ClientDynamicComponents`); the Sentry SDK already costs ~160 KB shared —
  don't add more always-on weight without cause.
- **Backend is called only from background jobs**, never a live request path, and
  IndianAPI responses are allowlist-parsed before storage — a UI change must not
  introduce a client→IndianAPI call.
- Prefer editing an existing component over adding a near-duplicate; match the
  surrounding file's token usage and comment density.

## 6. Fix priority (max impact, min risk)
1. Data correctness & disclaimers → 2. Broken/missing states (empty/error/loading/
stale) → 3. Interactive states & focus/a11y → 4. Layout & spacing discipline →
5. Replace slop patterns (eyebrow spam, repeated layout families, cliché copy) →
6. Typographic/rhythm polish. Do not polish a surface whose data or states are wrong.
