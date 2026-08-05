# Prompt 8 — Implementation Plan

Design System, Immersive UI & Learning Layer. Written 2026-08-05, before
any code, per CLAUDE.md's "plan first, pause for review".

BUILD_PLAN's Prompt 8 text is the requirement; this is the route through
it. Read that section alongside this one.

---

## What already exists (do not rebuild)

Prompt 8's "establish the design system first" was **pulled forward to
2026-08-03** so Prompt 5's pages were built against real tokens. So the
starting position is much further along than the prompt assumes:

| Asset | State |
|---|---|
| `docs/DESIGN_SYSTEM.md` | 152 lines, with the contrast math |
| `frontend/tailwind.config.cjs` | Full token set: colour, type roles, spacing, motion |
| `Delta.tsx`, `Skeleton.tsx`, `Disclaimer.tsx` | The three enforcement components |
| `prefers-reduced-motion` | Wired globally in `globals.css` |
| `content.glossary_terms` | Table exists (id, term, slug, short_definition, long_explanation, category) |
| `content.learn_articles` | Table exists (id, title, slug, content_markdown, category) |
| `users.learning_progress` | Table exists (id, user_id, term_or_article_slug, viewed_at) |
| `app/services/sanitize.py` | Markdown → HTML, allow-list, built in Prompt 2 for exactly this |

**Nothing reads or writes any of the three Learning tables.** No service,
no router, no seed data. The Learning layer is greenfield on a ready
schema — which is the good case: the security-sensitive part (markdown
sanitisation) was settled before there was any pressure to ship content.

---

## Slice A — Close the design-system gaps

### A1. The light-mode tokens are the wrong shape (do this first)

`tailwind.config.cjs` defines light mode as **parallel token names** —
`base-light`, `surface-light`, `text-primary-light`, `border-light`. Its
comment claims this means "nothing downstream hardcodes a dark-only
value". That is not what happened. Every component writes `bg-base`,
`text-text-primary`, `border-border`, and each of those *is* the dark
value. The light tokens are unreferenced by anything.

Wiring them as named tokens would mean editing every call site to
`bg-base dark:bg-base light:bg-base-light` — several hundred edits, and
permanently fragile, since any new component that forgets the variant is
silently dark-only.

**The fix is to change the token indirection, not the call sites.**
Tailwind colours become CSS custom properties:

```js
base: "var(--color-base)",
surface: "var(--color-surface)",
```

and `globals.css` carries the two palettes:

```css
:root { --color-base: #0B0E14; ... }          /* dark, the default */
:root.light { --color-base: #F7F7F5; ... }
@media (prefers-color-scheme: light) {
  :root:not(.dark) { --color-base: #F7F7F5; ... }
}
```

Every existing `bg-base` keeps working untouched and simply resolves
differently. The `*-light` token names get **deleted**, because after
this they'd be a second way to say the same thing — the exact "two
sources of truth" the config header warns against.

Cost: one config file, one stylesheet, zero component edits.

### A2. The 13 hardcoded hex values

Prompt 8's verification says to "spot-check for hardcoded values
bypassing the system". Two components already do:

**`MarketHeatmap.tsx` — 7 values.** A diverging red→green scale
(`#882C2E` … `#18733D`) plus a flat tile. These aren't sloppiness: the
file's comment records that they were contrast-verified against
`#F0F1F3`, the light text that sits on them, and that mid-loss vs flat
were checked for greyscale separation. That verification is **only valid
for dark mode**. Light mode needs a second scale carrying dark text,
verified the same way — an inversion would not be.

Both scales move into CSS variables (`--heat-loss-3` … `--heat-gain-3`)
so the component references tokens and the palettes live with the others.

**`PriceChart.tsx` — 6 values.** Harder, and worth stating plainly:
`lightweight-charts` is a canvas library configured with JS colour
strings, so it cannot consume Tailwind classes at all. It must read the
resolved custom properties at runtime via `getComputedStyle`, and
**re-read them on theme change** — otherwise switching to light mode
leaves a dark chart on a white page until reload. This needs the theme
to be observable, which is the one place A1 has an API consequence: a
`useTheme()` hook the chart can subscribe to.

### A3. Chart theming

`DESIGN_SYSTEM.md` lists this as deferred "until `lightweight-charts` is
actually installed". It is installed. Recharts components already use
`series-1..4`; the candlestick chart is the remaining one.

### Verification for A

- Both modes render on every page: `/`, `/screener`, `/company/[symbol]`,
  `/watchlist`, `/alerts`, `/compare`, `/funds`, and the four auth pages.
- Contrast math for the new light heatmap scale recorded in
  `DESIGN_SYSTEM.md` the same way the dark one was — a table, not a
  claim.
- A lint rule or test that **fails on a new raw hex** in
  `src/components` and `src/app`. Without it this slice decays: the whole
  reason there were 13 was that nothing objected to the first one.
- `prefers-reduced-motion` still honoured; theme switch is not animated.

---

## Slice B — Learning layer backend

New files: `app/services/learning.py`, `app/api/routers/learn.py`,
`backend/scripts/seed_glossary.py`, one migration, one test module.

### Endpoints

| Route | Auth | Notes |
|---|---|---|
| `GET /learn/glossary` | public | list + `?q=` search |
| `GET /learn/glossary/{slug}` | public | 404 on unknown |
| `GET /learn/articles` | public | index, no bodies |
| `GET /learn/articles/{slug}` | public | markdown → sanitised HTML server-side |
| `POST /learn/progress` | required | records a view |
| `GET /learn/progress` | required | the person's own viewed slugs |

