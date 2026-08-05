"use client";

/**
 * The resolved theme, owned once and shared — BUILD_PLAN.md Prompt 8.
 *
 * Same shape as `SessionProvider`, for the same reason: anything that
 * needs to know the current theme needs the *same* answer at the *same*
 * moment.
 *
 * **This provider exists because a per-component `useTheme()` hook does
 * not work.** An earlier version had each caller hold its own
 * `preference`/`systemPrefersLight` state. That looked fine in
 * isolation — `ThemeToggle` in the header worked, `PriceChart` picked up
 * the theme on mount — but they were two independent pieces of React
 * state reading the same signals, not one shared value. Clicking the
 * toggle updated the header's own state and applied the class to
 * `<html>`; `PriceChart`'s separate hook instance never re-rendered,
 * because nothing in *its* state had changed. The chart would sit on the
 * old theme, sometimes matching the page and sometimes not, until a full
 * reload. A toggle that desyncs part of the page is worse than no toggle
 * — it reads as broken rather than as a missing feature. One provider,
 * one `resolved` value, every consumer in lockstep, closes that off by
 * construction.
 *
 * **Reads `preference` and `systemPrefersLight` via `useSyncExternalStore`,
 * not `useState` + an effect.** See the two store triples in `theme.ts`
 * for why: that version worked, but every test touching a themed
 * component logged an `act()` warning because the correction landed
 * outside any recognised scope. `useSyncExternalStore` is React's actual
 * primitive for "read an external, mutable source of truth" — matchMedia
 * and localStorage, precisely these two — and it comes with the
 * hydration-safety behaviour a hand-rolled version was reimplementing
 * (and getting only approximately right).
 */

import { createContext, useCallback, useContext, useEffect, useSyncExternalStore } from "react";
import type { ReactNode } from "react";

import {
  applyTheme,
  getServerPreferenceSnapshot,
  getServerSystemPreferenceSnapshot,
  getStoredPreferenceSnapshot,
  getSystemPreferenceSnapshot,
  resolveTheme,
  storePreference,
  subscribeToStoredPreference,
  subscribeToSystemPreference,
  type ResolvedTheme,
  type ThemePreference,
} from "@/lib/theme";

type ThemeValue = {
  preference: ThemePreference;
  resolved: ResolvedTheme;
  setPreference: (next: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const preference = useSyncExternalStore(
    subscribeToStoredPreference,
    getStoredPreferenceSnapshot,
    getServerPreferenceSnapshot,
  );
  const systemPrefersLight = useSyncExternalStore(
    subscribeToSystemPreference,
    getSystemPreferenceSnapshot,
    getServerSystemPreferenceSnapshot,
  );

  const resolved = resolveTheme(preference, systemPrefersLight);

  // The class on <html> is the rendering source of truth for anything
  // that reads a CSS custom property, so it has to track `resolved`
  // regardless of what changed it. This is a genuine effect, not a
  // setState-in-effect: it synchronises React's computed value with the
  // DOM, which is exactly the case react-hooks/set-state-in-effect's own
  // message endorses ("update external systems with the latest state
  // from React").
  useEffect(() => {
    applyTheme(resolved);
  }, [resolved]);

  const setPreference = useCallback((next: ThemePreference) => {
    storePreference(next);
  }, []);

  return (
    <ThemeContext.Provider value={{ preference, resolved, setPreference }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext);
  if (value === null) {
    throw new Error("useTheme must be used inside a ThemeProvider");
  }
  return value;
}
