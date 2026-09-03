import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { InCellSparkline } from "../ui/InCellSparkline";
import { DynamicRowInspector } from "../financials/DynamicRowInspector";
import { ColumnVisibilityModal } from "../screener/ColumnVisibilityModal";
import { SegmentalRevenueMatrix } from "../SegmentalRevenueMatrix";
import { DividendSustainabilityAnalyzer } from "../DividendSustainabilityAnalyzer";
import { ConCallSentimentRadar } from "../ConCallSentimentRadar";

describe("Widescreen Space Utilization & Institutional Table Suite", () => {
  it("renders InCellSparkline with SVG polyline", () => {
    const { container } = render(<InCellSparkline values={[10, 15, 12, 20, 25]} />);
    const polyline = container.querySelector("polyline");
    expect(polyline).toBeInTheDocument();
  });

  it("renders DynamicRowInspector with CAGR scorecard and peer benchmark", () => {
    render(<DynamicRowInspector />);
    expect(screen.getByText(/Sales \/ Revenue/i)).toBeInTheDocument();
    expect(screen.getByText(/3-Yr CAGR/i)).toBeInTheDocument();
    expect(screen.getByText(/5-Yr CAGR/i)).toBeInTheDocument();
    expect(screen.getByText(/Peer Sector Average:/i)).toBeInTheDocument();
  });

  it("renders ColumnVisibilityModal and toggles metric selection", () => {
    const handleSave = vi.fn();
    const handleClose = vi.fn();
    render(
      <ColumnVisibilityModal
        isOpen={true}
        onClose={handleClose}
        onSave={handleSave}
      />
    );
    expect(screen.getByText(/Customize Table Columns/i)).toBeInTheDocument();
    expect(screen.getByText(/Market Capitalization/i)).toBeInTheDocument();

    const applyBtn = screen.getByRole("button", { name: /Apply Columns/i });
    fireEvent.click(applyBtn);
    expect(handleSave).toHaveBeenCalled();
  });

  it("renders SegmentalRevenueMatrix with business verticals and geography tabs", () => {
    render(<SegmentalRevenueMatrix />);
    expect(screen.getByText(/Business Segment & Geographic Revenue Matrix/i)).toBeInTheDocument();
    expect(screen.getByText(/Banking, Financial Services & Insurance/i)).toBeInTheDocument();

    const geoBtn = screen.getByRole("button", { name: /Geographies/i });
    fireEvent.click(geoBtn);
    expect(screen.getByText(/North America/i)).toBeInTheDocument();
  });

  it("renders DividendSustainabilityAnalyzer with FCF coverage ratio and unbroken years", () => {
    render(<DividendSustainabilityAnalyzer />);
    expect(screen.getByText(/Dividend Sustainability & Cash Flow Coverage/i)).toBeInTheDocument();
    expect(screen.getByText(/FCF Coverage Ratio/i)).toBeInTheDocument();
    expect(screen.getByText(/UNBROKEN/i)).toBeInTheDocument();
  });

  it("renders ConCallSentimentRadar with NLP theme extraction and guidance track record", () => {
    render(<ConCallSentimentRadar />);
    expect(screen.getByText(/Earnings Call NLP Topic Radar/i)).toBeInTheDocument();
    expect(screen.getByText(/Generative AI Deal Pipeline/i)).toBeInTheDocument();
    expect(screen.getByText(/Management Guidance Delivery Track Record/i)).toBeInTheDocument();
  });
});
