import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PortfolioDoctorWidget } from "../PortfolioDoctorWidget";
import type { PortfolioDoctorResponse } from "@/lib/types";

const mockDoctorData: PortfolioDoctorResponse = {
  has_holdings: true,
  health_score: 82,
  rating: "Institutional Grade",
  summary: "Strong structural balance with modest concentration in large-cap financials.",
  pillar_scores: {
    diversification: 85,
    forensic_quality: 90,
    solvency_health: 80,
    valuation_balance: 75,
  },
  risk_flags: [
    {
      id: "rf-1",
      title: "HHI Concentration in Financials",
      severity: "WARNING",
      description: "Over 35% of total portfolio value allocated to private banking.",
      affected_symbols: ["HDFCBANK", "ICICIBANK"],
    },
  ],
  prescriptions: [
    {
      id: "rx-1",
      title: "Trim Bank Overweight",
      action_type: "REBALANCE",
      priority: "HIGH",
      recommendation: "Consider trimming HDFC Bank to reduce financial concentration below 25%.",
      target_metric: "Sector Concentration < 25%",
    },
  ],
  metrics_summary: {
    weighted_pe: 22.4,
    weighted_roe: 18.5,
    max_stock_concentration_pct: 18.2,
    max_stock_symbol: "HDFCBANK",
    max_sector_concentration_pct: 35.0,
    max_sector_name: "Financial Services",
    high_risk_holdings_count: 0,
  },
  disclaimer: "Informational risk analysis only.",
};

describe("PortfolioDoctor Enhanced Component", () => {
  it("renders health diagnostic report with score and 4 pillars", () => {
    render(<PortfolioDoctorWidget initialData={mockDoctorData} />);

    expect(screen.getByTestId("portfolio-doctor-widget")).toBeInTheDocument();
    expect(screen.getByText("Portfolio Doctor 360° Health Diagnostic")).toBeInTheDocument();
    expect(screen.getByText("82")).toBeInTheDocument();
    expect(screen.getByText("Institutional Grade")).toBeInTheDocument();

    expect(screen.getByText("Diversification")).toBeInTheDocument();
    expect(screen.getByText("85/100")).toBeInTheDocument();
    expect(screen.getByText("Forensic Quality")).toBeInTheDocument();
    expect(screen.getByText("90/100")).toBeInTheDocument();
  });

  it("links affected risk symbols with canonical stock slugs", () => {
    render(<PortfolioDoctorWidget initialData={mockDoctorData} />);

    const hdfcLink = screen.getByRole("link", { name: "HDFCBANK" });
    expect(hdfcLink).toHaveAttribute("href", "/stocks/HDFCBANK-hdfcbank");
  });

  it("triggers diagnostic report CSV export", () => {
    render(<PortfolioDoctorWidget initialData={mockDoctorData} />);

    const exportBtn = screen.getByRole("button", { name: /Export Report/i });
    expect(exportBtn).toBeInTheDocument();

    const appendChildSpy = vi.spyOn(document.body, "appendChild");
    fireEvent.click(exportBtn);
    expect(appendChildSpy).toHaveBeenCalled();
  });
});
