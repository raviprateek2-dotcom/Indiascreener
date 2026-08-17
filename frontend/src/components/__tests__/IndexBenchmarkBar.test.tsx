import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { IndexBenchmarkBar } from "../IndexBenchmarkBar";
import type { IndexBenchmark } from "@/lib/types";

const mockBenchmarks: IndexBenchmark[] = [
  {
    index_name: "NIFTY50",
    display_name: "Nifty 50",
    level: 24850.5,
    change: 125.3,
    pct_change: 0.51,
    high: 24900.0,
    low: 24750.0,
    sparkline: [24700, 24720, 24780, 24800, 24820, 24840, 24850.5],
    advances: 32,
    declines: 18,
    unchanged: 0,
    constituent_count: 50,
    rs_vs_nifty500: 0.12,
    is_outperforming: true,
  },
  {
    index_name: "NIFTYMIDCAP150",
    display_name: "Nifty Midcap 150",
    level: 19800.0,
    change: -85.2,
    pct_change: -0.43,
    high: 19950.0,
    low: 19780.0,
    sparkline: [19900, 19920, 19880, 19850, 19820, 19810, 19800],
    advances: 65,
    declines: 85,
    unchanged: 0,
    constituent_count: 150,
    rs_vs_nifty500: -0.82,
    is_outperforming: false,
  },
];

const mockSectorals: IndexBenchmark[] = [
  {
    index_name: "NIFTY_BANK",
    display_name: "Nifty Bank",
    level: 52400.0,
    change: 450.0,
    pct_change: 0.87,
    high: 52500.0,
    low: 52100.0,
    sparkline: [52000, 52100, 52200, 52300, 52350, 52380, 52400],
    advances: 9,
    declines: 3,
    unchanged: 0,
    constituent_count: 12,
    rs_vs_nifty500: 0.48,
    is_outperforming: true,
  },
];

describe("IndexBenchmarkBar", () => {
  it("renders benchmark cards with level, percentage, and advance/decline stats", () => {
    render(<IndexBenchmarkBar benchmarks={mockBenchmarks} sectorals={mockSectorals} />);

    expect(screen.getByText("Nifty 50")).toBeInTheDocument();
    expect(screen.getByText("Nifty Midcap 150")).toBeInTheDocument();
    expect(screen.getByText("+0.51%")).toBeInTheDocument();
    expect(screen.getByText("-0.43%")).toBeInTheDocument();
    expect(screen.getByText(/▲ 32/)).toBeInTheDocument();
    expect(screen.getByText(/▼ 18/)).toBeInTheDocument();
  });

  it("calls onSelectIndex when an index card is clicked", () => {
    const handleSelect = vi.fn();
    render(
      <IndexBenchmarkBar
        benchmarks={mockBenchmarks}
        sectorals={mockSectorals}
        onSelectIndex={handleSelect}
      />
    );

    const midcapCard = screen.getByText("Nifty Midcap 150").closest('[role="button"]');
    expect(midcapCard).toBeTruthy();
    if (midcapCard) fireEvent.click(midcapCard);

    expect(handleSelect).toHaveBeenCalledWith("NIFTYMIDCAP150");
  });

  it("renders sectoral outperformance ribbon with relative strength indicators", () => {
    render(<IndexBenchmarkBar benchmarks={mockBenchmarks} sectorals={mockSectorals} />);

    expect(screen.getByText(/Sector Strength/i)).toBeInTheDocument();
    expect(screen.getByText("Bank")).toBeInTheDocument();
    expect(screen.getByText("+0.5%")).toBeInTheDocument();
  });
});
