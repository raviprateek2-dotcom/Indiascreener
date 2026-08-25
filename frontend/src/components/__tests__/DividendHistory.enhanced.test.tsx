import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { DividendHistory } from "../DividendHistory";
import type { DividendRecord } from "@/lib/types";

const mockDividendRecords: DividendRecord[] = [
  { ex_date: "2024-07-16", amount_per_share: 28.0, dividend_type: "Final" },
  { ex_date: "2024-01-19", amount_per_share: 10.0, dividend_type: "Interim" },
  { ex_date: "2023-07-20", amount_per_share: 24.0, dividend_type: "Final" },
  { ex_date: "2023-01-16", amount_per_share: 9.0, dividend_type: "Interim" },
  { ex_date: "2022-07-14", amount_per_share: 22.0, dividend_type: "Final" },
  { ex_date: "2021-07-15", amount_per_share: 15.0, dividend_type: "Special" },
];

describe("DividendHistory Enhanced Component", () => {
  it("renders dividend intelligence studio with yield on CMP", () => {
    render(<DividendHistory records={mockDividendRecords} cmp={3800.0} />);

    expect(screen.getByTestId("dividend-history-studio")).toBeInTheDocument();
    expect(screen.getByText(/Dividend Intelligence & Capital Return History/i)).toBeInTheDocument();

    // 2024 Total = 28 + 10 = ₹38.00
    // Yield on CMP = 38 / 3800 * 100 = 1.00%
    expect(screen.getByText("Latest Year DPS:")).toBeInTheDocument();
    expect(screen.getByText("₹38.00")).toBeInTheDocument();
    expect(screen.getByText("Yield on CMP:")).toBeInTheDocument();
    expect(screen.getByText("1.00%")).toBeInTheDocument();
  });

  it("aggregates annual DPS bars and computes 3Y CAGR", () => {
    render(<DividendHistory records={mockDividendRecords} cmp={3800.0} />);

    expect(screen.getByText("Annual Dividend Payout Progression (Per Share)")).toBeInTheDocument();
    // Total cumulative = 28 + 10 + 24 + 9 + 22 + 15 = ₹108.00
    expect(screen.getByText(/Total Cumulative DPS: ₹108.00/i)).toBeInTheDocument();

    // 3Y CAGR: 2024 (38) vs 2021 (15) -> (38/15)^(1/3) - 1 = +36.3%
    expect(screen.getByText("3Y Dividend CAGR:")).toBeInTheDocument();
    expect(screen.getByText("+36.3%")).toBeInTheDocument();
  });

  it("renders semantic tags for Final, Interim, and Special dividend types", () => {
    render(<DividendHistory records={mockDividendRecords} cmp={3800.0} />);

    const finalBadges = screen.getAllByText("Final");
    expect(finalBadges.length).toBeGreaterThanOrEqual(1);

    const interimBadges = screen.getAllByText("Interim");
    expect(interimBadges.length).toBeGreaterThanOrEqual(1);

    const specialBadges = screen.getAllByText("Special");
    expect(specialBadges.length).toBeGreaterThanOrEqual(1);
  });

  it("returns null when records array is empty", () => {
    const { container } = render(<DividendHistory records={[]} cmp={3800.0} />);
    expect(container.firstChild).toBeNull();
  });
});
