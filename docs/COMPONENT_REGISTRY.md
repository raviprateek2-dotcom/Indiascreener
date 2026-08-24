# IndiScreener Component Registry

**Status:** Canonical Design System Component Inventory  
**Enforcement:** Rule 10 (Reuse → Extend → Create New)

---

## 1. Foundation & Layout Components

| Component | Path | Purpose | Variants | Accessibility |
|---|---|---|---|---|
| **Card** | `src/components/Card.tsx` | Standardized surface container | `default`, `elevated`, `interactive`, `flush` | Focus ring, semantic `<section>`/`<div>` |
| **PageHeader** | `src/components/PageHeader.tsx` | Page titles with breadcrumb hierarchy | Standard | ARIA breadcrumb list, H1 landmark |
| **SectionHeader** | `src/components/SectionHeader.tsx` | Section headings with divider and action slot | Standard | H2 landmark, action slots |
| **EmptyState** | `src/components/EmptyState.tsx` | Informative empty and zero-state views | Standard | SVG illustration, accessible CTAs |
| **MobileBottomNav** | `src/components/MobileBottomNav.tsx` | 5-tab responsive bottom bar for mobile viewports | Standard | `role="navigation"`, safe-area insets |

---

## 2. Data & Metric Components

| Component | Path | Purpose | Variants | Accessibility |
|---|---|---|---|---|
| **Badge** | `src/components/Badge.tsx` | Semantic status, cap-tier, and exchange tags | `default`, `accent`, `positive`, `negative`, `info`, `neutral`, `large-cap`, `mid-cap`, `small-cap`, `nse`, `bse` | Pulse dot, high-contrast text |
| **Stat** | `src/components/Stat.tsx` | Metric tile with label, tabular number, and Delta | `default`, `compact`, `card` | `tabular-nums`, integrated `<Tooltip>` |
| **Delta** | `src/components/Delta.tsx` | Formatted gain/loss percentage & numeric changes | `percent`, `currency`, `points` | Screen-reader prefix ("up"/"down") |
| **DataTable** | `src/components/DataTable.tsx` | Sortable data table with sticky header/columns | `default`, `period` | Screen-reader caption, sort indicators |
| **ChartTooltip** | `src/components/ChartTooltip.tsx` | Unified hover tooltip for charts | Standard | High-contrast frosted glass, ARIA tags |
| **MethodologyDisclosure** | `src/components/MethodologyDisclosure.tsx` | Algorithmic calculation formula and source | Inline / Popover | `aria-expanded`, keyboard dismissible |

---

## 3. Navigation & Interaction Components

| Component | Path | Purpose | Variants | Accessibility |
|---|---|---|---|---|
| **Tabs** | `src/components/Tabs.tsx` | Tabbed navigation and panel switcher | `underline`, `pills`, `segment` | ARIA `role="tablist"`, keyboard Arrow cycling |
| **CommandPalette** | `src/components/CommandPalette.tsx` | Global ⌘K search across stocks, screens, actions | Standard | Full keyboard navigation, `role="combobox"` |
| **Tooltip** | `src/components/Tooltip.tsx` | Lightweight hover/focus explanatory tooltip | Top, Bottom, Left, Right | `role="tooltip"`, `aria-describedby`, Escape dismiss |
| **Input** | `src/components/Input.tsx` | Standardized text and numeric input | Standard | Focus ring, `role="alert"` error message |
| **Select** | `src/components/Select.tsx` | Accessible dropdown select | Standard | Keyboard navigable, error state binding |
| **FormField** | `src/components/FormField.tsx` | Form control wrapper with label and helper | Standard | Label-input id association, required star |
