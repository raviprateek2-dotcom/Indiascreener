import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { PortfolioDoctorWidget } from "../PortfolioDoctorWidget";
import type { PortfolioDoctorResponse } from "@/lib/types";

const mockDoctorReport: PortfolioDoctorResponse = {
  has_holdings: true,
  health_score: 84,
  rating: "Optimal",
  summary: "Your portfolio demonstrates strong institutional diversification and robust forensic health.",
  pillar_scores: {
    diversification: 85,
    forensic_quality: 90,
    solvency_health: 80,
    valuation_balance: 78,
  },
  risk_flags: [
    {
      id: "clean_bill_of_health",
      severity: "PASS",
      title: "Clean Fundamental & Diversification Profile",
      description: "No high-risk distress detected across your portfolio.",
      affected_symbols: [],
    },
  ],
  prescriptions: [
    {
      id: "expand_breadth",
      priority: "MEDIUM",
      action_type: "DIVERSIFY",
      title: "Expand Core Portfolio to 8–15 High-Conviction Stocks",
      recommendation: "A core portfolio of 8–15 quality compounders optimizes non-systematic risk reduction.",
      target_metric: "Holdings >= 8",
    },
  ],
  metrics_summary: {
    weighted_pe: 24.5,
    weighted_roe: 19.4,
    max_stock_concentration_pct: 18.2,
    max_stock_symbol: "TCS",
    max_sector_concentration_pct: 28.5,
    max_sector_name: "Information Technology",
    high_risk_holdings_count: 0,
  },
  disclaimer: "Tax/capital gains informational disclaimer",
};

describe("PortfolioDoctorWidget", () => {
  it("renders health score, rating, pillar scores, and recommendations", () => {
    render(<PortfolioDoctorWidget initialData={mockDoctorReport} />);

    expect(screen.getByText("Portfolio Doctor 360° Health Diagnostic")).toBeInTheDocument();
    expect(screen.getByText("84")).toBeInTheDocument();
    expect(screen.getByText("Optimal")).toBeInTheDocument();
    expect(screen.getByText("Diversification")).toBeInTheDocument();
    expect(screen.getByText("Clean Fundamental & Diversification Profile")).toBeInTheDocument();
    expect(screen.getByText("Expand Core Portfolio to 8–15 High-Conviction Stocks")).toBeInTheDocument();
  });

  it("renders empty state when no holdings are present", () => {
    const emptyReport: PortfolioDoctorResponse = {
      ...mockDoctorReport,
      has_holdings: false,
      summary: "Add portfolio transactions to unlock automated 360° health diagnostics.",
    };

    render(<PortfolioDoctorWidget initialData={emptyReport} />);

    expect(screen.getByTestId("portfolio-doctor-empty")).toBeInTheDocument();
    expect(screen.getByText(/Add portfolio transactions to unlock/i)).toBeInTheDocument();
  });
});
