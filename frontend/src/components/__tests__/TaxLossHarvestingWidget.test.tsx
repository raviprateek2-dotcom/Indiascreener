import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TaxLossHarvestingWidget } from "../TaxLossHarvestingWidget";
import type { Holding } from "@/lib/types";

describe("TaxLossHarvestingWidget Component", () => {
  const sampleHoldings: Holding[] = [
    {
      symbol: "TATAMOTORS",
      quantity: 50,
      avg_cost: 1100,
      cost_value: 55000,
      current_price: 950,
      market_value: 47500,
      unrealized_pnl: -7500,
      unrealized_pnl_pct: -13.6,
      price_available: true,
    },
    {
      symbol: "INFY",
      quantity: 100,
      avg_cost: 1800,
      cost_value: 180000,
      current_price: 1650,
      market_value: 165000,
      unrealized_pnl: -15000,
      unrealized_pnl_pct: -8.33,
      price_available: true,
    },
    {
      symbol: "TCS",
      quantity: 20,
      avg_cost: 3500,
      cost_value: 70000,
      current_price: 3950,
      market_value: 79000,
      unrealized_pnl: 9000,
      unrealized_pnl_pct: 12.8,
      price_available: true,
    },
  ];

  it("identifies loss-making holdings and calculates tax savings", () => {
    render(<TaxLossHarvestingWidget holdings={sampleHoldings} />);
    expect(screen.getByText("🌱 Tax-Loss Harvesting Assistant")).toBeInTheDocument();
    expect(screen.getByText("TATAMOTORS")).toBeInTheDocument();
    expect(screen.getByText("INFY")).toBeInTheDocument();
    expect(screen.queryByText("TCS")).not.toBeInTheDocument(); // profitable holding omitted from loss list
    expect(screen.getByText(/Estimated Tax Savings/i)).toBeInTheDocument();
  });

  it("allows toggling between STCG 20% and LTCG 12.5% tax slabs", () => {
    render(<TaxLossHarvestingWidget holdings={sampleHoldings} />);
    const ltcgBtn = screen.getByText("Offset LTCG (12.5%)");
    fireEvent.click(ltcgBtn);
    expect(screen.getByText(/at 12.5% LTCG slab rate/i)).toBeInTheDocument();
  });
});
