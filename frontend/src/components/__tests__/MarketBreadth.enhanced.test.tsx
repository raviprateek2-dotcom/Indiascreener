import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MarketBreadthWidget } from "../MarketBreadthWidget";
import type { MarketBreadth } from "@/lib/types";

const mockBullishBreadth: MarketBreadth = {
  total_stocks: 500,
  advances: 340,
  declines: 160,
  unchanged: 0,
  advance_decline_ratio: 2.125,
  pct_above_20_dma: 68.4,
  pct_above_50_dma: 62.0,
  pct_above_200_dma: 58.5,
  high_52wk_count: 35,
  low_52wk_count: 5,
  sentiment_label: "Strongly Bullish",
  snapshot_refreshed_at: "2026-08-25T10:00:00Z",
  disclaimer: "Informational only.",
};

const mockBearishBreadth: MarketBreadth = {
  total_stocks: 500,
  advances: 120,
  declines: 380,
  unchanged: 0,
  advance_decline_ratio: 0.316,
  pct_above_20_dma: 24.0,
  pct_above_50_dma: 30.5,
  pct_above_200_dma: 42.0,
  high_52wk_count: 4,
  low_52wk_count: 46,
  sentiment_label: "Strongly Bearish",
  snapshot_refreshed_at: "2026-08-25T10:00:00Z",
  disclaimer: "Informational only.",
};

describe("MarketBreadth Enhanced Component", () => {
  it("renders live market breadth speedometer and A/D ratio", () => {
    render(<MarketBreadthWidget breadth={mockBullishBreadth} />);

    expect(screen.getByTestId("market-breadth-widget")).toBeInTheDocument();
    expect(screen.getByText(/Live Market Breadth & Sentiment Speedometer/i)).toBeInTheDocument();

    // 340 / 500 = 68.0% Advances
    expect(screen.getByText(/Advances: 340 \(68\.0%\)/i)).toBeInTheDocument();
    // 160 / 500 = 32.0% Declines
    expect(screen.getByText(/Declines: 160 \(32\.0%\)/i)).toBeInTheDocument();
    expect(screen.getByText("A/D Ratio: 2.13")).toBeInTheDocument();
    expect(screen.getByText("Strongly Bullish")).toBeInTheDocument();
  });

  it("calculates moving average health and 52W extreme dominance", () => {
    render(<MarketBreadthWidget breadth={mockBullishBreadth} />);

    expect(screen.getByText("Above 20 EMA")).toBeInTheDocument();
    expect(screen.getByText("68.4%")).toBeInTheDocument();
    expect(screen.getByText("Above 50 SMA")).toBeInTheDocument();
    expect(screen.getByText("62%")).toBeInTheDocument();
    expect(screen.getByText("Above 200 SMA")).toBeInTheDocument();
    expect(screen.getByText("58.5%")).toBeInTheDocument();

    // 35 Highs / (35 + 5) = 87.5% Highs Dominance
    expect(screen.getByText(/35H/i)).toBeInTheDocument();
    expect(screen.getByText(/5L/i)).toBeInTheDocument();
    expect(screen.getByText("87.5% Highs Dominance")).toBeInTheDocument();
  });

  it("renders bearish sentiment regime correctly", () => {
    render(<MarketBreadthWidget breadth={mockBearishBreadth} />);

    expect(screen.getByText("Strongly Bearish")).toBeInTheDocument();
    expect(screen.getByText(/Advances: 120 \(24\.0%\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Declines: 380 \(76\.0%\)/i)).toBeInTheDocument();
    expect(screen.getByText("A/D Ratio: 0.32")).toBeInTheDocument();
  });
});
