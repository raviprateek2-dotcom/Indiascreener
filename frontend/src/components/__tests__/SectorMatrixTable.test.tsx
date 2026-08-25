import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SectorMatrixTable } from "../SectorMatrixTable";
import type { SectorMatrixResponse } from "@/lib/types";

const mockSectorData: SectorMatrixResponse = {
  benchmark: {
    name: "NIFTY 500",
    level: 23500.0,
    ret_1d: 0.45,
    ret_1w: 1.2,
    ret_1m: 2.8,
    ret_3m: 6.5,
    ret_1y: 18.2,
  },
  sectors: [
    {
      sector_name: "Automobile",
      index_code: "NIFTY_AUTO",
      index_name: "Nifty Auto",
      level: 24500.0,
      ret_1d: 1.2,
      ret_1w: 2.5,
      ret_1m: 4.8,
      ret_3m: 11.2,
      ret_1y: 38.2,
      alpha_1y: 20.0,
      is_outperforming: true,
      constituent_count: 15,
      total_mcap_cr: 1250000,
      median_pe: 24.5,
      median_roe: 18.2,
      leaders: [{ symbol: "TATAMOTORS", change_pct: 2.8 }, { symbol: "M&M", change_pct: 1.9 }],
      laggers: [{ symbol: "BAJAJ-AUTO", change_pct: -0.4 }],
    },
    {
      sector_name: "Information Technology",
      index_code: "NIFTY_IT",
      index_name: "Nifty IT",
      level: 38200.0,
      ret_1d: -0.3,
      ret_1w: 0.5,
      ret_1m: 1.8,
      ret_3m: 4.2,
      ret_1y: 15.0,
      alpha_1y: -3.2,
      is_outperforming: false,
      constituent_count: 10,
      total_mcap_cr: 2800000,
      median_pe: 28.0,
      median_roe: 24.0,
      leaders: [{ symbol: "TCS", change_pct: 0.8 }],
      laggers: [{ symbol: "WIPRO", change_pct: -1.2 }],
    },
  ],
  disclaimer: "Informational only.",
};

describe("SectorMatrixTable Component", () => {
  it("renders sectors with returns and alpha tags", () => {
    render(<SectorMatrixTable data={mockSectorData} />);

    expect(screen.getByTestId("sector-matrix-table")).toBeInTheDocument();
    expect(screen.getByText("Automobile")).toBeInTheDocument();
    expect(screen.getByText("Information Technology")).toBeInTheDocument();
    expect(screen.getByText("+20.00%")).toBeInTheDocument();
    expect(screen.getByText("-3.20%")).toBeInTheDocument();
  });

  it("switches timeframe tabs correctly", () => {
    render(<SectorMatrixTable data={mockSectorData} />);

    const oneDayBtn = screen.getByText("1 Day");
    fireEvent.click(oneDayBtn);
    expect(screen.getByText(/1 Day Return:/i)).toBeInTheDocument();
  });
});
