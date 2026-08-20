import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { BulkBlockDealsWidget } from "../BulkBlockDealsWidget";
import type { BulkBlockDealsResponse } from "@/lib/types";

const mockDealsData: BulkBlockDealsResponse = {
  deals: [
    {
      id: "deal-1",
      symbol: "RELIANCE",
      company_name: "Reliance Industries Ltd",
      date: "2026-08-20",
      deal_type: "BULK",
      client_name: "GQG Partners Emerging Markets Equity Fund",
      action: "BUY",
      quantity: 500000,
      trade_price: 3050.0,
      value_cr: 152.5,
      exchange: "NSE",
    },
    {
      id: "deal-2",
      symbol: "TCS",
      company_name: "Tata Consultancy Services Ltd",
      date: "2026-08-20",
      deal_type: "BLOCK",
      client_name: "Vanguard International Value Fund",
      action: "SELL",
      quantity: 200000,
      trade_price: 4100.0,
      value_cr: 82.0,
      exchange: "NSE",
    },
    {
      id: "deal-3",
      symbol: "INFY",
      company_name: "Infosys Ltd",
      date: "2026-08-19",
      deal_type: "INSIDER_BUY",
      client_name: "Promoter Group Entity",
      action: "BUY",
      quantity: 50000,
      trade_price: 1450.0,
      value_cr: 7.25,
      exchange: "BSE",
    },
  ],
  summary: {
    total_deals_count: 3,
    total_buy_value_cr: 159.75,
    total_sell_value_cr: 82.0,
    net_institutional_flow_cr: 77.75,
  },
  snapshot_refreshed_at: "2026-08-20T06:30:00Z",
  disclaimer: "Informational only.",
};

describe("BulkBlockDealsWidget Component", () => {
  it("renders summary cards and all transactions", () => {
    render(<BulkBlockDealsWidget data={mockDealsData} />);

    expect(screen.getByTestId("bulk-block-deals-widget")).toBeInTheDocument();
    expect(screen.getByText(/Total Deals Tracked/i)).toBeInTheDocument();
    expect(screen.getByText("RELIANCE")).toBeInTheDocument();
    expect(screen.getByText("TCS")).toBeInTheDocument();
    expect(screen.getByText("INFY")).toBeInTheDocument();
  });

  it("filters deals when tabs or search are used", () => {
    render(<BulkBlockDealsWidget data={mockDealsData} />);

    // Click Bulk Deals tab
    const bulkTab = screen.getByRole("button", { name: /Bulk Deals/i });
    fireEvent.click(bulkTab);

    expect(screen.getByText("RELIANCE")).toBeInTheDocument();
    expect(screen.queryByText("TCS")).not.toBeInTheDocument();

    // Click Insider tab
    const insiderTab = screen.getByRole("button", { name: /Insider/i });
    fireEvent.click(insiderTab);

    expect(screen.getByText("INFY")).toBeInTheDocument();
    expect(screen.queryByText("RELIANCE")).not.toBeInTheDocument();

    // Test Search input
    const searchInput = screen.getByPlaceholderText(/Filter by symbol/i);
    fireEvent.change(searchInput, { target: { value: "Infosys" } });
    expect(screen.getByText("INFY")).toBeInTheDocument();
  });
});
