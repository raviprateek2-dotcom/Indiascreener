/** @type {import('tailwindcss').Config} */
//
// IndiScreener design tokens — BUILD_PLAN.md Prompt 8, pulled forward to
// precede Prompt 5's frontend work per explicit decision.
//
// This file is the single source of truth for color/type/spacing tokens.
// Full rationale (contrast-ratio math, colorblind-safety rule, why the
// layer steps are sized the way they are) lives in
// docs/DESIGN_SYSTEM.md — read that before changing any value here.
//
// Hard rules encoded below, do not violate silently:
//   1. `gain`/`loss` colors are reserved exclusively for gain/loss data
//      (CLAUDE.md-adjacent design rule). Never reuse them for generic
//      success/error UI state — use `warning`/`info`/`accent` instead.
//   2. Every actual number (price, ratio, table cell) renders in the
//      `sans` family with `tabular-nums` (a built-in Tailwind utility) —
//      never in `display`. The `display` family (Fraunces) is for
//      headings, company names, and editorial copy only.
//   3. Every gain/loss color pairing must ship with a redundant
//      non-color cue (arrow/sign) — see src/components/Delta.tsx, which
//      is the only sanctioned way to render a gain/loss figure.
module.exports = {
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Base surfaces — dark-first. Steps verified via WCAG relative
        // luminance to actually be perceptible (see DESIGN_SYSTEM.md):
        // surface/base = 1.20:1, elevated/surface = 1.32:1,
        // border/base = 3.08:1 (clears WCAG 1.4.11's 3:1 for meaningful
        // UI-component boundaries).
        base: "#0B0E14",
        surface: "#1B212C",
        elevated: "#2D3644",
        border: "#566173",

        // Light-mode mirror (same structure, inverted). Applied via a
        // `.light` class / `prefers-color-scheme`, wired up when light
        // mode is actually implemented — tokens defined now so nothing
        // downstream hardcodes a dark-only value.
        "base-light": "#F7F7F5",
        "surface-light": "#FFFFFF",
        "elevated-light": "#EDEEF0",
        "border-light": "#C7CCD3",

        // Text
        "text-primary": "#F0F1F3",
        "text-secondary": "#9BA1AE",
        "text-primary-light": "#14161A",
        "text-secondary-light": "#5B6472",

        // Signature accent (amber/gold) — primary actions, links, focus
        // rings, and doubles as the "warning" semantic state. Verified
        // 10.36:1 against `base`.
        accent: {
          DEFAULT: "#F0B429",
          muted: "#D4A017",
        },

        // Semantic states that are NOT gain/loss, so they never collide
        // with "price moved" meaning.
        info: "#5B8DEF",
        warning: "#F0B429", // same as accent by design — one fewer hue to track

        // Gain/loss — reserved exclusively for this. Lighter pair used
        // for text (7-10:1 contrast, visually balanced weight between
        // red and green); saturated pair reserved for badge/chip fills
        // only. Always pair with Delta's arrow/sign, never color alone.
        gain: {
          DEFAULT: "#34D399",
          strong: "#22C55E",
        },
        loss: {
          DEFAULT: "#F87171",
          strong: "#EF4444",
        },

        // Categorical chart series. Deliberately ordered by *descending
        // luminance* (13.40 / 10.38 / 5.98 / 4.56 against `base`), not
        // just by hue: a stacked chart coloured on hue alone is
        // unreadable to anyone with colour blindness, and the first
        // palette tried here had amber and teal at a 1.00 contrast ratio
        // — identical in greyscale. This ramp keeps stack layers ordered
        // even with no colour perception at all.
        //
        // Colour is still never the only carrier: any chart using these
        // must also label its series with values (see
        // ShareholdingTrend's legend) and provide a text alternative.
        series: {
          1: "#FCD34D",
          2: "#2DD4BF",
          3: "#5B8DEF",
          4: "#8B5CF6",
        },
      },
      fontFamily: {
        // Wired to CSS variables set by next/font in layout.tsx.
        display: ["var(--font-fraunces)", "Georgia", "serif"],
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
      fontSize: {
        // Named roles, not just sizes — so a component picks by intent
        // ("hero", "table-cell") not by guessing a pixel value.
        hero: ["2.5rem", { lineHeight: "1.1", letterSpacing: "-0.01em" }],
        "section-heading": ["1.5rem", { lineHeight: "1.25" }],
        "card-heading": ["1.125rem", { lineHeight: "1.3" }],
        body: ["0.9375rem", { lineHeight: "1.5" }],
        "table-cell": ["0.875rem", { lineHeight: "1.4" }],
        label: ["0.75rem", { lineHeight: "1.3", letterSpacing: "0.02em" }],
      },
      spacing: {
        // Extends Tailwind's default 4px scale with the wider steps the
        // editorial layout goal needs at desktop breakpoints.
        18: "4.5rem",
        22: "5.5rem",
        30: "7.5rem",
      },
      transitionDuration: {
        DEFAULT: "150ms",
      },
    },
  },
  plugins: [],
};
