import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { QuarterlyInflectionCard } from "../financials/QuarterlyInflectionCard";
import type { QuarterlyPeriod } from "@/lib/types";

const mockQuarterly: QuarterlyPeriod[] = [
  {
    quarter: "Q1FY25",
    reported_date: "2024-06-30",
    revenue: 1000,
    operating_profit: 200,
    opm_pct: 20.0,
    net_profit: 150,
    eps: 15.0,
  },
  {
    quarter: "Q2FY25",
    reported_date: "2024-09-30",
    revenue: 1100,
    operating_profit: 231,
    opm_pct: 21.0,
    net_profit: 165,
    eps: 16.5,
  },
  {
    quarter: "Q3FY25",
    reported_date: "2024-12-31",
    revenue: 1200,
    operating_profit: 264,
    opm_pct: 22.0,
    net_profit: 180,
    eps: 18.0,
  },
  {
    quarter: "Q4FY25",
    reported_date: "2025-03-31",
    revenue: 1300,
    operating_profit: 299,
    opm_pct: 23.0,
    net_profit: 200,
    eps: 20.0,
  },
  {
    quarter: "Q1FY26",
    reported_date: "2025-06-30",
    revenue: 1430,
    operating_profit: 343.2,
    opm_pct: 24.0,
    net_profit: 228,
    eps: 22.8,
  },
];

describe("QuarterlyInflectionCard", () => {
  it("renders null if fewer than 2 quarters exist", () => {
    const { container } = render(
      <QuarterlyInflectionCard quarterly={[mockQuarterly[0]]} />
    );
    expect(container.firstChild).toBeNull();
  });

  it("calculates and displays sequential QoQ and YoY metrics accurately", () => {
    render(<QuarterlyInflectionCard quarterly={mockQuarterly} />);

    expect(screen.getByTestId("quarterly-inflection-card")).toBeInTheDocument();
    expect(screen.getByText(/Quarterly Trajectory & Sequential Inflection \(Q1FY26\)/i)).toBeInTheDocument();

    // QoQ revenue: (1430 - 1300)/1300 = +10.0%
    expect(screen.getByText(/\+10\.0% QoQ/i)).toBeInTheDocument();

    // YoY revenue: (1430 - 1000)/1000 = +43.0%
    expect(screen.getByText(/\(\+43\.0% YoY\)/i)).toBeInTheDocument();

    // QoQ net profit: (228 - 200)/200 = +14.0%
    expect(screen.getByText(/\+14\.0% QoQ/i)).toBeInTheDocument();

    // YoY net profit: (228 - 150)/150 = +52.0%
    expect(screen.getByText(/\(\+52\.0% YoY\)/i)).toBeInTheDocument();

    // OPM expansion: (24.0 - 23.0) * 100 = +100 bps
    expect(screen.getByText(/\+100 bps QoQ/i)).toBeInTheDocument();

    // Depth
    expect(screen.getByText(/5 Quarters/i)).toBeInTheDocument();
  });
});
