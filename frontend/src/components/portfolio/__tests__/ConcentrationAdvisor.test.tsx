import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ConcentrationAdvisor } from "../ConcentrationAdvisor";
import type { PortfolioConcentration } from "@/lib/types";

const mockConcentration: PortfolioConcentration = {
  top3_weight_pct: 48.5,
  top5_weight_pct: 72.0,
  alerts: [
    "Single stock TCS exceeds 25% portfolio weight.",
    "Sector Information Technology exceeds 35% concentration threshold.",
  ],
  cap_tier_weights: [
    { cap_tier: "Large Cap", weight_pct: 65.0 },
    { cap_tier: "Mid Cap", weight_pct: 25.0 },
    { cap_tier: "Small Cap", weight_pct: 10.0 },
  ],
  sector_weights: [
    { sector: "Information Technology", weight_pct: 38.0, value_cr: 0.47 },
    { sector: "Financial Services", weight_pct: 28.0, value_cr: 0.35 },
    { sector: "Automobile", weight_pct: 18.0, value_cr: 0.22 },
  ],
};

describe("ConcentrationAdvisor Component", () => {
  it("renders concentration alerts, cap tier distribution, and sector breakdown", () => {
    render(<ConcentrationAdvisor concentration={mockConcentration} totalMarketValue={1250000} />);

    expect(screen.getByTestId("concentration-advisor")).toBeInTheDocument();
    expect(screen.getByText(/Asset Allocation & Concentration Risk Advisor/i)).toBeInTheDocument();
    expect(screen.getByText(/Single stock TCS exceeds 25% portfolio weight/i)).toBeInTheDocument();
    expect(screen.getByText(/Large Cap:/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Information Technology/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/38%/)).toBeInTheDocument();
  });

  it("renders top holdings percentage metrics", () => {
    render(<ConcentrationAdvisor concentration={mockConcentration} totalMarketValue={1250000} />);

    expect(screen.getByText(/48\.5%/)).toBeInTheDocument();
    expect(screen.getByText(/72%/)).toBeInTheDocument();
  });
});
