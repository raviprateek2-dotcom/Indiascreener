import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { TechnicalChartStudio } from "../TechnicalChartStudio";
import { ThemeProvider } from "../ThemeProvider";

// Mock PriceChart child
vi.mock("../PriceChart", () => ({
  PriceChart: () => <div data-testid="price-chart-mock" />,
}));

const MOCK_SERIES = {
  symbol: "RELIANCE",
  range: "1y",
  prices: [
    { date: "2026-08-01", open: 2900, high: 2950, low: 2890, close: 2940, volume: 100000, has_ohlc: true },
    { date: "2026-08-02", open: 2940, high: 2960, low: 2920, close: 2930, volume: 120000, has_ohlc: true },
    { date: "2026-08-03", open: 2930, high: 2935, low: 2880, close: 2932, volume: 150000, has_ohlc: true },
  ],
  indicators: [],
  corporate_actions: [],
  points: 3,
  ohlc_points: 3,
  ohlc_from: "2026-08-01",
  ohlc_complete: true,
  disclaimer: "Disclaimer",
};

describe("TechnicalChartStudio Component", () => {
  it("renders the technical studio container and pattern detector", () => {
    render(
      <ThemeProvider>
        <TechnicalChartStudio series={MOCK_SERIES} symbol="RELIANCE" cmp={2932} />
      </ThemeProvider>
    );

    expect(screen.getByTestId("technical-chart-studio")).toBeInTheDocument();
    expect(screen.getByText(/Institutional Technical Studio/)).toBeInTheDocument();
    expect(screen.getByTestId("price-chart-mock")).toBeInTheDocument();
  });
});
