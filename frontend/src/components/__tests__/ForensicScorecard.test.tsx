import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ForensicScorecard } from "../ForensicScorecard";
import type { CompanyForensicsResponse } from "@/lib/types";

const mockForensics: CompanyForensicsResponse = {
  symbol: "RELIANCE",
  name: "Reliance Industries Limited",
  sector: "Energy & Power",
  industry: "Refineries",
  is_financial: false,
  piotroski_f_score: {
    score: 8,
    max_score: 9,
    rating: "strong",
    category: "Strong (High Quality)",
    criteria: [
      { id: "pos_net_income", name: "Positive Net Income", category: "Profitability", passed: true, detail: "₹72,000 Cr" },
      { id: "pos_cfo", name: "Positive Operating Cash Flow", category: "Profitability", passed: true, detail: "₹88,000 Cr" },
      { id: "higher_roa", name: "ROA Expansion", category: "Profitability", passed: true, detail: "ROA 8.5%" },
      { id: "cfo_gt_np", name: "Cash Flow > Net Profit", category: "Profitability", passed: true, detail: "CFO > PAT" },
      { id: "lower_leverage", name: "Lower Long-Term Debt", category: "Leverage", passed: true, detail: "Debt down" },
      { id: "higher_current_ratio", name: "Liquidity Expansion", category: "Leverage", passed: true, detail: "CR 1.2x" },
      { id: "no_dilution", name: "Zero Share Dilution", category: "Leverage", passed: true, detail: "No dilution" },
      { id: "higher_margin", name: "Margin Expansion", category: "Efficiency", passed: true, detail: "OPM 16.5%" },
      { id: "higher_asset_turnover", name: "Asset Turnover Expansion", category: "Efficiency", passed: false, detail: "AT 0.7x" },
    ],
  },
  altman_z_score: {
    score: 4.85,
    zone: "Safe Zone",
    zone_color: "green",
    description: "Negligible risk of financial distress.",
    components: {
      working_capital_to_assets: 0.25,
      retained_earnings_to_assets: 0.42,
      ebit_to_assets: 0.15,
      book_equity_to_liabilities: 1.85,
    },
  },
  beneish_m_score: {
    score: -2.85,
    manipulation_risk: "Low Risk (Clean Accounting)",
    risk_level: "green",
    description: "Cash flows closely match reported earnings.",
    indices: {
      sales_growth_index: 1.12,
      gross_margin_index: 0.98,
      asset_quality_index: 0.95,
      leverage_index: 0.92,
      total_accruals_ratio: 0.02,
    },
  },
  camel_scorecard: null,
  qvgm_scores: {
    symbol: "RELIANCE",
    quality: 85,
    value: 65,
    growth: 72,
    momentum: 80,
    composite: 76,
    rank_in_sector: 1,
    total_in_sector: 15,
    sector: "Energy",
  },
  financial_health: {
    symbol: "RELIANCE",
    pros: ["High ROE of 22%", "Debt reduced by 25%"],
    cons: [],
  },
  disclaimer: "Informational only.",
};

describe("ForensicScorecard Component", () => {
  it("renders Piotroski F-score, Altman Z-score, and Beneish M-score", () => {
    render(<ForensicScorecard forensics={mockForensics} />);

    expect(screen.getByTestId("forensic-scorecard")).toBeInTheDocument();
    expect(screen.getByText("8 / 9")).toBeInTheDocument();
    expect(screen.getByText("4.85")).toBeInTheDocument();
    expect(screen.getByText("-2.85")).toBeInTheDocument();
    expect(screen.getByText("● Safe Zone")).toBeInTheDocument();
    expect(screen.getByText("● Low Risk (Clean Accounting)")).toBeInTheDocument();
  });

  it("toggles the 9-criteria audit checklist on button click", () => {
    render(<ForensicScorecard forensics={mockForensics} />);

    const toggleBtn = screen.getByText(/View 9-Criteria Piotroski Audit/i);
    expect(toggleBtn).toBeInTheDocument();

    // Click to expand
    fireEvent.click(toggleBtn);
    expect(screen.getByText("Positive Net Income")).toBeInTheDocument();
    expect(screen.getAllByText("+1 Pass").length).toBeGreaterThan(0);
    expect(screen.getByText("0 Fail")).toBeInTheDocument();

    // Click to collapse
    fireEvent.click(screen.getByText(/Hide 9-Criteria Piotroski Audit/i));
    expect(screen.queryByText("Positive Net Income")).not.toBeInTheDocument();
  });

  it("toggles Altman Z-Score component ratios on button click", () => {
    render(<ForensicScorecard forensics={mockForensics} />);

    const toggleBtn = screen.getByText(/View Altman Z-Score Factor Ratios/i);
    expect(toggleBtn).toBeInTheDocument();

    fireEvent.click(toggleBtn);
    expect(screen.getByText(/X₁: Working Capital \/ Assets/i)).toBeInTheDocument();
    expect(screen.getByText(/0.250/)).toBeInTheDocument();
    expect(screen.getByText(/X₄: Book Equity \/ Liabilities/i)).toBeInTheDocument();

    fireEvent.click(screen.getByText(/Hide Altman Z-Score Factor Ratios/i));
    expect(screen.queryByText(/X₁: Working Capital \/ Assets/i)).not.toBeInTheDocument();
  });

  it("toggles Beneish M-Score forensic indices on button click", () => {
    render(<ForensicScorecard forensics={mockForensics} />);

    const toggleBtn = screen.getByText(/View Beneish M-Score Forensic Indices/i);
    expect(toggleBtn).toBeInTheDocument();

    fireEvent.click(toggleBtn);
    expect(screen.getByText(/SGI \(Sales Growth Index\)/i)).toBeInTheDocument();
    expect(screen.getByText(/1.120/)).toBeInTheDocument();
    expect(screen.getByText(/TATA \(Total Accruals to Assets\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByText(/Hide Beneish M-Score Forensic Indices/i));
    expect(screen.queryByText(/SGI \(Sales Growth Index\)/i)).not.toBeInTheDocument();
  });
});
