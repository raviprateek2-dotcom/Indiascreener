import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { CompareValuationSpread } from "../CompareValuationSpread";
import type { CompareRow } from "@/lib/types";

const mockCompanies: CompareRow[] = [
  {
    symbol: "TCS",
    name: "Tata Consultancy Services Ltd",
    sector: "Information Technology",
    cmp: 4200.0,
    market_cap: 1520000.0,
    pe: 31.5,
    ptb: 14.2,
    roe: 46.5,
    roce: 58.2,
    debt_to_equity: 0.05,
  },
  {
    symbol: "INFY",
    name: "Infosys Ltd",
    sector: "Information Technology",
    cmp: 1850.0,
    market_cap: 770000.0,
    pe: 25.8,
    ptb: 8.4,
    roe: 32.4,
    roce: 41.6,
    debt_to_equity: 0.08,
  },
];

describe("CompareValuationSpread Component", () => {
  it("renders side-by-side multiple cards and spread interpretation banner", () => {
    render(<CompareValuationSpread companies={mockCompanies} />);

    expect(screen.getByTestId("compare-valuation-spread")).toBeInTheDocument();
    expect(screen.getByText(/Valuation Multiple & Fundamental Spread Analysis/i)).toBeInTheDocument();
    expect(screen.getByText("TCS")).toBeInTheDocument();
    expect(screen.getByText("INFY")).toBeInTheDocument();
    expect(screen.getByText(/31\.5x/)).toBeInTheDocument();
    expect(screen.getByText(/25\.8x/)).toBeInTheDocument();
    expect(screen.getByText(/TCS vs INFY Multiple Spread:/i)).toBeInTheDocument();
  });

  it("switches multiple tab when clicked", () => {
    render(<CompareValuationSpread companies={mockCompanies} />);

    const pbBtn = screen.getByRole("button", { name: /P\/B Ratio/i });
    fireEvent.click(pbBtn);

    expect(screen.getByText(/14\.2x/)).toBeInTheDocument();
    expect(screen.getByText(/8\.4x/)).toBeInTheDocument();
  });

  it("returns null when fewer than 2 companies provided", () => {
    const { container } = render(<CompareValuationSpread companies={[mockCompanies[0]]} />);
    expect(container.firstChild).toBeNull();
  });
});
