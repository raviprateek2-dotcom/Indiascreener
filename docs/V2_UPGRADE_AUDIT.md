# IndiScreener · Platform Upgrade Audit — V2 Release Roadmap

> Competitive analysis, UX friction mapping, and prioritized action plan.
> North star metric: maximise user retention time. Prepared 2026-08-16.

## Executive Summary

IndiScreener's codebase is architecturally sound — a lean 9-dependency frontend, ESLint-enforced token system (no raw hex in components), WCAG-audited dual-palette with documented contrast math, comprehensive empty states, skeleton loading, tabular-nums everywhere, and a cmdk command palette matching Linear's quality. The foundation is real.

Three structural gaps separate the platform from "premium SaaS" polish and directly hurt the north-star retention metric:

1. **Zero motion language.** No animations, no page transitions, no micro-interactions beyond basic CSS hover states. The product feels static and utilitarian where Linear feels fluid and expensive. Motion is the single biggest contributor to perceived quality.

2. **Information architecture on the highest-value page.** The stock detail page — your most-linked, most-revisited page — dumps 14 component sections into an infinite scroll with no tabs, no jump-to-section, no table of contents. Users can't find what they came for. Screener.in and Tickertape both use tabbed sections.

3. **Mobile navigation is broken.** 14 nav links free-flow wrap in the header. No hamburger, no drawer, no collapse. Every mobile session starts with a layout failure. This is a showstopper — mobile is where habit-loop visits happen.

---

## Maturity Assessment

| Area | Grade | Notes |
|------|-------|-------|
| Design System | A− | 38 tokens, ESLint-enforced, dual palette with documented contrast. Gaps: no shared Button, no icon system, 3 off-scale font sizes. |
| Data Density | A | Comprehensive financial tables, formatted INR, ratio formatting, tabular nums, proper empty states. Best-in-class for Indian screeners. |
| Layout & IA | C+ | Stock detail infinite scroll, no mobile nav, screener capped at 100 unsortable results, compare requires manual URL construction. |
| Motion & Feel | D | Zero framer-motion, no page transitions, no enter/exit animations, no toast/snackbar, no skeleton-to-content crossfade. |
| Performance | B | ISR on detail page, next/dynamic for charts. Gaps: recharts not lazy in SipCalculator, no React.memo, no bundle analyzer, no optimizePackageImports. |
| Accessibility | A− | Screen-reader captions, aria-labels, sr-only text on donut charts, colour-safe gain/loss with redundant sign cue. Gap: no skip-to-content. |

---

## Top 5 Friction Points

1. **Stock detail page: infinite scroll with no navigation** — CRITICAL
2. **Mobile navigation: 14 links in a wrapping flex row** — CRITICAL
3. **No transient feedback system** — HIGH
4. **Platform feels static — zero motion language** — HIGH
5. **Screener power-user ceiling** — MEDIUM

---

## Action Plan — 21 Items

### Quick Wins (UI, Motion & Layout)

| Item | Description | File(s) |
|------|-------------|---------|
| Mobile hamburger nav | Hamburger button on < 768px, slide-out drawer | SiteHeader.tsx |
| Toast notification system | Context + portal pattern, success/error/info variants | Toast.tsx, providers |
| CSS micro-interactions | Button press scale, focus-visible ring, card hover lift | globals.css |
| Skip-to-content link | Hidden-until-focused anchor above header | layout.tsx |
| Dead code removal | OnboardingBanner and HeroTyping — defined but never imported | 2 component files |
| Footer legal links | Replace `<span>` with `<Link>` for privacy/terms | SiteFooter.tsx |
| Shared Button component | Extract from 15+ copy-pasted class strings | Button.tsx |
| OG image palette fix | Align hardcoded colors to design system | opengraph-image.tsx |

### Structural (Progressive Disclosure & Calm Design)

| Item | Description | File(s) |
|------|-------------|---------|
| Stock detail → tabbed sections | Group 14 sections into 4-5 tabs | [slug]/page.tsx |
| Screener: sort + paginate | Wire column sorting, add pagination, raise 100 cap | screener/page.tsx |
| Compare: inline company picker | Search-as-you-type selector, reuse cmdk | compare/page.tsx |
| FinancialsTable decomposition | 978 lines → sub-components under 200 lines each | FinancialsTable.tsx |
| Wider content on data pages | max-w-6xl → max-w-7xl on screener, compare, portfolio | 3 page files |
| Collapsible hero on revisits | Compact search bar after first session | page.tsx (markets) |

### Deep (Architecture & Performance)

| Item | Description | File(s) |
|------|-------------|---------|
| Lazy-load recharts in SipCalculator | next/dynamic + skeleton fallback | 2 component files |
| optimizePackageImports | Add recharts to next.config | next.config.mjs |
| Memoize expensive computations | useMemo for groupBySector, chart data | 3-4 components |
| React.memo chart wrappers | PriceChart, DuPont, Shareholding, Valuation | 4 components |
| Bundle analyzer | @next/bundle-analyzer with CI check | next.config, package.json |
| Client-side caching | SWR or Map-based stale-while-revalidate | useAsyncResource.ts |
| Lazy-load indicator charts | Dynamic-import RSIChart, MACDChart | PriceChart.tsx |
