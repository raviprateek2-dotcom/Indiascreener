/**
 * Theme resolution — BUILD_PLAN.md Prompt 8's light mode.
 *
 * Three preferences, two outcomes. `"system"` is a real, storable choice
 * distinct from "hasn't chosen yet": someone who picks Light, changes
 * their mind, and picks System back has expressed something, and the app
 * should follow their OS from then on rather than remembering Light
 * forever.
 *
 * The resolved theme is applied as a class on `<html>` rather than by
 * a `prefers-color-scheme` block in CSS, so the OS preference is read in
 * exactly one place — here — instead of once in JavaScript for the
 * toggle and again in a media query for the default. Two readers of the
 * same signal is how a toggle ends up disagreeing with the page it's on.
 */

export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "thescreener-theme";

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

export function resolveTheme(
  preference: ThemePreference,
  systemPrefersLight: boolean,
): ResolvedTheme {
  if (preference === "system") return systemPrefersLight ? "light" : "dark";
  return preference;
}

/** Applies the resolved theme. Idempotent, safe to call repeatedly. */
export function applyTheme(resolved: ResolvedTheme): void {
  const root = document.documentElement;
  root.classList.toggle("light", resolved === "light");
  root.classList.toggle("dark", resolved === "dark");
}

export function readStoredPreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemePreference(stored) ? stored : "light";
  } catch {
    // Storage can throw in private modes and with cookies blocked. A
    // theme preference is not worth breaking a page over.
    return "light";
  }
}

/**
 * Same-tab subscribers to the stored preference — the piece the browser's
 * own `storage` event doesn't cover, since that event fires in every
 * *other* tab when localStorage changes but never in the tab that made
 * the change. `useSyncExternalStore` needs something to call after every
 * write, or a click in this tab would never be seen as a "change".
 */
const preferenceListeners = new Set<() => void>();

function notifyPreferenceListeners(): void {
  for (const listener of preferenceListeners) listener();
}

export function storePreference(preference: ThemePreference): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    /* see readStoredPreference */
  }
  // Notified regardless of whether the write above succeeded. If storage
  // is blocked, readStoredPreference's own fallback means this tab won't
  // actually see the choice persist — a known, accepted limitation for
  // that edge case — but this call at least gives every mounted
  // subscriber the chance to re-check rather than silently doing nothing
  // on a successful write.
  notifyPreferenceListeners();
}

/**
 * The two `useSyncExternalStore` triples `ThemeProvider` reads from —
 * kept here, not in the component, so the "pure logic vs React glue"
 * split this module already has stays intact.
 *
 * `useSyncExternalStore` was not the first thing tried. The original
 * `ThemeProvider` used `useState` + a `useEffect` that read localStorage
 * and `matchMedia` once on mount, deferred into a microtask to satisfy
 * `react-hooks/set-state-in-effect`. That deferral worked — tests passed
 * — but the deferred update still landed outside any `act()` scope by
 * the time it resolved, so every test touching a themed component logged
 * "not wrapped in act(...)" regardless. `useSyncExternalStore` is
 * React's actual primitive for "read an external, mutable source of
 * truth" (matchMedia, localStorage — precisely these two), and it comes
 * with the hydration-safety behaviour `getServerSnapshot` provides built
 * in, rather than reimplemented by hand with a "system" placeholder and
 * a manual correction.
 *
 * `getServerSnapshot` must be a pure function that never reads shared
 * mutable state: Next.js can reuse the same module instance to serve
 * many requests in one Node.js process, so a module-level variable
 * holding "the current preference" would leak one visitor's theme into
 * another's server-rendered HTML. Returning a fixed literal side-steps
 * that entirely — there is nothing to leak.
 */
const LIGHT_QUERY = "(prefers-color-scheme: light)";

export function subscribeToStoredPreference(listener: () => void): () => void {
  preferenceListeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    preferenceListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export const getStoredPreferenceSnapshot = readStoredPreference;

export function getServerPreferenceSnapshot(): ThemePreference {
  return "light";
}

export function subscribeToSystemPreference(listener: () => void): () => void {
  const media = window.matchMedia(LIGHT_QUERY);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

export function getSystemPreferenceSnapshot(): boolean {
  return window.matchMedia(LIGHT_QUERY).matches;
}

/** Light is the app default, so a server render assumes it too. */
export function getServerSystemPreferenceSnapshot(): boolean {
  return true;
}

/**
 * Reads a design token as a colour string usable outside CSS.
 *
 * Canvas libraries take colours as JavaScript strings and cannot consume
 * a custom property, so anything drawing to canvas has to resolve the
 * token itself. Doing it through this function keeps such a component
 * reading the *same* value the rest of the page uses, rather than a
 * hardcoded copy that silently stops matching the first time a token
 * changes — which is how `PriceChart` came to hold six of them.
 *
 * Call inside an effect, never during render: it needs a real document,
 * and the value depends on the theme class being applied already.
 */
export function tokenColor(name: string): string {
  const channels = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  // Falls back to a visible colour rather than an empty string: a
  // missing token should look wrong, not render an invisible chart.
  return channels ? `rgb(${channels})` : "#FF00FF";
}

/**
 * Runs before first paint, inlined in the document head.
 *
 * Without it the page renders light, React hydrates, and a dark-mode
 * reader gets a full-screen flash of the wrong theme on every navigation
 * — the reason this is a blocking inline script rather than an effect.
 *
 * Deliberately duplicates the small amount of logic above rather than
 * importing it: this string has to execute standalone, before any bundle
 * has loaded. It is kept trivial so the duplication stays checkable at a
 * glance, and `themeInitScript` is asserted against `resolveTheme` in
 * the tests so the two cannot drift silently.
 */
export const themeInitScript = `
(function () {
  try {
    var stored = window.localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});
    var pref = stored === "light" || stored === "dark" || stored === "system" ? stored : "light";
    var light = pref === "dark" ? false : (pref === "system" ? window.matchMedia("(prefers-color-scheme: light)").matches : true);
    document.documentElement.classList.add(light ? "light" : "dark");
  } catch (e) {
    document.documentElement.classList.add("light");
  }
})();
`.trim();
