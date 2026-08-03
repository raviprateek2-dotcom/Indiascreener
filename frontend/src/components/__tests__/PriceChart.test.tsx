import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { PriceChart } from "../PriceChart";
import { makeCandlePoint, makeCloseOnlyPoint, makePriceSeries } from "@/test/fixtures";

/**
 * lightweight-charts draws to a canvas, which jsdom doesn't implement.
 * Mocked at the module boundary so these tests exercise what actually
 * matters -- which series get built from which rows, and what the
 * component *says* about the data -- rather than asserting on pixels.
 *
 * `addSeries` calls are recorded so the central rule can be tested
 * directly: candles are only ever created from rows with true OHLC.
 */
// Parameters are declared even though unused: `vi.fn(() => ...)` infers
// a zero-arity signature, so `mock.calls` types as `[]` and indexing
// call[0] is a compile error. The assertions below depend on reading
// which series definition each call received.
const addSeries = vi.fn((_definition: unknown, _options?: unknown) => ({
  setData: vi.fn(),
}));

vi.mock("lightweight-charts", () => ({
  createChart: vi.fn(() => ({
    addSeries,
    timeScale: () => ({ fitContent: vi.fn() }),
    remove: vi.fn(),
  })),
  createSeriesMarkers: vi.fn(),
  CandlestickSeries: "CandlestickSeries",
  LineSeries: "LineSeries",
  ColorType: { Solid: "solid" },
  CrosshairMode: { Normal: 0 },
}));

describe("PriceChart", () => {
  it("offers every range as a tab, with 1Y selected by default", () => {
    render(<PriceChart symbol="ZQTEST" initialSeries={makePriceSeries()} />);
    for (const label of ["1M", "6M", "1Y", "5Y", "Max"]) {
      expect(screen.getByRole("tab", { name: label })).toBeInTheDocument();
    }
    expect(screen.getByRole("tab", { name: "1Y" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("states the period summary in text, not only on the canvas", () => {
    render(<PriceChart symbol="ZQTEST" initialSeries={makePriceSeries()} />);
    const group = screen.getByRole("group", { name: /price summary/i });
    // Latest close 102, period high 105, period low 98 across the fixture.
    expect(within(group).getByText("₹102.00")).toBeInTheDocument();
    expect(within(group).getByText("₹105.00")).toBeInTheDocument();
    expect(within(group).getByText("₹98.00")).toBeInTheDocument();
  });

  it("says where candles begin when the series is only partly covered", () => {
    render(<PriceChart symbol="ZQTEST" initialSeries={makePriceSeries()} />);
    expect(
      screen.getByText(/open, high and low are available from 03 Jul 2026/i),
    ).toBeInTheDocument();
  });

  it("explains a wholly close-only series rather than drawing empty candles", () => {
    render(
      <PriceChart
        symbol="ZQTEST"
        initialSeries={makePriceSeries({
          prices: [makeCloseOnlyPoint()],
          points: 1,
          ohlc_points: 0,
          ohlc_from: null,
          ohlc_complete: false,
        })}
      />,
    );
    expect(screen.getByText(/shown as a closing-price line/i)).toBeInTheDocument();
  });

  it("stays quiet about the gap when the period is fully covered", () => {
    render(
      <PriceChart
        symbol="ZQTEST"
        initialSeries={makePriceSeries({
          prices: [makeCandlePoint()],
          points: 1,
          ohlc_points: 1,
          ohlc_from: "2026-07-03",
          ohlc_complete: true,
        })}
      />,
    );
    expect(screen.queryByText(/closing-price line/i)).not.toBeInTheDocument();
  });

  it("never builds a candlestick series from close-only rows", () => {
    addSeries.mockClear();
    render(
      <PriceChart
        symbol="ZQTEST"
        initialSeries={makePriceSeries({
          prices: [makeCloseOnlyPoint(), makeCloseOnlyPoint({ date: "2026-07-02" })],
          points: 2,
          ohlc_points: 0,
          ohlc_from: null,
          ohlc_complete: false,
        })}
      />,
    );
    const kinds = addSeries.mock.calls.map((call) => call[0]);
    expect(kinds).toContain("LineSeries");
    expect(kinds).not.toContain("CandlestickSeries");
  });

  it("builds both series when the data is mixed", () => {
    addSeries.mockClear();
    render(<PriceChart symbol="ZQTEST" initialSeries={makePriceSeries()} />);
    const kinds = addSeries.mock.calls.map((call) => call[0]);
    expect(kinds).toContain("LineSeries");
    expect(kinds).toContain("CandlestickSeries");
  });

  it("provides a readable text alternative rather than a table of every bar", () => {
    render(<PriceChart symbol="ZQTEST" initialSeries={makePriceSeries()} />);
    expect(screen.getByText(/3 trading days/i)).toBeInTheDocument();
    expect(
      screen.getByText(/1 of 3 days have full open, high and low data/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("renders an empty state when no price history exists", () => {
    render(<PriceChart symbol="ZQTEST" initialSeries={null} />);
    expect(screen.getByText(/no price history/i)).toBeInTheDocument();
  });
});
