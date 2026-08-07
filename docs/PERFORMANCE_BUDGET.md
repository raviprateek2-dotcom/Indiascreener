# IndiScreener — Performance Budget

Prompt 12 requirement: "set explicit targets and treat them as a build
constraint." These are the numbers to hit on the deployed production site.

## Core Web Vitals Targets (Good rating per Google)

| Metric | Target    | What it measures                         |
|--------|-----------|------------------------------------------|
| LCP    | ≤ 2500 ms | Largest Contentful Paint — perceived load |
| INP    | ≤ 200 ms  | Interaction to Next Paint — responsiveness |
| CLS    | ≤ 0.1     | Cumulative Layout Shift — visual stability |
| FCP    | ≤ 1800 ms | First Contentful Paint                   |
| TTFB   | ≤ 800 ms  | Time to First Byte — server response     |

These are the "good" threshold from web.dev. Anything above them is a
regression to investigate before shipping.

## Bundle Size Ceiling

| Asset               | Budget       | Rationale                                     |
|---------------------|-------------|-----------------------------------------------|
| First-load JS       | ≤ 150 KB gz | Keeps parse time under 1s on mid-range phones |
| Per-route JS chunk  | ≤ 50 KB gz  | Code-split pages shouldn't bloat              |
| Total CSS           | ≤ 30 KB gz  | Tailwind with purge should be well under this  |

Measure with `next build` output (shows first-load JS per route) and
`@next/bundle-analyzer` if the numbers drift.

## How to Measure

1. **Lab (pre-deploy)**: `next build` prints per-route JS sizes.
   Run Lighthouse CI in the deployment pipeline once Prompt 9 CI/CD is
   wired up.

2. **Field (post-deploy)**: WebVitals component reports CWV metrics to
   Umami as `web_vital` custom events. Dashboard view: filter by
   `name=LCP`, `name=INP`, `name=CLS`.

3. **Load test**: Locust suite in `tests/loadtest/` measures p95 latency
   under concurrent user load. Target: p95 < 500ms for screener/company
   pages, < 200ms for health check.

## Review Cadence

Check after every deploy. If any metric regresses past its target,
treat it as a bug to fix in the same sprint — don't accumulate
performance debt.
