# Design-Quality Tracker

Single source of truth for the campaign in `docs/DESIGN_QUALITY_PLAN.md`.
One row per route. Status legend: ⬜ not started · 🔍 triaged · 🔧 in progress ·
✅ done (per the plan's Definition of Done) · ➖ n/a.

## Phase 1 — Compliance & data integrity: ✅ COMPLETE (2026-08-29)
Swept all 35 routes. **Strong posture — one real gap found and fixed:**
- **Disclaimers:** every screening/signal/analyst/projection surface renders
  `<Disclaimer />` (or a tailored variant). The one gap — `/my-screens` (lists
  the user's saved screening strategies) had none — is **fixed**. Auth/legal/
  account pages correctly carry none. Analyst-estimate disclaimers verified
  present on `AnalystConsensus`, `TargetPriceSection`, `ForecastsTable`,
  `PastPerformanceRating`; projection disclaimers on `SipCalculator`/
  `DcfCalculator`.
- **No fabricated data:** scan for `SAMPLE_`/`MOCK_`/hardcoded stock-row arrays
  is **clean** (the old landing mock was already removed). Marketing "1,000+"
  figures are real product claims. Missing values render `—` (verified in
  `ForecastsTable`, `lib/format.ts`).
- **Auth tokens:** httpOnly cookies only, never localStorage (verified in the
  pre-deploy audit).

Per-concern columns:
- **Cmp** = compliance (disclaimer present where required, no fabricated data)
- **Sta** = states (loading / empty≠unavailable / error / stale)
- **A11y** = keyboard + focus + contrast + reduced-motion
- **Rsp** = responsive at 375 / 768 / 1440
- **Tok** = design-token hygiene (no drift; stable `useThemeColors`)
- **Slop** = anti-slop (hero/eyebrow/layout-variety/copy — marketing only)
- **CWV** = Core Web Vitals within budget (Tier-1, measured in CI)

## Tier 1 — first impression & revenue
| Route | Cmp | Sta | A11y | Rsp | Tok | Slop | CWV | Status |
|---|---|---|---|---|---|---|---|---|
| `/` | ✅ disclaimer+eyebrow verified | ✅ cold-cache fixed | ⬜ | ⬜ | ⬜ | ✅ | ⬜ | 🔍 |
| `/stocks/[slug]` | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ➖ | ⬜ | ⬜ |
| `/screener` | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ➖ | ⬜ | ⬜ |
| `/pricing` | ⬜ | ➖ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ |
| `/login` | ➖ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ |
| `/signup` | ➖ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ |

## Tier 2 — core product surfaces
| Route | Cmp | Sta | A11y | Rsp | Tok | Slop | CWV | Status |
|---|---|---|---|---|---|---|---|---|
| `/compare` | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ➖ | ➖ | ⬜ |
| `/portfolio` | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ➖ | ➖ | ⬜ |
| `/watchlist` | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ➖ | ➖ | ⬜ |
| `/alerts` | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ➖ | ➖ | ⬜ |
| `/backtest` | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ➖ | ➖ | ⬜ |
| `/funds` | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ➖ | ➖ | ⬜ |
| `/funds/[id]` | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ➖ | ➖ | ⬜ |
| `/funds/overlap` | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ➖ | ➖ | ⬜ |
| `/market` | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ➖ | ➖ | ⬜ |
| `/commodities` | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ➖ | ➖ | ⬜ |
| `/scanners` | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ➖ | ➖ | ⬜ |
| `/discover` | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ➖ | ➖ | ⬜ |
| `/my-screens` | ✅ disclaimer added | ⬜ | ⬜ | ⬜ | ⬜ | ➖ | ➖ | 🔧 |

## Tier 3 — supporting / editorial / funnel / legal
| Route | Cmp | Sta | A11y | Rsp | Tok | Slop | CWV | Status |
|---|---|---|---|---|---|---|---|---|
| `/about` | ✅ founder section verified | ➖ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | 🔍 |
| `/learn` | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ |
| `/learn/[slug]` | ⬜ | ⬜ | ⬜ | ⬜ | ✅ sanitize verified | ⬜ | ⬜ | 🔍 |
| `/calculator` | ➖ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ➖ | ⬜ |
| `/calculators/sip` | ➖ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ➖ | ⬜ |
| `/contact` | ➖ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ➖ | ⬜ |
| `/account` | ➖ | ⬜ | ⬜ | ⬜ | ⬜ | ➖ | ➖ | ⬜ |
| `/billing` | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ➖ | ➖ | ⬜ |
| `/verify-email` | ➖ | ⬜ | ⬜ | ⬜ | ⬜ | ➖ | ➖ | ⬜ |
| `/forgot-password` | ➖ | ⬜ | ⬜ | ⬜ | ⬜ | ➖ | ➖ | ⬜ |
| `/reset-password` | ➖ | ⬜ | ⬜ | ⬜ | ⬜ | ➖ | ➖ | ⬜ |
| `/terms` | ➖ | ➖ | ⬜ | ⬜ | ⬜ | ➖ | ➖ | ⬜ |
| `/privacy` | ➖ | ➖ | ⬜ | ⬜ | ⬜ | ➖ | ➖ | ⬜ |
| `/refund` | ➖ | ➖ | ⬜ | ⬜ | ⬜ | ➖ | ➖ | ⬜ |

## Tier 4 — internal / long-tail
| Route | Cmp | Sta | A11y | Rsp | Tok | Slop | CWV | Status |
|---|---|---|---|---|---|---|---|---|
| `/admin` | ➖ | ⬜ | ⬜ | ⬜ | ⬜ | ➖ | ➖ | ⬜ |
| `/market/super-investors/[slug]` | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ➖ | ➖ | ⬜ |
| `/not-found` | ➖ | ➖ | ⬜ | ⬜ | ⬜ | ➖ | ➖ | ⬜ |

---

## Phase 2 — States coverage: ✅ VERIFIED STRONG (2026-08-30)
Audited all 13 async surfaces. Coverage is already excellent — no new changes
warranted (the one real gap, the landing cold-cache empty state, was fixed in
P2-1 earlier). Notable: the **screener** has a premium empty state (shows the
binding constraint + a value that would match — `empty_state_hint`), `/discover`
a composed "be the first" empty, admin delegates loading/error to per-panel
props. `KeyMetricsHeader` needs no loading state (renders SSR `initialKeyMetrics`
immediately); `BacktestChart` handles empty ("Not enough data to chart").
Decision: NOT adding cold-cache handling to the screener — it would
over-engineer a rare, self-healing edge on an already-premium component
(`StaleDataBanner` deliberately stays silent on a null timestamp — tested).

## Inventory 0.5 — async surfaces (Phase 2 verification)
loading / empty≠unavailable / error / stale (➖ = not applicable to this surface).

| Component / route | loading | empty | error | stale |
|---|---|---|---|---|
| `app/screener/page.tsx` | ✅ | ✅ premium | ✅ | ✅ |
| `app/portfolio/page.tsx` | ✅ | ✅ | ✅ | ➖ |
| `app/watchlist/page.tsx` | ✅ | ✅ | ✅ | ✅ |
| `app/alerts/page.tsx` | ✅ | ✅ | ✅ | ➖ |
| `app/discover/page.tsx` | ✅ | ✅ | ✅ | ➖ |
| `app/my-screens/page.tsx` | ✅ | ✅ | ✅ | ➖ |
| `app/admin/page.tsx` | ✅ per-panel | ✅ per-panel | ✅ per-panel | ➖ |
| `components/home/LandingScreenerPreview.tsx` | ✅ | ✅ | ✅ | ✅ |
| `components/ScreenerLiveDemo.tsx` | ✅ | ✅ | ✅ | ➖ |
| `components/backtest/BacktestStudio.tsx` | ✅ | ✅ chart-empty | ✅ | ➖ |
| `components/TechnicalScannersPanel.tsx` | ✅ | ✅ | ✅ | ➖ |
| `components/CompanyActions.tsx` | ✅ | ✅ | ✅ | ➖ |
| `components/KeyMetricsHeader.tsx` | ➖ SSR fallback | ➖ | ✅ | ➖ |

## Inventory 0.6 — hardcoded-hex triage (Phase 5)
The token system is clean; only 7 files carry literal hex, and most are legitimate
(a token/brand mark literally cannot be a runtime CSS var). Only "drift" rows are work.

| File | Verdict |
|---|---|
| `app/global-error.tsx` | **Legit** — renders outside the CSS pipeline by design; inline token values, kept in sync by hand. |
| `app/layout.tsx` | **Legit** — pre-hydration theme-init inline script. |
| `app/stocks/[slug]/opengraph-image.tsx` | **Legit** — OG image generation needs literal colors (no CSS vars at edge render). |
| `components/SocialLoginButtons.tsx` | **Legit** — Google brand "G" colors are brand-fixed, must not theme-shift. |
| `components/TheScreenerMark.tsx` | **Review** — logo mark; confirm it uses tokens where it can. |
| `components/PriceChart.tsx` | **Review** — canvas needs JS color strings; should source via `useThemeColors`, not literals. |
| `components/IndiRadarScorecard.tsx` | **Review** — confirm SVG fills use `useThemeColors`/tokens, not literals. |
