import "@testing-library/jest-dom/vitest";

/**
 * Automated accessibility testing — BUILD_PLAN_V2 Prompt 19.9: "35 of
 * 49 components carry aria attributes, but there is no automated a11y
 * testing anywhere in the frontend." `toHaveNoViolations()` becomes
 * available to every test file from here; see src/test/axe.test.tsx
 * for the actual scans (the highest-traffic and newest pages/
 * components), and docs/DESIGN_SYSTEM.md-adjacent components for
 * scans added alongside their own existing test files.
 */
import { expect } from "vitest";
import * as axeMatchers from "vitest-axe/matchers";

// Runtime matcher registration. The matching type declaration
// (`expect(...).toHaveNoViolations()`) lives in ./src/test/vitest-axe.d.ts
// rather than vitest-axe's own shipped types: vitest-axe@0.1.0 augments a
// global `Vi.Assertion` namespace, which was how Vitest 1.x exposed custom
// matchers, but this repo is on Vitest 3.2.7, which moved `Assertion<T>`
// into the `@vitest/expect` module -- the two declarations don't merge, so
// vitest-axe's own `.d.ts` is silently inert here and tsc can't see the
// matcher even though it registers and works fine at runtime.
expect.extend(axeMatchers);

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

/**
 * jsdom doesn't implement `Element.scrollIntoView` either, and `cmdk`
 * (the command palette, Prompt 19) calls it to keep the highlighted
 * item in view as the list is filtered or arrow-keyed through. Same
 * "test-environment gap, not a production shim" posture as the two
 * stubs above -- nothing here should be asserting on scroll position.
 */
Element.prototype.scrollIntoView ??= function scrollIntoViewStub(): void {};

/**
 * jsdom (still, as of the version pinned here) doesn't implement
 * `HTMLDialogElement.showModal`/`close` -- BottomSheet.tsx (Prompt 19's
 * mobile filter drawer) is built on native `<dialog>` specifically to
 * get real focus-trapping and Escape-to-close from the platform. This
 * polyfill only tracks the `open` state and fires the real `close`
 * event a real browser would, matching just enough of the spec for
 * BottomSheet's own effect (which calls `showModal`/`close` and relies
 * on the `close` event reaching its `onClose` handler) to behave the
 * same under test as in a real browser. It does not implement focus
 * trapping or `::backdrop` -- those aren't asserted on in tests, only
 * exercised for real in an actual browser.
 */
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModalStub(this: HTMLDialogElement): void {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function closeStub(this: HTMLDialogElement): void {
    const wasOpen = this.hasAttribute("open");
    this.removeAttribute("open");
    if (wasOpen) this.dispatchEvent(new Event("close"));
  };
}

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