Search stays `ILIKE` over `term` and `short_definition`, ordered by
`term`. Postgres full-text is available and is not warranted for a
corpus of a few dozen rows; revisit if the corpus grows an order of
magnitude.

### A schema problem to fix in the same slice

`users.learning_progress` has **no unique constraint on
`(user_id, term_or_article_slug)`**. As written, every view inserts a
row, so the table is an unbounded append log and "terms you've viewed"
requires a `DISTINCT` that gets slower forever. Migration adds the
constraint and the write becomes an upsert touching `viewed_at`.

Worth noticing *why* it's shaped that way: a view log is what you build
when you intend to count views. The constraint is the schema stating
that we don't.

### The two non-negotiables, handled structurally

BUILD_PLAN: content must be **original writing**, and **strictly
definitional** — never advising what to do.

**No-advice is testable and will be tested.** A test over every seeded
row failing on directive phrasing: `you should`, `we recommend`,
`buy`, `sell`, `invest in`, `target price`, `undervalued`,
`overvalued`, `good time to`, `must own`. Note `undervalued` and
`overvalued` are in that list deliberately — they read as descriptive
but assert a judgement about price the app must not make. A glossary
entry for P/E may say what a high or low ratio *is*; it may not say what
a high one *means for you*.

**Originality cannot be verified by me, and I should not pretend
otherwise.** I can write original prose, but I can't check my own output
against sources I was trained on. That check is yours by construction,
which is why the first batch is deliberately small:

- **Batch 1: 8 terms**, spanning the categories (`pe`, `roe`,
  `debt_to_equity`, `market_cap`, `rsi_14`, `sma_50`, `promoter_pledge_pct`,
  `fii_pct`) — enough to judge voice, depth and closeness.
- After your review: the remaining 17 metric terms.
- Then articles, one at a time.

### No gamification

BUILD_PLAN forbids mechanics that manufacture urgency to return. Unlike
the watchlist digest, progress *is* stateful by necessity, so the
constraint lands on presentation: no counts, no streaks, no "3 of 25
complete", no badge. A test in the shape of the existing digest one —
assert the rendered output contains no `\d+ of \d+`, no "streak", no
progress bar.

---

## Slice C — Contextual definitions

BUILD_PLAN: definitions on every metric label app-wide, "a small info
affordance… not a jarring native browser tooltip".

### The structural idea

`METRICS` in `app/services/screener/metrics.py` holds **25 entries** and
is already the single authority for what the evaluator accepts (rule 3,
carried into the UI in Prompt 4). Glossary slugs key off the same
registry, and a test asserts **every `METRICS` key has a glossary term**.

That makes the failure mode impossible rather than unlikely: adding a
metric without writing its definition fails the suite instead of shipping
a label with a dead info icon. Same shape as `GET /screener/metrics`
generating the rule builder — one whitelist, one place, and the second
thing derived from it rather than maintained alongside it.

### The component

`<MetricLabel metric="pe" />` — label text plus a button opening a
popover. Requirements, since a tooltip is the classic accessibility
failure:

- A real `<button>`, keyboard reachable, `aria-expanded`, Escape closes.
- Content linked by `aria-describedby`, not `title` (which BUILD_PLAN
  rules out anyway, and which screen readers treat inconsistently).
- Works on touch — hover-only would hide every definition on mobile.
- Links through to the full glossary entry.

### Where it goes

Screener result headers, company detail tables, watchlist headers,
compare table row labels. **The `RuleBuilder` metric `<select>` is the
awkward one**: a popover cannot live inside an `<option>`. The
affordance sits beside the select and describes the *currently selected*
metric.

---

## Slice D — Learn section, onboarding, restyle sweep

- `/learn` — glossary search plus article index. Editorial layout per
  BUILD_PLAN, distinct from the dense table layout used for results.
- `/learn/[slug]` — article, server-rendered from sanitised HTML.
- **Disclaimer question** (see Open Questions): articles explaining
  candlestick patterns are signal-adjacent even though the Learn pages
  aren't screening pages.
- **Onboarding** — brief, skippable, non-blocking. Dismissal in
  `localStorage`, which is fine here: CLAUDE.md rule 6 bars auth tokens
  from `localStorage`, not UI preferences.
- **Restyle sweep** — the prompt's own verification: tokens referenced
  across ≥3 feature areas, no hardcoded values bypassing the system. A2's
  lint rule does the ongoing enforcement.

---

## Sequencing

A → B → C → D, with one overlap: **C's plumbing and its
every-metric-has-a-definition test can be built before B's content
exists**, and should be — the test failing loudly with 25 missing terms
is a useful worklist rather than an error.

A is mechanical and low-risk. B carries the compliance weight. C is small
once B exists. D is the largest surface area but the least novel.

---

## Open questions — answer before Slice A starts

1. **Light mode: system preference only, or a manual toggle too?** A
   toggle needs persisted state and a `useTheme()` hook, which A2's chart
   work wants anyway. System-only is less code but means someone on a
   light-defaulted OS can never get the dark theme this app was designed
   around.
2. **Glossary scope: the 25 `METRICS` entries only, or wider?** A reader
   hitting "circuit limit", "bonus issue" or "bhav copy" on a company
   page has no entry under the narrow scope. Wider is more writing and
   more originality review.
3. **Do Learn articles carry the disclaimer?** My read: yes on anything
   naming a signal (candlestick patterns, RSI thresholds), because rule 4
   is about where a signal is *shown* and an article showing what a
   pattern looks like qualifies. Cheap, and the failure direction of
   guessing wrong is asymmetric.
4. **How many articles in the first pass?** BUILD_PLAN names three by
   example. I'd write one, have you review it end to end, then continue.
