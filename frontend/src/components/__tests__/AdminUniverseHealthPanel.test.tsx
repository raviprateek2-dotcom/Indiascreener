import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { AdminUniverseHealthPanel } from "../AdminUniverseHealthPanel";
import type { UniverseHealthResponse } from "@/lib/types";

const mockUniverseHealth: UniverseHealthResponse = {
  target_date: "2026-08-27",
  total_companies: 998,
  verified_count: 998,
  verified_pct: 100.0,
  discrepancies_count: 0,
  discrepant_symbols: [],
  elapsed_seconds: 0.85,
  companies: [
    {
      symbol: "RELIANCE",
      name: "Reliance Industries Ltd",
      sector: "Energy",
      industry: "Refineries",
      price_date: "2026-08-27",
      price_history_days: 2505,
      technicals_date: "2026-08-27",
      technicals_days: 2505,
      annual_periods: 20,
      latest_fy: "FY26",
      quarterly_periods: 12,
      latest_quarter: "Q1FY27",
      shareholding_periods: 8,
      latest_shareholding: "2026-06-30",
      corporate_actions: 14,
      is_synced: true,
      issues: [],
    },
    {
      symbol: "TCS",
      name: "Tata Consultancy Services",
      sector: "Technology",
      industry: "IT Services",
      price_date: "2026-08-27",
      price_history_days: 2505,
      technicals_date: "2026-08-27",
      technicals_days: 2505,
      annual_periods: 20,
      latest_fy: "FY26",
      quarterly_periods: 12,
      latest_quarter: "Q1FY27",
      shareholding_periods: 8,
      latest_shareholding: "2026-06-30",
      corporate_actions: 18,
      is_synced: true,
      issues: [],
    },
  ],
};

describe("AdminUniverseHealthPanel Component", () => {
  it("renders KPI summary cards and table rows", () => {
    render(<AdminUniverseHealthPanel data={mockUniverseHealth} />);

    expect(screen.getByText("Universe Health & Single-Company Verification")).toBeInTheDocument();
    expect(screen.getAllByText(/998/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/100/i).length).toBeGreaterThan(0);
    expect(screen.getByText("Reliance Industries Ltd")).toBeInTheDocument();
    expect(screen.getByText("Tata Consultancy Services")).toBeInTheDocument();
  });

  it("filters companies when typing in search query", () => {
    render(<AdminUniverseHealthPanel data={mockUniverseHealth} />);

    const searchInput = screen.getByPlaceholderText(/search symbol, company name/i);
    fireEvent.change(searchInput, { target: { value: "TCS" } });

    expect(screen.getByText("Tata Consultancy Services")).toBeInTheDocument();
    expect(screen.queryByText("Reliance Industries Ltd")).not.toBeInTheDocument();
  });
});
