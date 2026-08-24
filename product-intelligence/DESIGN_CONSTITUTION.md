# IndiScreener Design Constitution

**Version:** 1.0 (August 2026)  
**Status:** Canonical Visual & Interaction Law  
**Scope:** Universal across all web surfaces, mobile viewports, and client/server components.

---

## 1. Product Personality & Aesthetic Pillars
- **Zero Speculative Noise:** An analytical instrument for serious investors. No flashy animations, no broker affiliate banners, no speculative tips or promotional popups.
- **Editorial Craft & Mathematical Trust:** Headings use **Fraunces** (`font-display`) for refined editorial character; body and data use **Inter** (`font-sans`) and monospace numbers (`font-mono font-tabular`).
- **Dark Mode Default, Light Mode Parity:** Both dark and light themes are first-class citizens, mapped 1-to-1 with strict semantic tokens.

---

## 2. Semantic Token Architecture

All styling MUST use semantic design tokens defined in `globals.css` and `tailwind.config.cjs`. Raw Tailwind palette colors (`emerald-500`, `rose-600`, `amber-400`, `indigo-500`, etc.) and hardcoded hex values are strictly forbidden and enforced via ESLint AST rules.

### Semantic Color Matrix

| Semantic Purpose | Token Utility Class | Variable (Dark Mode) | Variable (Light Mode) | Intended Usage |
|---|---|---|---|---|
| **Base Surface** | `bg-base` | `--color-base` (`#0c0e12`) | `--color-base` (`#f8fafc`) | Canvas background |
| **Card Surface** | `bg-surface` | `--color-surface` (`#14171f`) | `--color-surface` (`#ffffff`) | Card, panel, and modal backgrounds |
| **Elevated Surface**| `bg-elevated` | `--color-elevated` (`#1c212c`)| `--color-elevated` (`#f1f5f9`)| Popovers, tooltips, active rows |
| **Primary Text** | `text-text-primary` | `--color-text-primary` | `--color-text-primary` | Headings & primary data labels |
| **Secondary Text**| `text-text-secondary`| `--color-text-secondary` | `--color-text-secondary` | Captions, subtitles, descriptions |
| **Positive / Gain**| `text-gain` / `bg-gain` | `--color-gain` (`#10b981`) | `--color-gain` (`#059669`) | Price gains, positive returns |
| **Negative / Loss**| `text-loss` / `bg-loss` | `--color-loss` (`#f43f5e`) | `--color-loss` (`#e11d48`) | Price drops, negative returns |
| **Brand Accent** | `text-accent` / `bg-accent` | `--color-accent` (`#f0b429`) | `--color-accent` (`#89620a`) | CTAs, active indicators, highlights |
| **Informational** | `text-info` / `bg-info` | `--color-info` (`#38bdf8`) | `--color-info` (`#0284c7`) | Neutral telemetry, metadata |
| **Large Cap** | `bg-badge-large` / `text-badge-large` | `#3b82f6` scale | `#2563eb` scale | NIFTY 100 constituents |
| **Mid Cap** | `bg-badge-mid` / `text-badge-mid` | `#8b5cf6` scale | `#7c3aed` scale | NIFTY Midcap 150 |
| **Small Cap** | `bg-badge-small` / `text-badge-small`| `#ec4899` scale | `#db2777` scale | NIFTY Smallcap 250 |

---

## 3. Financial Data Display Rules
1. **Numbers:** Always format with `tabular-nums font-mono` to prevent layout jitter on real-time updates.
2. **Percentages & Returns:** Positive numbers must carry an explicit `+` sign and `text-gain`; negative numbers carry `-` and `text-loss`. Zero is neutral (`text-text-secondary`).
3. **Missing Data Fallback:** Always display `—` with `title="Data unavailable"` or an explanatory tooltip, never a fabricated `0.00` or blank white space.
4. **Currency:** Format in Indian numbering system (Lakhs and Crores, e.g., `₹12,450.50 Cr`).

---

## 4. Component Hierarchy & Container Governance
- **Surfaces:** Use `<Card variant="default" | "elevated" | "interactive" | "flush">`.
- **Status Pills:** Use `<Badge variant="...">`.
- **Metrics & KPIs:** Use `<Stat label="..." value="..." delta={...} />`.
- **Tabs:** Use `<Tabs>` with keyboard arrow cycling.
- **Form Controls:** Use `<Input>`, `<Select>`, and `<FormField>`.
- **Tabular Data:** Use `<DataTable>` with sortable headers, pinned first columns, and sticky shadows.
- **Empty States:** Use `<EmptyState>` with Fraunces heading, description, and primary CTA slot.

---

## 5. Responsive Breakpoint Matrix & Mobile Mandates

| Breakpoint | Viewport Width | Mandatory UX Behavior |
|---|---|---|
| **Mobile S/M/L** | `320px` – `767px` | Bottom navigation bar (`<MobileBottomNav />`), minimum 44px touch targets, sticky horizontal navigation tabs, horizontal scroll tables with visual indicators. |
| **Tablet** | `768px` – `1023px` | 2-column KPI grids, side drawer filters, responsive density tables. |
| **Desktop** | `1024px`+ | Full sidebar/header command deck, multi-column metric comparisons, interactive charts. |

---

## 6. Surprise & Noise Budget (90 / 9 / 1)
- **90% Predictable:** Standardized layouts, intuitive keyboard shortcuts (`⌘K`), familiar tabular scanning.
- **9% Delightful:** Frosted glass hover tooltips (`backdrop-blur-md`), seamless tab transitions, live calculation disclosures.
- **1% Signature Surprise:** Interactive DuPont deconstruction simulator, Relative Rotation Graph (RRG) animation.
- **Visual Noise Floor:** Zero decorative gradients, zero autoplay elements, minimal borders.
