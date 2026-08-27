import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { PriceChart } from "../PriceChart";
import { ThemeProvider } from "../ThemeProvider";
import {
  makeCandlePoint,
  makeCloseOnlyPoint,
  makeIndicatorPoint,
  makePriceSeries,
} from "@/test/fixtures";

vi.mock("@/components/VolumeChart", () => ({
  VolumeChart: () => <div data-testid="volume-chart-mock" />,
}));

vi.mock("@/components/RSIChart", () => ({
  RSIChart: () => <div data-testid="rsi-chart-mock" />,
}));

vi.mock("@/components/MACDChart", () => ({
  MACDChart: () => <div data-testid="macd-chart-mock" />,
}));

/**
 * PriceChart reads the theme via `useTheme()`, which throws outside a
 * `ThemeProvider` (see that component's docstring for why a shared
 * provider replaced a per-call-site hook). `rerender` is wrapped the
 * same way as the initial render: it replaces the whole tree passed to
 * `render`, so re-rendering with a bare `<PriceChart>` would unmount the
 * provider along with the old chart and throw.
 */
function renderChart(ui: ReactElement) {
  const utils = render(<ThemeProvider>{ui}</ThemeProvider>);
  return {
    ...utils,
    rerender: (next: ReactElement) => utils.rerender(<ThemeProvider>{next}</ThemeProvider>),
  };
}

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
    timeScale: () => ({
      fitContent: vi.fn(),
      subscribeVisibleLogicalRangeChange: vi.fn(),
      unsubscribeVisibleLogicalRangeChange: vi.fn(),
      setVisibleLogicalRange: vi.fn(),
    }),
    subscribeCrosshairMove: vi.fn(),
    unsubscribeCrosshairMove: vi.fn(),
    remove: vi.fn(),
  })),
  createSeriesMarkers: vi.fn(),
  CandlestickSeries: "CandlestickSeries",
  LineSeries: "LineSeries",
  AreaSeries: "AreaSeries",
  HistogramSeries: "HistogramSeries",
  ColorType: { Solid: "solid" },
  CrosshairMode: { Normal: 0 },
  PriceScaleMode: { Normal: 0, Logarithmic: 1, Percentage: 2, IndexedTo100: 3 },
}));

