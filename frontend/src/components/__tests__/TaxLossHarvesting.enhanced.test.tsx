import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { TaxLossHarvestingWidget } from "../TaxLossHarvestingWidget";
import type { Holding } from "@/lib/types";

const mockHoldings: Holding[] = [
  {
    symbol: "INFY",
    quantity: 100,
    avg_cost: 1800,
    cost_value: 180000,
    current_price: 1500,
    market_value: 150000,
    unrealized_pnl: -30000,
    unrealized_pnl_pct: -16.67,
    price_available: true,
  },
  {
    symbol: "WIPRO",
    quantity: 200,
    avg_cost: 550,
    cost_value: 110000,
    current_price: 450,
    market_value: 90000,
    unrealized_pnl: -20000,
    unrealized_pnl_pct: -18.18,
    price_available: true,
  },
  {
    symbol: "TCS",
    quantity: 50,
    avg_cost: 3500,
    cost_value: 175000,
    current_price: 4200,
    market_value: 210000,
    unrealized_pnl: 35000,
    unrealized_pnl_pct: 20.0,
    price_available: true,
  },
];

describe("TaxLossHarvesting Enhanced Component", () => {
  it("renders loss-making holdings and calculates STCG tax savings", () => {
    render(<TaxLossHarvestingWidget holdings={mockHoldings} />);

    expect(screen.getByText(/Tax-Loss Harvesting Assistant/i)).toBeInTheDocument();
    // 30,000 + 20,000 = 50,000 total harvestable loss
    expect(screen.getByText("-₹50,000")).toBeInTheDocument();
    // 50,000 * 20% STCG = 10,000 tax savings
    expect(screen.getByText("+₹10,000")).toBeInTheDocument();
    expect(screen.getByText(/at 20% STCG slab rate/i)).toBeInTheDocument();
  });

  it("switches to LTCG mode and updates tax savings to 12.5%", () => {
    render(<TaxLossHarvestingWidget holdings={mockHoldings} />);

    const ltcgBtn = screen.getByRole("button", { name: /Offset LTCG \(12\.5%\)/i });
    fireEvent.click(ltcgBtn);

    // 50,000 * 12.5% LTCG = 6,250 tax savings
    expect(screen.getByText("+₹6,250")).toBeInTheDocument();
    expect(screen.getByText(/at 12\.5% LTCG slab rate/i)).toBeInTheDocument();
  });

  it("links loss-making symbols with canonical stock slugs", () => {
    render(<TaxLossHarvestingWidget holdings={mockHoldings} />);

    const infyLink = screen.getByRole("link", { name: "INFY" });
    expect(infyLink).toHaveAttribute("href", "/stocks/INFY-infy");
  });

  it("toggles single holding selection and recomputes tax savings", () => {
    render(<TaxLossHarvestingWidget holdings={mockHoldings} />);

    const infyCheckbox = screen.getByLabelText("Select INFY");
    fireEvent.click(infyCheckbox);

    // Only WIPRO selected (20,000 loss * 20% = 4,000 tax saved)
    expect(screen.getAllByText("-₹20,000").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("+₹4,000").length).toBeGreaterThanOrEqual(1);
  });

  it("triggers CSV export download", () => {
    render(<TaxLossHarvestingWidget holdings={mockHoldings} />);

    const exportBtn = screen.getByRole("button", { name: /Export Plan CSV/i });
    expect(exportBtn).toBeInTheDocument();

    const appendChildSpy = vi.spyOn(document.body, "appendChild");
    fireEvent.click(exportBtn);
    expect(appendChildSpy).toHaveBeenCalled();
  });
});
