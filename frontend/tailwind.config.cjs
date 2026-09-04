/** @type {import('tailwindcss').Config} */
//
// IndiScreener design tokens — BUILD_PLAN.md Prompt 8.
//
// Colour values live in `src/app/globals.css` as CSS custom properties,
// two palettes deep (dark and light); this file maps them onto Tailwind
// names. Full rationale — contrast-ratio math for both palettes, the
// colourblind-safety rule, why the layer steps are sized the way they
// are — lives in docs/DESIGN_SYSTEM.md. Read that before changing a
// value there.
//
// **Why `rgb(var(--x) / <alpha-value>)` and not a custom property
// holding a hex.** Tailwind's opacity modifiers (`border-border/40`,
// already used in the screener results table) compile to
// `rgb(<channels> / 0.4)`. A property holding `#566173` cannot take an
// alpha that way — the utility produces an invalid colour and the border
// silently disappears. Storing space-separated channels keeps every
// existing `/nn` modifier working.
//
// Hard rules encoded below, do not violate silently:
//   1. `gain`/`loss` colours are reserved exclusively for gain/loss data.
//      Never reuse them for generic success/error UI state — use
//      `warning`/`info`/`accent` instead.
//   2. Every actual number (price, ratio, table cell) renders in the
//      `sans` family with `tabular-nums` — never in `display`.
//   3. Every gain/loss colour pairing must ship with a redundant
//      non-colour cue (arrow/sign) — see src/components/Delta.tsx, the
//      only sanctioned way to render a gain/loss figure.
//   4. No raw hex in components. Thirteen accumulated unchallenged and
//      are the reason light mode was a palette-derivation job rather
//      than a one-line job.
const token = (name) => `rgb(var(${name}) / <alpha-value>)`;

