# Design System

BUILD_PLAN.md Prompt 8, pulled forward to precede Prompt 5's frontend work
(decided 2026-08-03, so the company detail page is built against real
tokens from the start instead of being restyled later).

**Source of truth for actual values**: `frontend/tailwind.config.cjs`.
This file explains the *why* — read it alongside the config, not instead
of it, since values drift and this doc could go stale first.

## Why dark-first, and why these specific colors

BUILD_PLAN calls for "dark-first theme... restrained near-neutral palette
with one or two signature accent colors... red/green reserved exclusively
for gain/loss." Screener.in (a direct competitor) actually ships a dark
theme-color (`#222530`, confirmed via a real fetch of their page), so
dark-first isn't a novel bet here, just table stakes done properly.

The layer-depth colors (`base` → `surface` → `elevated`) went through a
real revision. The first pass (`#0B0E14` → `#12151C` → `#1A1E28`)
computed to a WCAG contrast ratio of ~1.06–1.10 between adjacent layers —
imperceptible; cards would have looked identical to the page background.
Recomputed with the actual relative-luminance formula until the steps
were both perceptible and matched a typical dark-UI feel:

| pair | ratio |
|---|---|
| surface vs base | 1.20:1 |
| elevated vs surface | 1.32:1 |
| elevated vs base | 1.58:1 |
| border vs base | 3.08:1 |

`border` is the one that matters for WCAG compliance specifically:
1.4.11 (Non-text Contrast) requires 3:1 for meaningful UI-component
boundaries, and `#566173` against `#0B0E14` clears that at 3.08:1. The
fill-color steps (surface/elevated) are supplementary depth cues, not the
primary boundary mechanism — components should use a `border` where the
distinction actually needs to be reliable, not lean on the fill alone.

Text contrast, all verified against `base`:

| token | hex | ratio vs base |
|---|---|---|
| text-primary | `#F0F1F3` | 17.09:1 |
| text-secondary | `#9BA1AE` | 7.45:1 |
| accent | `#F0B429` | 10.36:1 |
| gain | `#34D399` | 10.05:1 |
| loss | `#F87171` | 6.98:1 |

The lighter `gain`/`loss` pair is used for text specifically because the
more saturated pair (`#22C55E` / `#EF4444`) is visibly less balanced —
red only clears AA by 5.13:1 against green's 8.48:1 at equivalent
saturation, so at the same visual weight red reads weaker on a dark
background. The saturated pair is kept for badge/chip fills only, where
that imbalance doesn't matter as much.

## The gain/loss rule is a hard rule, not a style preference

Red/green-only encoding fails ~8% of men (red-green color blindness) and
fails screen readers outright. Every gain/loss figure must carry a
redundant non-color cue — an arrow and a sign, not color alone. This is
enforced by construction: `frontend/src/components/Delta.tsx` is the only
sanctioned way to render a gain/loss number anywhere in the app.
`gain`/`loss` tokens must never be reused for generic success/error UI
state (there's a separate `warning`/`info`/`accent` set for that) —
otherwise "green" stops reliably meaning "price went up."

## Typography

- **`display` (Fraunces)** — section headings, company names, editorial
  copy. Distinctive on purpose: neither screener.in, Tickertape, nor
  Zerodha Console uses anything but plain sans-serif, so this alone reads
  as more considered.
- **`sans` (Inter)** — body text, and **every actual number** (price,
  ratio, table cell) with the built-in Tailwind `tabular-nums` utility so
  columns align. The hero CMP number stays in `sans`, not `display` — a
  data product's most-looked-at figure should optimize for scan speed
  over flair.
- Both fonts loaded via `next/font/google` with `display: "swap"` and a
  `latin`-only subset, so the SSR'd company detail page (BUILD_PLAN's
  explicit instruction) doesn't pay an avoidable load-time cost for a
  variable serif.
- Named size roles (`hero`, `section-heading`, `card-heading`, `body`,
  `table-cell`, `label`) exist so components pick by intent, not by
  guessing a pixel value per usage.

## Chart series colours

The `series-1..4` tokens are ordered by **descending luminance**
(13.40 / 10.38 / 5.98 / 4.56 against `base`), not chosen by hue. This was
a real correction: the first palette tried had amber `#F0B429` and teal
`#2DD4BF` at a contrast ratio of **1.00** — literally identical in
greyscale, so a stacked chart using both would have been unreadable to
anyone with colour blindness. A monotonic luminance ramp keeps stack
layers ordered and distinguishable with no colour perception at all.

Even so, adjacent-pair separation only reaches ~1.3:1, which is not
enough on its own. So the same rule as `Delta` applies to charts:
**colour is never the only carrier of meaning.** Every chart must also

- label each series with its current value (see `ShareholdingTrend`'s
  legend), and
- provide a real text alternative — a `sr-only` table carrying the full
  series, satisfying WCAG 1.1.1.

Charts are styled from these tokens, never left on Recharts' default
theming (BUILD_PLAN Prompt 8). Recharts itself is a fixed stack decision
in CLAUDE.md and isn't re-litigated per chart.

**Corollary — every section carrying an sr-only text alternative must
wrap its on-screen readings in a labelled `role="group"`.** The text
alternative necessarily repeats the same labels and values, so without a
named region the on-screen figures aren't distinguishable from their
duplicates — for screen reader users navigating by region first, and for
tests as a direct consequence. This was learned twice (`ShareholdingTrend`,
then `ValuationHistory`) before being written down; apply it up front.

**Don't mislead with axes.** Metrics on different scales get separate
charts, never one chart with two Y axes: dual axes let lines cross and
diverge purely as an artefact of independently chosen ranges, inventing a
relationship that isn't in the data. And gaps stay gaps — `connectNulls`
must be `false`, so a missing reading is never interpolated into a line
implying data we don't have. This is the chart equivalent of the em-dash
rule.

## Motion

"Purposeful only" per BUILD_PLAN: numbers animate on change, skeleton
loaders (`src/components/Skeleton.tsx`) instead of spinners, no animation
for its own sake. `globals.css` forces near-zero animation/transition
duration under `prefers-reduced-motion: reduce` globally, rather than
requiring every component to remember to check it — this is also a real
WCAG 2.3.3 requirement, not just a preference.

## Compliance: the disclaimer is a design-system concern too

CLAUDE.md rule 4 requires the informational-only disclaimer on every
screening/signal page. `Disclaimer.tsx` intentionally does not render as
small gray footer text — it's a bordered, legible band using the `info`
token (not `warning`/gain/loss, which are reserved for market-data
meaning) so a "top of class" visual pass can't quietly make a compliance
requirement easy to miss, which is exactly the kind of thing that gets
lost in a design-polish pass if it isn't called out explicitly.

## Not yet done

- Light mode tokens are defined (`base-light`, `surface-light`, etc.) but
  not wired up via `prefers-color-scheme` or a toggle — deferred until a
  page actually needs it, so it isn't a guess.
- Chart styling (BUILD_PLAN: "custom-styled to match the system, not
  default library theming") is deferred to when `lightweight-charts` is
  actually installed — the candlestick chart work item.
