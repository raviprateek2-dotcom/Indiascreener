import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { RevenueWaterfall } from "../RevenueWaterfall";
import { makeAnnual } from "@/test/fixtures";

const mockAnnual = [
  makeAnnual({
    fiscal_year: "FY24",
    reported_date: "2024-03-31",
    revenue: 10000,
    cost_of_revenue: 4500,
    gross_profit: 5500,
    operating_profit: 2200,
    depreciation_amortization: 300,
    interest_expense: 200,
    income_tax_expense: 400,
    net_profit: 1300,
    opm_pct: 22.0,
    net_margin: 13.0,
    total_assets: 15000,
  }),
  makeAnnual({
    fiscal_year: "FY25",
    reported_date: "2025-03-31",
    revenue: 12000,
    cost_of_revenue: 5200,
    gross_profit: 6800,
    operating_profit: 2800,
    depreciation_amortization: 350,
    interest_expense: 220,
    income_tax_expense: 500,
    net_profit: 1730,
    opm_pct: 23.3,
    net_margin: 14.4,
    total_assets: 18000,
  }),
];

describe("RevenueWaterfall Component", () => {
  it("renders waterfall cascade bars with revenue, gross profit, and net profit", () => {
    render(<RevenueWaterfall annual={mockAnnual} />);

    expect(screen.getByTestId("revenue-waterfall")).toBeInTheDocument();
    expect(screen.getByText(/Revenue to Net Profit Flow/i)).toBeInTheDocument();
    expect(screen.getByText(/Gross Revenue/i)).toBeInTheDocument();
    expect(screen.getByText(/Cost of Goods/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Net Profit/i).length).toBeGreaterThanOrEqual(1);
  });

  it("switches fiscal year when year button clicked", () => {
    render(<RevenueWaterfall annual={mockAnnual} />);

    const fy24Btn = screen.getByRole("button", { name: /FY24/i });
    fireEvent.click(fy24Btn);

    expect(screen.getByText(/₹10,000/i)).toBeInTheDocument();
  });

  it("returns null gracefully when empty annual list is passed", () => {
    const { container } = render(<RevenueWaterfall annual={[]} />);
    expect(container.firstChild).toBeNull();
  });
});
