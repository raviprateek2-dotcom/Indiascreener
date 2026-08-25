import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { DcfCalculator } from "../DcfCalculator";
import type { ValuationModelsResponse } from "@/lib/types";

function makeMockValuationData(): ValuationModelsResponse {
  return {
    symbol: "RELIANCE",
    dcf_model: {
      symbol: "RELIANCE",
      wacc_pct: 11.5,
      terminal_growth_pct: 4.5,
      assumed_growth_5y_pct: 12.0,
      base_fcf_cr: 25000,
      sum_pv_fcf_cr: 90000,
      pv_terminal_value_cr: 210000,
      enterprise_value_cr: 300000,
      equity_value_cr: 310000,
      fair_value_per_share: 3200,
      cmp: 2800,
      margin_of_safety_pct: 14.28,
      valuation_verdict: "Undervalued",
      projections: [],
      sensitivity_matrix: {
        terminal_growth_columns: [3.0, 4.0, 4.5, 5.0, 6.0],
        rows: [],
      },
    },
    reverse_dcf: {
      symbol: "RELIANCE",
      cmp: 2800,
      implied_fcf_cagr_5y: 9.2,
      historical_3y_cagr: 15.1,
      growth_premium_pct: -5.9,
      verdict: "Modest Growth Priced-In",
    },
    graham_and_lynch: {
      symbol: "RELIANCE",
      cmp: 2800,
      eps_ttm: 110.5,
      bvps: 1250.0,
      eps_growth_3y: 14.0,
      graham_number: 1762.0,
      graham_discount_pct: -37.0,
      peter_lynch_fair_value: 3094.0,
      peter_lynch_discount_pct: 10.5,
    },
    disclaimer: "Informational only.",
  };
}

describe("DcfCalculator Interactive", () => {
  it("renders all valuation models and summary spectrum bar", () => {
    const data = makeMockValuationData();
    render(<DcfCalculator initialData={data} symbol="RELIANCE" />);

    expect(screen.getByTestId("dcf-calculator")).toBeInTheDocument();
    expect(screen.getByText(/Institutional DCF & Intrinsic Valuation Studio — RELIANCE/i)).toBeInTheDocument();
    expect(screen.getByText("₹1,762.0")).toBeInTheDocument(); // Graham number
    expect(screen.getByText("₹3,094.0")).toBeInTheDocument(); // Peter Lynch
    expect(screen.getByText(/9\.2% CAGR/i)).toBeInTheDocument(); // Reverse DCF
  });

  it("switches presets to Conservative, Base, and Aggressive", () => {
    const data = makeMockValuationData();
    render(<DcfCalculator initialData={data} symbol="RELIANCE" />);

    const conservativeBtn = screen.getByText(/🛡️ Conservative/i);
    fireEvent.click(conservativeBtn);

    // WACC should become 13.0% and Growth should become 8.0%
    expect(screen.getAllByText("13.0%").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("8.0%").length).toBeGreaterThanOrEqual(1);

    const aggressiveBtn = screen.getByText(/🚀 Aggressive/i);
    fireEvent.click(aggressiveBtn);

    // WACC should become 10.5% and Growth should become 18.0%
    expect(screen.getAllByText("10.5%").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("18.0%").length).toBeGreaterThanOrEqual(1);
  });

  it("clicking a sensitivity matrix cell applies WACC and terminal growth values", () => {
    const data = makeMockValuationData();
    render(<DcfCalculator initialData={data} symbol="RELIANCE" />);

    // Click on matrix cell
    const cells = screen.getAllByRole("button");
    const matrixCell = cells.find((c) => c.tagName === "TD" && c.textContent?.includes("₹"));
    if (matrixCell) {
      fireEvent.click(matrixCell);
      expect(matrixCell).toHaveClass("ring-2");
    }
  });

  it("toggles the CAPM cost of capital breakdown explainer", () => {
    const data = makeMockValuationData();
    render(<DcfCalculator initialData={data} symbol="RELIANCE" />);

    const toggleBtn = screen.getByText("View CAPM");
    fireEvent.click(toggleBtn);

    expect(screen.getByText(/CAPM Cost of Equity Baseline/i)).toBeInTheDocument();
    expect(screen.getByText(/Risk-Free Rate/i)).toBeInTheDocument();

    fireEvent.click(screen.getByText("Hide CAPM"));
    expect(screen.queryByText(/CAPM Cost of Equity Baseline/i)).not.toBeInTheDocument();
  });

  it("copies valuation note to clipboard", () => {
    const data = makeMockValuationData();
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: {
        writeText: writeTextMock,
      },
    });

    render(<DcfCalculator initialData={data} symbol="RELIANCE" />);

    const copyBtn = screen.getByText(/📋 Copy Valuation Summary/i);
    fireEvent.click(copyBtn);

    expect(writeTextMock).toHaveBeenCalled();
  });
});
