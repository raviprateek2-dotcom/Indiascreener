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

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useSyncExternalStore,
} from "react";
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

/**
 * `useLayoutEffect` on the client, `useEffect` on the server (a no-op
 * there either way) -- the standard guard for calling `useLayoutEffect`
 * in code that Next.js also renders on the server, where it would
 * otherwise log "useLayoutEffect does nothing on the server".
 */
const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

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
  //
  // **`useLayoutEffect`, not `useEffect`** -- found by actually looking at
  // rendered pages (BUILD_PLAN Prompt 8's visual pass), not by a test.
  // `PriceChart` reads the CSS custom properties synchronously inside its
  // own `useEffect` to build a canvas config lightweight-charts can't
  // otherwise consume. React runs passive effects (`useEffect`)
  // child-before-parent within a commit, and `PriceChart` is a descendant
  // of this provider, so with a plain `useEffect` here, `PriceChart`'s
  // effect ran *before* this one -- it always read the class this effect
  // was about to set, not the one it just did, landing every chart one
  // toggle behind the rest of the page (and, on first mount, on the
  // server's assumed-dark default instead of the real client theme).
  // `useLayoutEffect` closes that off by construction: React guarantees
  // every layout effect in the whole tree finishes before any passive
  // effect anywhere in the tree begins, regardless of parent/child
  // position, so the class is always on `<html>` before a descendant's
  // `useEffect` can read it. `useThemeColors` (used by the Recharts
  // components) doesn't have this problem because it defers its own read
  // into a microtask, which happens to land after this effect too -- but
  // that was incidental, not a guarantee, which is why PriceChart's more
  // direct synchronous read exposed the ordering bug first.
  useIsomorphicLayoutEffect(() => {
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
