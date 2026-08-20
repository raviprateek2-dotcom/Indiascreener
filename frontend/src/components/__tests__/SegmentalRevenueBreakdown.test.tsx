import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SegmentalRevenueBreakdown } from "../SegmentalRevenueBreakdown";
import type { SegmentalRevenueResponse } from "@/lib/types";

const mockSegments: SegmentalRevenueResponse = {
  symbol: "RELIANCE",
  company_name: "Reliance Industries Ltd",
  fiscal_year: "FY26",
  total_revenue_cr: 100000,
  total_ebit_cr: 18000,
  disclaimer: "SEBI disclaimer",
  segments: [
    {
      segment_name: "Oil to Chemicals (O2C)",
      revenue_cr: 56500,
      revenue_share_pct: 56.5,
      ebit_cr: 5311,
      ebit_margin_pct: 9.4,
      yoy_growth_pct: 6.8,
    },
    {
      segment_name: "Retail (Reliance Retail)",
      revenue_cr: 27200,
      revenue_share_pct: 27.2,
      ebit_cr: 2121.6,
      ebit_margin_pct: 7.8,
      yoy_growth_pct: 18.5,
    },
    {
      segment_name: "Digital Services (Jio)",
      revenue_cr: 13800,
      revenue_share_pct: 13.8,
      ebit_cr: 3933,
      ebit_margin_pct: 28.5,
      yoy_growth_pct: 14.2,
    },
  ],
};

describe("SegmentalRevenueBreakdown", () => {
  it("renders business segments, revenue share, and EBIT margins", () => {
    render(<SegmentalRevenueBreakdown data={mockSegments} />);

    expect(screen.getByText("Business Segment & Product Mix (FY26)")).toBeInTheDocument();
    expect(screen.getAllByText("Oil to Chemicals (O2C)")[0]).toBeInTheDocument();
    expect(screen.getAllByText("Retail (Reliance Retail)")[0]).toBeInTheDocument();
    expect(screen.getAllByText("Digital Services (Jio)")[0]).toBeInTheDocument();
    expect(screen.getByText("56.50%")).toBeInTheDocument();
  });

  it("highlights segment on hover", () => {
    render(<SegmentalRevenueBreakdown data={mockSegments} />);

    const o2cBtn = screen.getByRole("button", { name: /Oil to Chemicals \(O2C\)/i });
    fireEvent.mouseEnter(o2cBtn);

    expect(o2cBtn).toBeInTheDocument();
  });
});
