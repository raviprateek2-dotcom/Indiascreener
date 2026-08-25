# Design Constitution: Indiscreener

## 1. Visual Philosophy & Tone
Indiscreener is an **institutional analytical instrument**, not a consumer social media app or a speculative trading casino.
- **Tone:** Objective, clean, calm, precise, authoritative.
- **Aesthetic:** Editorial FinTech typography, crisp borders, subtle elevation, mathematical alignment.
- **Zero Visual Noise:** No spinning casino wheels, no confetti, no flashing neon alerts, no intrusive banner spam.

---

## 2. Semantic Design Tokens

All components must strictly utilize semantic design tokens:

| Token Category | Tailwind Semantic Class | Purpose / Usage |
| :--- | :--- | :--- |
| **Surface & Base** | `bg-base`, `bg-surface`, `bg-surface-muted`, `bg-elevated` | Canvas background, card containers, dialog backdrops |
| **Borders** | `border-border`, `border-border/70`, `border-border/40` | Structural dividers, table row separators, input outlines |
| **Typography** | `text-text-primary`, `text-text-secondary`, `text-accent` | Primary headings/data, secondary sublabels, brand focus |
| **Gains / Upward** | `text-gain`, `bg-gain-bg`, `border-gain` | Positive financial growth, ROCE $>20\%$, margin expansion |
| **Losses / Warnings**| `text-loss`, `bg-loss-bg`, `text-warning`, `bg-warning/10` | Negative returns, high debt leverage, critical pledge warnings |
| **Data Numbers** | `font-mono`, `tabular-nums` | Financial tables, stock prices, ratios, market caps |

---

## 3. Responsive & Density Rules

- **Mobile First:** Navigation drawer, horizontal swipe tables (`scroll-momentum-x`), and bottom sheets for complex filters.
- **Table Density Control:** Support both `Compact` (`py-2 px-3 text-xs` for dense multi-row scanning) and `Comfortable` (`py-3.5 px-4 text-table-cell` for relaxed inspection).
- **Dark Mode Harmony:** Absolute contrast parity between light and dark modes across all charts, tables, and modal dialogs.
