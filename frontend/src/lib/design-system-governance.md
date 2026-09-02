# TheScreener Design System Governance & Guidelines

## 1. Core Principles

1. **Zero Unnecessary Cognitive Friction**: Important signals are immediately visible; secondary details are progressively disclosed.
2. **One Coherent Financial Terminal**: Every screen uses the same design tokens, visual hierarchy, button styles, table models, and number formatting.
3. **Data Trust & Freshness**: Every metric states its origin and freshness. Missing values are rendered as em-dashes (`—`), never fabricated zeros.
4. **Colorblind-Safe Financial Signaling**: Gain (`text-gain`) and Loss (`text-loss`) are always paired with non-color direction cues (`+`/`-` or `▲`/`▼` via `Delta.tsx`).
5. **Strict Semantic Token Adherence**: Never use raw hex colors or arbitrary px values in component files.

---

## 2. Component Usage Governance

| UI Element | Canonical Component | ❌ Anti-Pattern to Avoid |
|---|---|---|
| **Buttons / Actions** | `<Button variant="..." size="...">` | `<button className="px-4 py-2 bg-accent...">` |
| **Card / Surfaces** | `<Card variant="default|elevated|interactive|metric">` | `<div className="bg-surface border rounded-lg...">` |
| **Data Tables** | `<DataTable columns={...} data={...}>` | Raw manual `<table>` with duplicate styling |
| **Section Headings** | `<SectionHeader title="..." subtitle="..." />` | Raw `<h2 className="font-display...">` |
| **Financial Metric Cards** | `<MetricCard label="..." value="..." delta={...} />` | Custom metric `div` boxes with unaligned text |
| **Metric Explanations** | `<MetricExplainer metricKey="roe" />` | Unexplained financial abbreviations |
| **Data Freshness** | `<DataFreshness updatedAt={...} source="..." />` | Stale or undisclosed timestamps |
| **Empty States** | `<EmptyState heading="..." body="..." />` | Bare text `"No data"` |
| **Loading Skeletons** | `<LoadingState variant="table|chart|metrics" />` | Flashing blank screens or inconsistent spinners |
| **Error Recovery** | `<InlineError title="..." onRetry={...} />` | Uncaught raw JSON errors or cryptic strings |

---

## 3. Financial Number Formatting Rules

Always import formatters from `@/lib/format`:

- **Rupee Amounts**: `formatCurrency(val)` → `₹1,234.50`
- **Scaled Crores/Lakhs**: `formatIndianCurrencyScaled(val)` → `₹12.54 Cr` / `₹8.40 L`
- **Ratios**: `formatRatio(val)` → `1.42`
- **Percentages**: `formatPercent(val)` → `15.40%`
- **Missing / Null**: Always returns `—` (em-dash), never `0` or `NaN`.
- **Numbers Font**: Numbers must always use `font-sans tabular-nums`.

---

## 4. Accessibility (WCAG 2.2 AA) Checklist

- [ ] All interactive elements are reachable via keyboard (`Tab`, `Shift+Tab`, `Enter`, `Space`).
- [ ] Focus outlines are visible (`focus-visible:ring-2 ring-accent`).
- [ ] Touch targets on mobile are at least 44×44px.
- [ ] Text contrast clears at least 4.5:1 on background; large headings clear 3:1.
- [ ] Motion respects `prefers-reduced-motion`.

---

## 5. Pre-Merge Verification Checklist

Before committing or opening a PR:
1. `npm test` — all unit and accessibility tests pass.
2. `npx tsc --noEmit` — 0 TypeScript compilation errors.
3. `npm run lint` — 0 ESLint warnings or errors.
4. Verify component in both **Dark Mode** and **Light Mode**.
5. Verify on mobile viewport (375px) and desktop viewport (1440px).
