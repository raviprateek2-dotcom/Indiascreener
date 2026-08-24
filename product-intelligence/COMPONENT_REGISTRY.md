# IndiScreener Component Registry & Governance

**Version:** 1.0 (August 2026)  
**Status:** Canonical Design System Component Inventory  
**Enforcement Policy:** Rule 10 (Search → Reuse → Extend → Create New)

---

## 1. Foundation & Layout Components

| Component | Path | Purpose | Variants | State Completeness | Accessibility |
|---|---|---|---|---|---|
| **Card** | `src/components/Card.tsx` | Standardized surface container | `default`, `elevated`, `interactive`, `flush` | Default, Hover, Focus | Semantic `<section>`/`<div>`, ARIA container |
| **PageHeader** | `src/components/PageHeader.tsx` | Canonical page title deck with breadcrumb hierarchy | Standard, Compact | Default, Breadcrumb active | Semantic `<header>`, H1 landmark, `aria-label` |
| **SectionHeader** | `src/components/SectionHeader.tsx` | Section divider with title, subtitle, and action slot | Standard | Default, Action focus | Semantic `<h2>` landmark |
| **EmptyState** | `src/components/EmptyState.tsx` | Zero-state placeholder with custom action slots | Standard, Framed | Default, Action hover | SVG illustration, accessible CTA focus ring |
| **MobileBottomNav**| `src/components/MobileBottomNav.tsx` | 5-tab responsive bottom bar for mobile screens | Standard | Active tab, Hover, Focus | `role="navigation"`, safe-area inset support |
| **Skeleton** | `src/components/Skeleton.tsx` | Pulsing placeholder for async data loading | Text, Circle, Rect, Card | Pulse animation | `aria-busy="true"`, `aria-label="Loading"` |
| **BottomSheet** | `src/components/BottomSheet.tsx` | Mobile modal drawer for filters and menus | Standard | Open, Closed, Dragging | Keyboard Escape dismiss, focus trap |

---

## 2. Financial Data & Metric Display Components

| Component | Path | Purpose | Variants | State Completeness | Accessibility |
|---|---|---|---|---|---|
| **Badge** | `src/components/Badge.tsx` | Status, Cap-Tier, and Exchange pills | `default`, `accent`, `positive`, `negative`, `info`, `neutral`, `large-cap`, `mid-cap`, `small-cap`, `nse`, `bse` | Static, Pulsing dot | High-contrast text, color-independent icon/label |
| **Stat** | `src/components/Stat.tsx` | Metric tile with label, tabular number, and Delta | `default`, `compact`, `card` | Default, Loading, Empty | `font-mono font-tabular`, integrated `<Tooltip>` |
| **Delta** | `src/components/Delta.tsx` | Formatted gain/loss percentage & currency changes | `percent`, `currency`, `points` | Positive, Negative, Zero | Screen-reader prefix ("up"/"down"), `text-gain`/`text-loss` |
| **DataTable** | `src/components/DataTable.tsx` | Sortable financial table with sticky header/columns | `default`, `period` | Hover row, Sorted col, Empty | Screen-reader `<caption>`, sort indicators, scroll cue |
| **ChartTooltip** | `src/components/ChartTooltip.tsx` | Unified hover tooltip for Recharts | Standard | Active, Inactive | High-contrast frosted glass, ARIA tags |
| **MethodologyDisclosure** | `src/components/MethodologyDisclosure.tsx` | Algorithmic calculation formula and explanation | Inline, Popover | Collapsed, Expanded | `aria-expanded`, keyboard dismissible |
| **Disclaimer** | `src/components/Disclaimer.tsx` | SEBI-adjacent informational disclaimer banner | Standard, Compact | Static | Informational landmark, accessible contrast |

---

## 3. Navigation, Search & Input Controls

| Component | Path | Purpose | Variants | State Completeness | Accessibility |
|---|---|---|---|---|---|
| **Tabs** | `src/components/Tabs.tsx` | Tabbed navigation and panel switcher | `underline`, `pills`, `segment` | Active, Hover, Focus, Disabled | ARIA `role="tablist"`, keyboard Arrow cycling |
| **CommandPalette**| `src/components/CommandPalette.tsx` | Global ⌘K search across stocks, screens, and tools | Standard | Open, Closed, Searching | Full keyboard navigation, `role="combobox"` |
| **Tooltip** | `src/components/Tooltip.tsx` | Contextual hover/focus explanatory tooltip | Top, Bottom, Left, Right | Visible, Hidden | `role="tooltip"`, `aria-describedby`, Escape dismiss |
| **Input** | `src/components/Input.tsx` | Text and numeric input field | Standard, Search | Default, Focus, Error, Disabled | Focus ring, `role="alert"` for error messages |
| **Select** | `src/components/Select.tsx` | Dropdown selection menu | Standard | Default, Open, Selected, Disabled | Keyboard navigable, error state binding |
| **FormField** | `src/components/FormField.tsx` | Form control wrapper with label, error, and helper | Standard | Default, Error, Required | Label-input id association, required indicator |
| **Button** | `src/components/Button.tsx` | Canonical interactive button | `primary`, `secondary`, `outline`, `ghost`, `danger` | Default, Hover, Active, Focus, Loading, Disabled | Min 44px touch target, focus visible |

---

## 4. Specialized Financial & Analytical Widgets

| Component | Path | Purpose | Key Sub-Components |
|---|---|---|---|
| **ForensicScorecard** | `src/components/ForensicScorecard.tsx` | Visual display of Piotroski, Altman, Beneish forensic scores | Score badges, methodology popovers, criteria check-lists |
| **DuPontBreakdown** | `src/components/DuPontBreakdown.tsx` | Interactive 3-factor and 5-factor ROE deconstruction | Multiplier tree, formula bars, historical trendlines |
| **CompareCompanyPicker** | `src/components/CompareCompanyPicker.tsx` | Ticker selector with curated comparison presets | Preset pill buttons, search combobox, selected badge list |
| **PortfolioDoctorWidget**| `src/components/PortfolioDoctorWidget.tsx` | Automated portfolio health and risk diagnostic | Health score dial, concentration alerts, Piotroski flags |
| **TaxLossHarvestingWidget**| `src/components/TaxLossHarvestingWidget.tsx`| Capital gains tax-loss harvesting calculator | Loss-making holding table, estimated tax savings card |
| **FundOverlapXRay** | `src/components/FundOverlapXRay.tsx` | Cross-mutual fund portfolio overlap calculator | Overlap percentage dial, common holding breakdown |
| **SectorMatrixTable** | `src/components/SectorMatrixTable.tsx` | Sector return matrix and alpha rankings | 1D/1W/1M/1Y return heatmap, sector breadth |
| **MarketCorporateActionsWidget**| `src/components/MarketCorporateActionsWidget.tsx`| Corporate actions calendar (Dividends, Splits, Bonuses) | Upcoming/recent filter tabs, record date badges |
