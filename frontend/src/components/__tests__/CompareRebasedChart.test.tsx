import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { CompareRebasedChart } from "../CompareRebasedChart";
import type { RebasedCompareResponse } from "@/lib/types";

const mockRebased: RebasedCompareResponse = {
  symbols: ["RELIANCE", "TCS"],
  range: "1y",
  timeline: [
    { date: "2025-08-15", RELIANCE: 100.0, TCS: 100.0, NIFTY500: 100.0 },
    { date: "2026-02-15", RELIANCE: 112.5, TCS: 108.2, NIFTY500: 106.0 },
    { date: "2026-08-15", RELIANCE: 125.4, TCS: 114.8, NIFTY500: 118.2 },
  ],
  returns: {
    RELIANCE: 25.4,
    TCS: 14.8,
    NIFTY500: 18.2,
  },
  disclaimer: "Informational only.",
};

describe("CompareRebasedChart Component", () => {
  it("renders normalized performance chart and returns legend", () => {
    render(<CompareRebasedChart data={mockRebased} />);

    expect(screen.getByTestId("compare-rebased-chart")).toBeInTheDocument();
    expect(screen.getByText("RELIANCE")).toBeInTheDocument();
    expect(screen.getByText("TCS")).toBeInTheDocument();
    expect(screen.getByText("+25.4%")).toBeInTheDocument();
    expect(screen.getByText("+14.8%")).toBeInTheDocument();
  });
});
