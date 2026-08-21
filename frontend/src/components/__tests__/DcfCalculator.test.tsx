import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { DcfCalculator } from "../DcfCalculator";
import type { ValuationModelsResponse } from "@/lib/types";

const mockValuation: ValuationModelsResponse = {
  symbol: "INFY",
  dcf_model: {
    symbol: "INFY",
    wacc_pct: 11.5,
    terminal_growth_pct: 4.5,
    assumed_growth_5y_pct: 12.0,
    base_fcf_cr: 22000,
    sum_pv_fcf_cr: 85000,
    pv_terminal_value_cr: 240000,
    enterprise_value_cr: 325000,
    equity_value_cr: 335000,
    fair_value_per_share: 1850.5,
    cmp: 1450.0,
    margin_of_safety_pct: 27.6,
    valuation_verdict: "Undervalued",
    projections: [
      { year: "Year 1", growth_rate_pct: 12.0, projected_fcf_cr: 24640, discount_factor: 0.8969, present_value_cr: 22100 },
      { year: "Year 2", growth_rate_pct: 11.4, projected_fcf_cr: 27448, discount_factor: 0.8044, present_value_cr: 22079 },
    ],
    sensitivity_matrix: {
      terminal_growth_columns: [3.5, 4.0, 4.5, 5.0, 5.5],
      rows: [
        { wacc_pct: 10.5, values: [1800, 1950, 2120, 2340, 2600] },
        { wacc_pct: 11.5, values: [1600, 1720, 1850, 2010, 2200] },
      ],
    },
  },
  reverse_dcf: {
    symbol: "INFY",
    cmp: 1450.0,
    implied_fcf_cagr_5y: 8.5,
    historical_3y_cagr: 12.0,
    growth_premium_pct: -3.5,
    verdict: "Modest Expectations (High Margin of Safety)",
  },
  graham_and_lynch: {
    symbol: "INFY",
    cmp: 1450.0,
    eps_ttm: 65.0,
    bvps: 220.0,
    eps_growth_3y: 14.5,
    graham_number: 1792.0,
    graham_discount_pct: 23.6,
    peter_lynch_fair_value: 942.5,
    peter_lynch_discount_pct: -35.0,
  },
  disclaimer: "Informational only.",
};

describe("DcfCalculator Component", () => {
  it("renders DCF Fair Value, Graham Number, and Reverse DCF Implied Growth", () => {
    render(<DcfCalculator initialData={mockValuation} symbol="INFY" />);

    expect(screen.getByTestId("dcf-calculator")).toBeInTheDocument();
    expect(screen.getByText(/Graham Number/i)).toBeInTheDocument();
    expect(screen.getByText(/1792\.0/)).toBeInTheDocument();
    expect(screen.getByText(/8\.5% CAGR/i)).toBeInTheDocument();
    expect(screen.getByText(/Undervalued/i)).toBeInTheDocument();
  });

  it("updates valuation when slider changes", () => {
    render(<DcfCalculator initialData={mockValuation} symbol="INFY" />);

    const sliders = screen.getAllByRole("slider");
    expect(sliders.length).toBeGreaterThanOrEqual(3);

    // Adjust WACC slider
    fireEvent.change(sliders[0], { target: { value: "14.0" } });
    expect(screen.getByText(/14\.0%/)).toBeInTheDocument();
  });

  it("applies scenario presets and renders the sensitivity matrix heatmap", () => {
    render(<DcfCalculator initialData={mockValuation} symbol="INFY" />);

    expect(screen.getByText(/Valuation Scenario Presets/i)).toBeInTheDocument();
    expect(screen.getByText(/Conservative/i)).toBeInTheDocument();
    expect(screen.getByText(/Aggressive/i)).toBeInTheDocument();

    // Click Conservative preset
    fireEvent.click(screen.getByText(/Conservative/i));
    expect(screen.getAllByText(/13\.0%/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/8\.0%/).length).toBeGreaterThanOrEqual(1);

    // Sensitivity matrix header and cells
    expect(screen.getByText(/Intrinsic Fair Value Sensitivity Matrix/i)).toBeInTheDocument();
    expect(screen.getByText(/WACC \\ g\(Terminal\)/i)).toBeInTheDocument();
  });
});
