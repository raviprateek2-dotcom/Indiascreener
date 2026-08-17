import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MarketBreadthWidget } from "../MarketBreadthWidget";
import type { MarketBreadth } from "@/lib/types";

const mockBreadth: MarketBreadth = {
  total_stocks: 500,
  advances: 310,
  declines: 190,
  unchanged: 0,
  advance_decline_ratio: 1.63,
  pct_above_20_dma: 58.4,
  pct_above_50_dma: 62.1,
  pct_above_200_dma: 68.5,
  high_52wk_count: 42,
  low_52wk_count: 14,
  sentiment_label: "Strongly Bullish",
  snapshot_refreshed_at: "2026-08-17T10:00:00Z",
  disclaimer: "Informational only",
};

describe("MarketBreadthWidget", () => {
  it("renders advance/decline distribution and ratio", () => {
    render(<MarketBreadthWidget breadth={mockBreadth} />);

    expect(screen.getByText(/Advances: 310/)).toBeInTheDocument();
    expect(screen.getByText(/Declines: 190/)).toBeInTheDocument();
    expect(screen.getByText(/A\/D Ratio: 1.63/)).toBeInTheDocument();
  });

  it("renders moving average trend health metrics and sentiment badge", () => {
    render(<MarketBreadthWidget breadth={mockBreadth} />);

    expect(screen.getByText("Strongly Bullish")).toBeInTheDocument();
    expect(screen.getByText("58.4%")).toBeInTheDocument();
    expect(screen.getByText("62.1%")).toBeInTheDocument();
    expect(screen.getByText("68.5%")).toBeInTheDocument();
    expect(screen.getByText(/42H/)).toBeInTheDocument();
    expect(screen.getByText(/14L/)).toBeInTheDocument();
  });
});
