import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { FundSipSimulator } from "../FundSipSimulator";
import type { FundDetail } from "@/lib/types";

const mockFund: FundDetail = {
  id: 101,
  scheme_name: "HDFC Top 100 Fund - Direct Plan - Growth",
  scheme_type: "Equity: Large Cap",
  category_id: "MFCAT001",
  isin: "INF179K01BE2",
  asset_size: 32000,
  star_rating: { value: 4, max: 5, basis: "Past 3Y risk-adjusted return relative to category peers" },
  as_of_date: "2026-08-20T00:00:00Z",
  day_change_pct: 0.85,
  return_1m: 2.1,
  return_3m: 6.4,
  return_6m: 11.2,
  return_1y: 22.5,
  return_3y: 18.2,
  return_5y: 17.5,
  nav_points: 100,
  nav_history: [],
  category_comparison: [],
  disclaimer: "Past performance does not indicate future results.",
};

describe("FundSipSimulator Component", () => {
  it("renders SIP calculator with default inputs and wealth projections", () => {
    render(<FundSipSimulator fund={mockFund} />);

    expect(screen.getByTestId("fund-sip-simulator")).toBeInTheDocument();
    expect(screen.getByText(/SIP & Wealth Growth Simulator/i)).toBeInTheDocument();
    expect(screen.getByText(/Total Invested/i)).toBeInTheDocument();
    expect(screen.getByText(/Estimated Wealth Gain/i)).toBeInTheDocument();
    expect(screen.getByText(/Projected Corpus/i)).toBeInTheDocument();
  });

  it("allows toggling between SIP and Lumpsum modes", () => {
    render(<FundSipSimulator fund={mockFund} />);

    const lumpsumBtn = screen.getByRole("button", { name: /One-Time Lumpsum/i });
    fireEvent.click(lumpsumBtn);

    expect(screen.getByText(/One-Time Investment/i)).toBeInTheDocument();
  });

  it("updates projection when choosing different time horizons", () => {
    render(<FundSipSimulator fund={mockFund} />);

    const tenYearBtn = screen.getByRole("button", { name: /10 Years/i });
    fireEvent.click(tenYearBtn);

    // ₹10,000/mo for 10 yrs = ₹12,00,000
    expect(screen.getByText(/₹12,00,000/)).toBeInTheDocument();
  });
});
