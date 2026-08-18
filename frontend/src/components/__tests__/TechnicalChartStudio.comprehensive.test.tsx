import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { TechnicalChartStudio } from "../TechnicalChartStudio";
import { ThemeProvider } from "../ThemeProvider";
import type { PriceSeries } from "@/lib/types";

vi.mock("../PriceChart", () => ({
  PriceChart: () => <div data-testid="price-chart-mock" />,
}));

function makeSeries(prices: PriceSeries["prices"]): PriceSeries {
  return {
    symbol: "RELIANCE",
    range: "1y",
    prices,
    indicators: [],
    corporate_actions: [],
    points: prices.length,
    ohlc_points: prices.filter((p) => p.has_ohlc).length,
    ohlc_from: prices.length > 0 ? prices[0].date : null,
    ohlc_complete: true,
    disclaimer: "Test disclaimer",
  };
}

function renderStudio(series: PriceSeries) {
  return render(
    <ThemeProvider>
      <TechnicalChartStudio series={series} symbol="RELIANCE" cmp={2932} />
    </ThemeProvider>,
  );
}

describe("TechnicalChartStudio", () => {
  it("renders container and embedded PriceChart", () => {
    const series = makeSeries([
      { date: "2026-08-01", open: 2900, high: 2950, low: 2890, close: 2940, volume: 100000, has_ohlc: true },
      { date: "2026-08-02", open: 2940, high: 2960, low: 2920, close: 2930, volume: 120000, has_ohlc: true },
      { date: "2026-08-03", open: 2930, high: 2935, low: 2880, close: 2932, volume: 150000, has_ohlc: true },
    ]);
    renderStudio(series);

    expect(screen.getByTestId("technical-chart-studio")).toBeInTheDocument();
    expect(screen.getByTestId("price-chart-mock")).toBeInTheDocument();
    expect(screen.getByText(/Institutional Technical Studio/)).toBeInTheDocument();
  });

  it("detects Hammer pattern (bullish reversal)", () => {
    const series = makeSeries([
      { date: "2026-07-28", open: 102, high: 106, low: 100, close: 104, volume: 1000, has_ohlc: true },
      { date: "2026-07-29", open: 104, high: 106, low: 101, close: 103, volume: 1000, has_ohlc: true },
      { date: "2026-07-30", open: 103, high: 105, low: 100, close: 102, volume: 1000, has_ohlc: true },
      { date: "2026-08-01", open: 102, high: 104, low: 99, close: 101, volume: 1000, has_ohlc: true },
      { date: "2026-08-02", open: 101, high: 103, low: 97, close: 100, volume: 1000, has_ohlc: true },
      // Hammer: long lower shadow, small body, close > open
      { date: "2026-08-03", open: 99, high: 100, low: 90, close: 100, volume: 1000, has_ohlc: true },
    ]);
    renderStudio(series);
    expect(screen.getByText("Hammer")).toBeInTheDocument();
    expect(screen.getAllByText("BULLISH").length).toBeGreaterThanOrEqual(1);
  });

  it("detects Shooting Star pattern (bearish reversal)", () => {
    const series = makeSeries([
      { date: "2026-07-28", open: 98, high: 102, low: 97, close: 100, volume: 1000, has_ohlc: true },
      { date: "2026-07-29", open: 100, high: 103, low: 99, close: 101, volume: 1000, has_ohlc: true },
      { date: "2026-07-30", open: 101, high: 104, low: 100, close: 103, volume: 1000, has_ohlc: true },
      { date: "2026-08-01", open: 103, high: 106, low: 102, close: 104, volume: 1000, has_ohlc: true },
      { date: "2026-08-02", open: 104, high: 107, low: 103, close: 105, volume: 1000, has_ohlc: true },
      // Shooting Star: long upper shadow, small body, close < open
      { date: "2026-08-03", open: 106, high: 116, low: 105, close: 105, volume: 1000, has_ohlc: true },
    ]);
    renderStudio(series);
    expect(screen.getByText("Shooting Star")).toBeInTheDocument();
    expect(screen.getAllByText("BEARISH").length).toBeGreaterThanOrEqual(1);
  });

  it("detects Bullish Engulfing pattern", () => {
    const series = makeSeries([
      { date: "2026-07-28", open: 100, high: 105, low: 98, close: 103, volume: 1000, has_ohlc: true },
      { date: "2026-07-29", open: 103, high: 105, low: 100, close: 102, volume: 1000, has_ohlc: true },
      { date: "2026-07-30", open: 102, high: 104, low: 99, close: 101, volume: 1000, has_ohlc: true },
      { date: "2026-08-01", open: 101, high: 103, low: 98, close: 100, volume: 1000, has_ohlc: true },
      // Previous: bearish (close < open)
      { date: "2026-08-02", open: 105, high: 106, low: 98, close: 99, volume: 1000, has_ohlc: true },
      // Engulfing: bullish candle fully engulfs prior bearish candle
      { date: "2026-08-03", open: 99, high: 108, low: 98, close: 106, volume: 1000, has_ohlc: true },
    ]);
    renderStudio(series);
    expect(screen.getByText("Bullish Engulfing")).toBeInTheDocument();
  });

  it("detects Bearish Engulfing pattern", () => {
    const series = makeSeries([
      { date: "2026-07-28", open: 100, high: 105, low: 98, close: 103, volume: 1000, has_ohlc: true },
      { date: "2026-07-29", open: 103, high: 106, low: 101, close: 104, volume: 1000, has_ohlc: true },
      { date: "2026-07-30", open: 104, high: 107, low: 102, close: 105, volume: 1000, has_ohlc: true },
      { date: "2026-08-01", open: 105, high: 108, low: 103, close: 106, volume: 1000, has_ohlc: true },
      // Previous: bullish (close > open)
      { date: "2026-08-02", open: 99, high: 106, low: 98, close: 105, volume: 1000, has_ohlc: true },
      // Engulfing: bearish candle fully engulfs prior bullish candle
      { date: "2026-08-03", open: 106, high: 107, low: 97, close: 98, volume: 1000, has_ohlc: true },
    ]);
    renderStudio(series);
    expect(screen.getByText("Bearish Engulfing")).toBeInTheDocument();
  });

  it("detects Doji pattern (indecision)", () => {
    const series = makeSeries([
      { date: "2026-07-28", open: 100, high: 105, low: 98, close: 103, volume: 1000, has_ohlc: true },
      { date: "2026-07-29", open: 103, high: 106, low: 101, close: 104, volume: 1000, has_ohlc: true },
      { date: "2026-07-30", open: 104, high: 107, low: 102, close: 105, volume: 1000, has_ohlc: true },
      { date: "2026-08-01", open: 105, high: 108, low: 103, close: 106, volume: 1000, has_ohlc: true },
      { date: "2026-08-02", open: 106, high: 109, low: 104, close: 107, volume: 1000, has_ohlc: true },
      // Doji: body size <= 10% of high-low range
      { date: "2026-08-03", open: 100, high: 110, low: 90, close: 100.5, volume: 1000, has_ohlc: true },
    ]);
    renderStudio(series);
    expect(screen.getByText("Doji Indecision")).toBeInTheDocument();
    expect(screen.getAllByText("NEUTRAL").length).toBeGreaterThanOrEqual(1);
  });

  it("shows no patterns section when fewer than 5 price points", () => {
    const series = makeSeries([
      { date: "2026-08-01", open: 100, high: 105, low: 95, close: 103, volume: 1000, has_ohlc: true },
      { date: "2026-08-02", open: 103, high: 107, low: 101, close: 105, volume: 1000, has_ohlc: true },
    ]);
    renderStudio(series);
    expect(screen.queryByText("Automated Candlestick Pattern Recognition")).not.toBeInTheDocument();
  });

  it("limits displayed patterns to last 6", () => {
    // Build a long series that generates many patterns
    const prices: PriceSeries["prices"] = [];
    for (let i = 0; i < 20; i++) {
      // Alternating doji-like patterns
      prices.push({
        date: `2026-07-${String(i + 1).padStart(2, "0")}`,
        open: 100,
        high: 120,
        low: 80,
        close: 100.1,
        volume: 1000,
        has_ohlc: true,
      });
    }
    const series = makeSeries(prices);
    renderStudio(series);

    const badges = screen.getAllByText("NEUTRAL");
    expect(badges.length).toBeLessThanOrEqual(6);
  });

  it("renders without crashing when all OHLC values are null", () => {
    const series = makeSeries([
      { date: "2026-08-01", open: null, high: null, low: null, close: 100, volume: 1000, has_ohlc: false },
      { date: "2026-08-02", open: null, high: null, low: null, close: 102, volume: 1200, has_ohlc: false },
      { date: "2026-08-03", open: null, high: null, low: null, close: 101, volume: 1100, has_ohlc: false },
      { date: "2026-08-04", open: null, high: null, low: null, close: 103, volume: 1300, has_ohlc: false },
      { date: "2026-08-05", open: null, high: null, low: null, close: 104, volume: 1400, has_ohlc: false },
    ]);

    expect(() => renderStudio(series)).not.toThrow();
    expect(screen.queryByText("Automated Candlestick Pattern Recognition")).not.toBeInTheDocument();
  });

  it("renders without crashing with empty prices array", () => {
    const series = makeSeries([]);
    expect(() => renderStudio(series)).not.toThrow();
    expect(screen.getByTestId("technical-chart-studio")).toBeInTheDocument();
  });
});
