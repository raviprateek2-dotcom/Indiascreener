import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";

import { VolumeChart } from "../VolumeChart";
import { ThemeProvider } from "../ThemeProvider";
import { makeCloseOnlyPoint } from "@/test/fixtures";

/**
 * Regression test for PROJECT_AUDIT.md #13: the chart-rebuild effect used
 * to depend on `hasData` (a derived boolean) instead of the actual
 * `prices` prop. Switching symbol/date-range often produces a new series
 * with the same non-empty/empty status, so the effect never re-ran and
 * the chart silently kept showing the previous symbol's bars. Asserting
 * `createChart` is called again -- not just that the component renders --
 * is what actually pins this down; a shallow render-only test would pass
 * even with the bug present.
 */
const createChart = vi.fn(() => ({
  addSeries: vi.fn(() => ({ setData: vi.fn() })),
  timeScale: () => ({
    fitContent: vi.fn(),
    subscribeVisibleLogicalRangeChange: vi.fn(),
    setVisibleLogicalRange: vi.fn(),
  }),
  remove: vi.fn(),
}));

vi.mock("lightweight-charts", () => ({
  createChart: (...args: unknown[]) => createChart(...(args as [])),
  HistogramSeries: "HistogramSeries",
  ColorType: { Solid: "solid" },
  CrosshairMode: { Normal: 0 },
}));

function renderVolume(ui: React.ReactElement) {
  const utils = render(<ThemeProvider>{ui}</ThemeProvider>);
  return {
    ...utils,
    rerender: (next: React.ReactElement) => utils.rerender(<ThemeProvider>{next}</ThemeProvider>),
  };
}

describe("VolumeChart", () => {
  beforeEach(() => {
    createChart.mockClear();
  });

  it("rebuilds the chart when the price series changes, even at the same length", () => {
    const seriesA = [makeCloseOnlyPoint({ date: "2026-07-01", close: 100, volume: 1000 })];
    const seriesB = [makeCloseOnlyPoint({ date: "2026-08-01", close: 200, volume: 5000 })];

    const { rerender } = renderVolume(<VolumeChart prices={seriesA} />);
    expect(createChart).toHaveBeenCalledTimes(1);

    rerender(<VolumeChart prices={seriesB} />);
    expect(createChart).toHaveBeenCalledTimes(2);
  });

  it("does not rebuild on an unrelated re-render with the same prices reference", () => {
    const series = [makeCloseOnlyPoint({ date: "2026-07-01", close: 100, volume: 1000 })];

    const { rerender } = renderVolume(<VolumeChart prices={series} />);
    expect(createChart).toHaveBeenCalledTimes(1);

    rerender(<VolumeChart prices={series} />);
    expect(createChart).toHaveBeenCalledTimes(1);
  });
});
