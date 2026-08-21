import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { InstitutionalFlowWidget } from "../InstitutionalFlowWidget";
import type { InstitutionalFlowResponse } from "@/lib/types";

const mockFlows: InstitutionalFlowResponse = {
  fii_net_drift_1y: 1.45,
  dii_net_drift_1y: 2.12,
  disclaimer: "Informational only.",
  timeline: [
    {
      date: "2025-06-30",
      avg_fii_pct: 18.2,
      avg_dii_pct: 14.5,
      avg_promoter_pct: 51.2,
      avg_promoter_pledge_pct: 1.8,
    },
    {
      date: "2025-09-30",
      avg_fii_pct: 18.9,
      avg_dii_pct: 15.1,
      avg_promoter_pct: 50.8,
      avg_promoter_pledge_pct: 1.6,
    },
    {
      date: "2025-12-31",
      avg_fii_pct: 19.4,
      avg_dii_pct: 15.8,
      avg_promoter_pct: 50.5,
      avg_promoter_pledge_pct: 1.5,
    },
  ],
};

describe("InstitutionalFlowWidget Component", () => {
  it("renders aggregate FII, DII, and Promoter metrics and drift tags", () => {
    render(<InstitutionalFlowWidget data={mockFlows} />);

    expect(screen.getByTestId("institutional-flow-widget")).toBeInTheDocument();
    expect(screen.getByText(/Institutional Ownership & Smart-Money Flows/i)).toBeInTheDocument();
    expect(screen.getByText(/FII 1Y Drift: \+1\.45%/i)).toBeInTheDocument();
    expect(screen.getByText(/DII 1Y Drift: \+2\.12%/i)).toBeInTheDocument();
    expect(screen.getByText(/19\.4%/)).toBeInTheDocument();
    expect(screen.getByText(/15\.8%/)).toBeInTheDocument();
  });

  it("renders the SVG ownership trajectory chart", () => {
    render(<InstitutionalFlowWidget data={mockFlows} />);

    expect(screen.getByText(/Aggregate Ownership Trajectory/i)).toBeInTheDocument();
    expect(screen.getByText(/FII Flow/i)).toBeInTheDocument();
    expect(screen.getByText(/DII Flow/i)).toBeInTheDocument();
  });

  it("returns null gracefully when empty timeline is provided", () => {
    const { container } = render(
      <InstitutionalFlowWidget data={{ ...mockFlows, timeline: [] }} />,
    );
    expect(container.firstChild).toBeNull();
  });
});
