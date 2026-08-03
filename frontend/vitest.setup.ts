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