describe("PriceChart", () => {
  it("offers every range as a tab, with 1Y selected by default", () => {
    renderChart(<PriceChart symbol="ZQTEST" initialSeries={makePriceSeries()} />);
    for (const label of ["1W", "1M", "3M", "6M", "1Y", "3Y", "5Y", "Max"]) {
      expect(screen.getByRole("tab", { name: label })).toBeInTheDocument();
    }
    expect(screen.getByRole("tab", { name: "1Y" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("states the period summary in text, not only on the canvas", () => {
    renderChart(<PriceChart symbol="ZQTEST" initialSeries={makePriceSeries()} />);
    const group = screen.getByRole("group", { name: /price summary/i });
    // Latest close 102, period high 105, period low 98 across the fixture.
    expect(within(group).getByText("₹102.00")).toBeInTheDocument();
    expect(within(group).getByText("₹105.00")).toBeInTheDocument();
    expect(within(group).getByText("₹98.00")).toBeInTheDocument();
  });

  it("says where candles begin when the series is only partly covered", () => {
    renderChart(<PriceChart symbol="ZQTEST" initialSeries={makePriceSeries()} />);
    expect(
      screen.getByText(/open, high and low are available from 03 Jul 2026/i),
    ).toBeInTheDocument();
  });

  it("explains a wholly close-only series rather than drawing empty candles", () => {
    renderChart(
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
    renderChart(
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

  it("defaults to AreaSeries in Area mode", () => {
    addSeries.mockClear();
    renderChart(<PriceChart symbol="ZQTEST" initialSeries={makePriceSeries()} />);
    const kinds = addSeries.mock.calls.map((call) => call[0]);
    expect(kinds).toContain("AreaSeries");
  });

  it("never builds a candlestick series from close-only rows when in candlestick mode", () => {
    addSeries.mockClear();
    renderChart(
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
    fireEvent.click(screen.getByRole("button", { name: /candlestick mode/i }));
    const kinds = addSeries.mock.calls.map((call) => call[0]);
    expect(kinds).toContain("LineSeries");
    expect(kinds).not.toContain("CandlestickSeries");
  });

  it("builds both series when the data is mixed in candlestick mode", () => {
    addSeries.mockClear();
    renderChart(<PriceChart symbol="ZQTEST" initialSeries={makePriceSeries()} />);
    fireEvent.click(screen.getByRole("button", { name: /candlestick mode/i }));
    const kinds = addSeries.mock.calls.map((call) => call[0]);
    expect(kinds).toContain("LineSeries");
    expect(kinds).toContain("CandlestickSeries");
  });

  it("provides a readable text alternative rather than a table of every bar", () => {
    renderChart(<PriceChart symbol="ZQTEST" initialSeries={makePriceSeries()} />);
    expect(screen.getByText(/3 trading days/i)).toBeInTheDocument();
    expect(
      screen.getByText(/1 of 3 days have full open, high and low data/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("renders an empty state when no price history exists", () => {
    renderChart(<PriceChart symbol="ZQTEST" initialSeries={null} />);
    expect(screen.getByText(/no price history/i)).toBeInTheDocument();
  });

  /**
   * The two bugs that fell out of deriving `loading` instead of setting
   * it synchronously in the effect. Both were reachable before that
   * change and neither was covered, so they're pinned here rather than
   * left to the next refactor to rediscover.
   */
  describe("refetch keying", () => {
    it("refetches when the company changes, not only when the range does", async () => {
      // The old guard was `range === "1y" && series === initialSeries`,
      // with no symbol in it: navigating between two company pages with
      // the component still mounted showed the previous company's prices
      // indefinitely.
      // Parameters declared for the same reason as `addSeries` above:
      // vi.fn with no declared signature infers zero arity, so
      // mock.calls types as [] and reading call[0] fails to compile.
      const fetchMock = vi.fn((_input: RequestInfo | URL, _init?: RequestInit) =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve(makePriceSeries()),
        } as Response),
      );
      vi.stubGlobal("fetch", fetchMock);

      const { rerender } = renderChart(
        <PriceChart symbol="ZQONE" initialSeries={makePriceSeries()} />,
      );
      expect(fetchMock).not.toHaveBeenCalled(); // server data is enough

      rerender(<PriceChart symbol="ZQTWO" initialSeries={makePriceSeries()} />);
      // Testing Library's waitFor, not vitest's: this one wraps the
      // resulting state update in act(), which the fetch resolution
      // triggers.
      await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
      expect(String(fetchMock.mock.calls[0][0])).toContain("ZQTWO");

      vi.unstubAllGlobals();
    });

    it("does not refetch on an unrelated re-render", async () => {
      // `loading` is derived, so a re-render that changes nothing about
      // the symbol or range must not look like a new request.
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);

      const series = makePriceSeries();
      const { rerender } = renderChart(
        <PriceChart symbol="ZQTEST" initialSeries={series} />,
      );
      rerender(<PriceChart symbol="ZQTEST" initialSeries={series} />);

      expect(fetchMock).not.toHaveBeenCalled();
      vi.unstubAllGlobals();
    });
  });

  it("renders the volume sub-chart when price data has volume", () => {
    renderChart(<PriceChart symbol="ZQTEST" initialSeries={makePriceSeries()} />);
    expect(screen.getByTestId("volume-chart-mock")).toBeInTheDocument();
  });

  describe("indicator toggles", () => {
    const seriesWithIndicators = makePriceSeries({
      indicators: [
        makeIndicatorPoint({ date: "2026-07-01" }),
        makeIndicatorPoint({ date: "2026-07-02" }),
        makeIndicatorPoint({ date: "2026-07-03" }),
      ],
    });

    it("shows toggle buttons when indicators are available", () => {
      renderChart(
        <PriceChart symbol="ZQTEST" initialSeries={seriesWithIndicators} />,
      );
      expect(screen.getByRole("button", { name: "SMA" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "RSI" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "MACD" })).toBeInTheDocument();
    });

    it("hides toggle buttons when no indicators are available", () => {
      renderChart(<PriceChart symbol="ZQTEST" initialSeries={makePriceSeries()} />);
      expect(screen.queryByRole("button", { name: "SMA" })).not.toBeInTheDocument();
    });

    it("SMA toggle is on by default", () => {
      renderChart(
        <PriceChart symbol="ZQTEST" initialSeries={seriesWithIndicators} />,
      );
      expect(screen.getByRole("button", { name: "SMA" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    });

    it("RSI sub-chart appears when toggled on", () => {
      renderChart(
        <PriceChart symbol="ZQTEST" initialSeries={seriesWithIndicators} />,
      );
      expect(screen.queryByTestId("rsi-chart-mock")).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "RSI" }));
      expect(screen.getByTestId("rsi-chart-mock")).toBeInTheDocument();
    });

    it("MACD sub-chart appears when toggled on", () => {
      renderChart(
        <PriceChart symbol="ZQTEST" initialSeries={seriesWithIndicators} />,
      );
      expect(screen.queryByTestId("macd-chart-mock")).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "MACD" }));
      expect(screen.getByTestId("macd-chart-mock")).toBeInTheDocument();
    });

    it("renders CSV download and Full History buttons", () => {
      renderChart(
        <PriceChart symbol="ZQTEST" initialSeries={seriesWithIndicators} />,
      );
      expect(screen.getByRole("button", { name: /CSV/i })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /10Y History/i })).toBeInTheDocument();
    });
  });
});
