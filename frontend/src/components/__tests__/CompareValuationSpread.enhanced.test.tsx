import { describe, expect, it } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { CompareValuationSpread } from "../CompareValuationSpread";
import type { CompareRow } from "@/lib/types";

const mockCompanies: CompareRow[] = [
  {
    symbol: "TCS",
    name: "Tata Consultancy Services Ltd.",
    sector: "Information Technology",
    cmp: 3800.0,
    market_cap: 1400000.0,
    pe: 28.5,
    ptb: 14.2,
    roe: 48.0,
    roce: 58.0,
    debt_to_equity: 0.05,
  },
  {
    symbol: "INFY",
    name: "Infosys Ltd.",
    sector: "Information Technology",
    cmp: 1550.0,
    market_cap: 650000.0,
    pe: 24.0,
    ptb: 8.5,
    roe: 31.0,
    roce: 38.0,
    debt_to_equity: 0.08,
  },
  {
    symbol: "WIPRO",
    name: "Wipro Ltd.",
    sector: "Information Technology",
    cmp: 520.0,
    market_cap: 270000.0,
    pe: 20.0,
    ptb: 3.8,
    roe: 16.0,
    roce: 18.5,
    debt_to_equity: 0.22,
  },
];

describe("CompareValuationSpread Enhanced", () => {
  it("renders multiple tabs including D/E and M-Cap", () => {
    render(<CompareValuationSpread companies={mockCompanies} />);

    expect(screen.getByTestId("compare-valuation-spread")).toBeInTheDocument();
    expect(screen.getByText("Peer Valuation & Fundamental Spread Studio")).toBeInTheDocument();
    expect(screen.getByText("P/E")).toBeInTheDocument();
    expect(screen.getByText("P/B")).toBeInTheDocument();
    expect(screen.getByText("ROCE")).toBeInTheDocument();
    expect(screen.getByText("ROE")).toBeInTheDocument();
    expect(screen.getByText("D/E")).toBeInTheDocument();
    expect(screen.getByText("M-Cap")).toBeInTheDocument();
  });

  it("calculates peer median and displays relative spread", () => {
    render(<CompareValuationSpread companies={mockCompanies} />);

    // Median of [20.0, 24.0, 28.5] is 24.0 (INFY)
    // TCS (28.5 vs 24.0) -> +18.8% vs Peer Median
    // WIPRO (20.0 vs 24.0) -> -16.7% vs Peer Median
    expect(screen.getByText("+18.8%")).toBeInTheDocument();
    expect(screen.getByText("-16.7%")).toBeInTheDocument();
  });

  it("switches to M-Cap and formats scaled Indian currency", () => {
    render(<CompareValuationSpread companies={mockCompanies} />);

    const mcapBtn = screen.getByText("M-Cap");
    fireEvent.click(mcapBtn);

    expect(screen.getByText(/Total market value of all outstanding equity shares/i)).toBeInTheDocument();
    expect(screen.getByText("₹14.00 L")).toBeInTheDocument();
  });

  it("renders canonical slug links for company cards", () => {
    render(<CompareValuationSpread companies={mockCompanies} />);

    const tcsLink = screen.getByRole("link", { name: "TCS" });
    expect(tcsLink).toHaveAttribute("href", "/stocks/TCS-tata-consultancy-services-ltd");
  });
});
