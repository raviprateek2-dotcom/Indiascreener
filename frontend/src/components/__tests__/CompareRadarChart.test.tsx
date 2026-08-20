import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CompareRadarChart } from "../CompareRadarChart";
import type { CompareRow } from "@/lib/types";

describe("CompareRadarChart Component", () => {
  const sampleCompanies: CompareRow[] = [
    {
      symbol: "TCS",
      name: "Tata Consultancy Services",
      pe: 28.5,
      roe: 48.0,
      roce: 58.0,
      market_cap: 1450000,
      debt_to_equity: 0.05,
      sector: "Information Technology",
      cmp: 3950,
      ptb: 14.2,
    },
    {
      symbol: "INFY",
      name: "Infosys Ltd",
      pe: 24.2,
      roe: 32.0,
      roce: 40.0,
      market_cap: 720000,
      debt_to_equity: 0.08,
      sector: "Information Technology",
      cmp: 1720,
      ptb: 7.8,
    },
  ];

  it("renders 5-pillar radar chart with normalized scores", () => {
    render(<CompareRadarChart companies={sampleCompanies} />);
    expect(screen.getByText(/5-Pillar Comparative Fundamental Radar/i)).toBeInTheDocument();
    expect(screen.getByText("Valuation Attractiveness")).toBeInTheDocument();
    expect(screen.getByText("Capital Efficiency")).toBeInTheDocument();
    expect(screen.getByText("Profitability & ROCE")).toBeInTheDocument();
    expect(screen.getByText("Balance Sheet Health")).toBeInTheDocument();
    expect(screen.getByText("Book Value Support")).toBeInTheDocument();
  });
});