module.exports = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        // Layer depth. In dark mode these carry the perceptible fill
        // steps documented in DESIGN_SYSTEM.md (1.20 / 1.32). In light
        // mode they cannot: the top of the luminance range is compressed,
        // so off-white to white spans only 1.22 end to end. Light mode
        // therefore leans on `border` for separation — which is what the
        // design doc already said the fills were, a supplementary depth
        // cue rather than the primary boundary mechanism.
        base: token("--color-base"),
        surface: {
          // `bg-surface` / `border-surface` still resolve via DEFAULT.
          // `muted` and `elevated` back the `bg-surface-muted` /
          // `bg-surface-elevated` classes that were used across ~28
          // components but never defined -- Tailwind generated no rule for
          // them, so those panels rendered with no background at all.
          // `elevated` aliases the top-level elevated token (they were
          // meant to be the same raised-panel fill); `muted` is its own
          // subtle recessed step (see globals.css for both palettes).
          DEFAULT: token("--color-surface"),
          muted: token("--color-surface-muted"),
          elevated: token("--color-elevated"),
        },
        elevated: token("--color-elevated"),
        border: {
          // `border-hover` / `border-strong` were referenced for emphasis/
          // hover border states but never defined; both map to the
          // existing text-secondary tone already used elsewhere as an
          // emphasized border (`hover:border-text-secondary/40`).
          DEFAULT: token("--color-border"),
          hover: token("--color-text-secondary"),
          strong: token("--color-text-secondary"),
        },

        "text-primary": token("--color-text-primary"),
        "text-secondary": token("--color-text-secondary"),
        "text-muted": token("--color-text-muted"),

        // Global intelligence & dossier dark-mode surface token aliases
        "surface-bg-card": token("--color-surface"),
        "surface-bg-subtle": token("--color-surface-muted"),
        "surface-bg-base": token("--color-base"),
        "surface-border": token("--color-border"),
        "surface-text-primary": token("--color-text-primary"),
        "surface-text-secondary": token("--color-text-secondary"),
        "surface-text-muted": token("--color-text-muted"),
        "brand-primary": token("--color-accent"),
        "brand-primary-contrast": token("--color-accent-contrast"),

        accent: {
          DEFAULT: token("--color-accent"),
          muted: token("--color-accent-muted"),
          // Was referenced as `text-accent-contrast` in ~20 components but
          // never actually defined here or in globals.css -- Tailwind
          // silently generated no rule for it, so every one of those
          // elements fell back to inherited text-primary instead: near-
          // white text on the bright-gold accent background in dark mode,
          // ~1.6:1 contrast (WCAG minimum is 4.5:1) -- effectively
          // invisible. See globals.css for the actual per-theme values.
          contrast: token("--color-accent-contrast"),
        },

        info: token("--color-info"),
        warning: token("--color-accent"), // same as accent by design

        gain: {
          DEFAULT: token("--color-gain"),
          strong: token("--color-gain-strong"),
        },
        loss: {
          DEFAULT: token("--color-loss"),
          strong: token("--color-loss-strong"),
        },

        // Categorical chart series, ordered by monotonic luminance so a
        // stacked chart stays readable with no colour perception at all.
        series: {
          1: token("--color-series-1"),
          2: token("--color-series-2"),
          3: token("--color-series-3"),
          4: token("--color-series-4"),
        },

        avatar: {
          1: token("--color-avatar-1"),
          2: token("--color-avatar-2"),
          3: token("--color-avatar-3"),
          4: token("--color-avatar-4"),
          5: token("--color-avatar-5"),
          6: token("--color-avatar-6"),
          7: token("--color-avatar-7"),
          8: token("--color-avatar-8"),
          9: token("--color-avatar-9"),
          10: token("--color-avatar-10"),
          11: token("--color-avatar-11"),
          12: token("--color-avatar-12"),
        },

        // Market heatmap diverging scale. Luminance encodes magnitude,
        // hue encodes direction, and the sign is carried by the number
        // printed on every tile — colour is a scanning aid there, never
        // the information. Tokenised so the scale is themed alongside
        // everything else instead of living as raw hex in the component.
        heat: {
          "loss-3": token("--color-heat-loss-3"),
          "loss-2": token("--color-heat-loss-2"),
          "loss-1": token("--color-heat-loss-1"),
          flat: token("--color-heat-flat"),
          "gain-1": token("--color-heat-gain-1"),
          "gain-2": token("--color-heat-gain-2"),
          "gain-3": token("--color-heat-gain-3"),
        },

        // Cap-tier badges (replaces raw indigo/teal/amber in MoversList, CapTierBadge).
        // See globals.css for contrast ratios on both palettes.
        badge: {
          large: token("--color-badge-large"),
          mid:   token("--color-badge-mid"),
          small: token("--color-badge-small"),
        },

        // Analyst consensus levels (replaces hardcoded returns in format.ts).
        // Rule: these are exclusively for consensus data — never repurpose for
        // generic success/warning/error UI state (use gain/loss/accent for that).
        consensus: {
          "strong-buy":  token("--color-consensus-strong-buy"),
          buy:           token("--color-consensus-buy"),
          hold:          token("--color-consensus-hold"),
          sell:          token("--color-consensus-sell"),
          "strong-sell": token("--color-consensus-strong-sell"),
        },

        // Risk meter levels (replaces hardcoded colors in RiskMeterWidget.tsx).
        // Same colourblind-safety rule as gain/loss: pair with a non-colour cue.
        risk: {
          low:    token("--color-risk-low"),
          medium: token("--color-risk-medium"),
          high:   token("--color-risk-high"),
        },
      },
      fontFamily: {
        display: ["var(--font-fraunces)", "Georgia", "serif"],
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
      fontSize: {
        hero: ["2.5rem", { lineHeight: "1.1", letterSpacing: "-0.01em" }],
        "section-heading": ["1.5rem", { lineHeight: "1.25" }],
        "card-heading": ["1.125rem", { lineHeight: "1.3" }],
        body: ["0.9375rem", { lineHeight: "1.5" }],
        "table-cell": ["0.875rem", { lineHeight: "1.4" }],
        label: ["0.75rem", { lineHeight: "1.3", letterSpacing: "0.02em" }],
      },
      spacing: {
        18: "4.5rem",
        22: "5.5rem",
        30: "7.5rem",
      },
      maxWidth: {
        reading: "42rem",
        research: "72rem",
        wide: "90rem",
      },
      borderRadius: {
        card: "var(--radius-card)",
        button: "var(--radius-button)",
        input: "var(--radius-input)",
        modal: "var(--radius-modal)",
      },
      transitionDuration: {
        DEFAULT: "150ms",
        fast: "100ms",
        normal: "200ms",
        slow: "350ms",
      },
      transitionTimingFunction: {
        DEFAULT: "var(--ease-out)",
        spring: "var(--ease-spring)",
        subtle: "var(--ease-subtle)",
        out: "var(--ease-out)",
        in: "var(--ease-in)",
        "in-out": "var(--ease-in-out)",
      },
    },
    // Full override (not `extend`), deliberately: Tailwind's `fontSize`
    // scale ships a key literally named `base` (its default 1rem size),
    // and this project's colour palette also has a `base` (the page
    // background). Both live under the same `text-` class prefix, so
    // `extend.colors` alone made Tailwind emit TWO separate `.text-base`
    // rules -- one for font-size, one for colour -- and the colour one
    // (generated later) silently won the cascade wherever `text-base` /
    // `sm:text-base` / etc. was combined with any other text-colour
    // class, forcing that text to the page's own background colour.
    // Effectively invisible text, in both themes, anywhere in the app
    // that used the ordinary 1rem `text-base` font-size utility.
    // Re-deriving `textColor` here, minus `base`, removes the colliding
    // rule without touching `bg-base`/`border-base`/the many
    // `text-[color:theme(colors.base)]` call sites, none of which read
    // through this key.
    textColor: ({ theme }) => {
      const { base: _base, ...rest } = theme("colors");
      return rest;
    },
  },
  plugins: [],
};
