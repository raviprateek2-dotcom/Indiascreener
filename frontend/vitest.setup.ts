import "@testing-library/jest-dom/vitest";

/**
 * jsdom doesn't implement ResizeObserver, and Recharts'
 * ResponsiveContainer constructs one on mount — so any component
 * rendering a chart throws `ResizeObserver is not defined` under test
 * even though it works fine in a real browser.
 *
 * This is a test-environment gap, not a production shim: the polyfill is
 * deliberately inert (observe/unobserve/disconnect do nothing) because
 * nothing here should be asserting on chart geometry. Charts are
 * verified through their text alternatives — the sr-only data table and
 * the value-bearing legend that every chart is required to carry (see
 * docs/DESIGN_SYSTEM.md) — which is both more meaningful and more stable
 * than measuring an SVG in a headless DOM.
 */
class ResizeObserverStub implements ResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

globalThis.ResizeObserver ??= ResizeObserverStub;

/**
 * jsdom doesn't implement `window.matchMedia` either, and
 * `ThemeProvider` (BUILD_PLAN Prompt 8's light mode) reads it through
 * `useSyncExternalStore` — both to get the current OS preference and to
 * subscribe to changes, see `theme.ts`'s system-preference store. Every
 * component under `ThemeProvider` needs this now, which by now is most
 * of them, so it's a global gap the same way `ResizeObserver` was, not
 * something to stub per test file.
 *
 * `matches: false` — i.e. "system prefers dark" — matches the app's own
 * fallback when a preference can't be read (see `theme.ts`), so a test
 * that doesn't care about theme gets the same default a real dark-mode
 * browser would produce, not an arbitrary one.
 *
 * Implements `addEventListener`/`removeEventListener`, the modern
 * `MediaQueryList` API `useTheme` actually calls — not the deprecated
 * `addListener`/`removeListener` pair, which would let a real bug (using
 * the old API) pass silently under test.
 */
class MediaQueryListStub implements Partial<MediaQueryList> {
  matches = false;
  media: string;
  onchange = null;

  constructor(media: string) {
    this.media = media;
  }

  addEventListener(): void {}
  removeEventListener(): void {}
  addListener(): void {}
  removeListener(): void {}
  dispatchEvent(): boolean {
    return false;
  }
}

globalThis.matchMedia ??= ((media: string) =>
  new MediaQueryListStub(media) as MediaQueryList) as typeof window.matchMedia;

// A previous version of this file had an afterEach here attempting to
// flush ThemeProvider's mount-time correction into a recognised act()
// scope, to silence "not wrapped in act(...)" warnings. It didn't work:
// the deferred microtask resolves as soon as the synchronous test body
// returns control to Vitest's own internal await between tests, which
// happens *before* this file's afterEach ever runs — so by the time the
// flush executed, there was nothing left to flush. The warnings kept
// printing regardless of whether the hook was there.
//
// ThemeProvider itself no longer has this problem: it reads its state
// via useSyncExternalStore rather than useState + a deferred effect, so
// there's no correction to land outside act() in the first place. See
// ThemeProvider.tsx and the store implementations in theme.ts.
