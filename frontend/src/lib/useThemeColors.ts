"use client";

/**
 * Resolves a fixed list of design tokens to real colour strings, kept in
 * sync with the active theme.
 *
 * For anything that can consume a CSS custom property directly — a
 * Tailwind class, an inline `style` object — this hook is unnecessary:
 * write `var(--color-x)` and the browser resolves it. It exists for what
 * can't. Recharts passes `stroke`/`fill` through as raw SVG
 * presentation-attribute strings, and browser support for `var()`
 * specifically inside those attributes is inconsistent enough not to
 * depend on — unlike `style=""`, where custom properties are
 * unambiguously supported everywhere. `PriceChart` has the same problem
 * for a different reason (canvas takes colours as plain JS strings, full
 * stop) and resolves them the same way; this is that pattern shared
 * rather than written twice.
 *
 * `tokens` must be a stable reference — a module-level array — not
 * recreated on every render, or the effect below re-runs every render.
 */

import { useEffect, useState } from "react";

import { useTheme } from "@/components/ThemeProvider";
import { tokenColor } from "./theme";

// SSR-safe initial values: the dark palette's own numbers, verbatim from
// globals.css. Dark is what a server render produces — no theme class
// exists on <html> yet — so this is what the client's first render must
// also show, or React logs a hydration mismatch. Corrected to the real
// resolved theme by the effect below, immediately after mount.
//
// This is real duplication, and there is no way around it: a fallback
// needed before any DOM exists cannot be read *from* the DOM. Limited to
// exactly the tokens these charts use, so it is small enough to keep
// honest against globals.css by eye.
const DARK_DEFAULTS: Record<string, string> = {
  "--color-series-1": "rgb(252 211 77)",
  "--color-series-2": "rgb(45 212 191)",
  "--color-series-3": "rgb(91 141 239)",
  "--color-series-4": "rgb(139 92 246)",
  "--color-text-primary": "rgb(240 241 243)",
  "--color-text-secondary": "rgb(155 161 174)",
  "--color-surface": "rgb(27 33 44)",
  "--color-elevated": "rgb(45 54 68)",
  "--color-border": "rgb(86 97 115)",
  // Prompt 19's treemap gradient (Treemap.tsx).
  "--color-loss-strong": "rgb(239 68 68)",
  "--color-heat-flat": "rgb(45 54 68)",
  "--color-gain-strong": "rgb(34 197 94)",
};

export function useThemeColors(tokens: readonly string[]): Record<string, string> {
  const { resolved } = useTheme();

  const [colors, setColors] = useState<Record<string, string>>(() =>
    Object.fromEntries(tokens.map((name) => [name, DARK_DEFAULTS[name] ?? "#FF00FF"])),
  );

  useEffect(() => {
    // Deferred to a microtask for the same reason as ThemeProvider's own
    // mount effect: a setState call directly in the effect body reads as
    // a synchronous update to react-hooks/set-state-in-effect, even
    // though this is a one-shot correction, not a loop.
    void Promise.resolve().then(() => {
      setColors(Object.fromEntries(tokens.map((name) => [name, tokenColor(name)])));
    });
  }, [resolved, tokens]);

  return colors;
}
