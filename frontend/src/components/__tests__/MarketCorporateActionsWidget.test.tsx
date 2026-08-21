import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MarketCorporateActionsWidget } from "../MarketCorporateActionsWidget";
import type { MarketCorporateActionsResponse } from "@/lib/types";

const mockCorporateActions: MarketCorporateActionsResponse = {
  corporate_actions: [
    {
      id: "ca_1",
      symbol: "TCS",
      company_name: "Tata Consultancy Services Ltd",
      sector: "Information Technology",
      action_type: "Interim Dividend",
      details: "₹28.00 / share",
      record_date: "2026-09-15",
      is_upcoming: true,
      days_until: 25,
      days_ago: null,
    },
    {
      id: "ca_2",
      symbol: "HDFCBANK",
      company_name: "HDFC Bank Ltd",
      sector: "Financial Services",
      action_type: "Stock Split",
      details: "1:10 Split",
      record_date: "2026-07-10",
      is_upcoming: false,
      days_until: null,
      days_ago: 42,
    },
    {
      id: "ca_3",
      symbol: "RELIANCE",
      company_name: "Reliance Industries Ltd",
      sector: "Energy & Power",
      action_type: "Bonus Issue",
      details: "1:1 Bonus",
      record_date: "2026-09-28",
      is_upcoming: true,
      days_until: 38,
      days_ago: null,
    },
  ],
  summary: {
    total_events: 3,
    upcoming_events: 2,
    recent_events: 1,
  },
  as_of: "2026-08-21",
  disclaimer: "Informational only.",
};

describe("MarketCorporateActionsWidget Component", () => {
  it("renders the widget with upcoming corporate actions by default", () => {
    render(<MarketCorporateActionsWidget data={mockCorporateActions} />);

    expect(screen.getByTestId("market-corporate-actions-widget")).toBeInTheDocument();
    expect(screen.getByText("Corporate Actions & Dividend Calendar")).toBeInTheDocument();
    expect(screen.getByText("Tata Consultancy Services Ltd")).toBeInTheDocument();
    expect(screen.getByText("₹28.00 / share")).toBeInTheDocument();
    expect(screen.getByText("Reliance Industries Ltd")).toBeInTheDocument();
    expect(screen.getByText("1:1 Bonus")).toBeInTheDocument();
  });

  it("filters between upcoming and recent events using time tabs", () => {
    render(<MarketCorporateActionsWidget data={mockCorporateActions} />);

    // By default, upcoming events (TCS, Reliance) are shown
    expect(screen.getByText("Tata Consultancy Services Ltd")).toBeInTheDocument();
    expect(screen.queryByText("HDFC Bank Ltd")).not.toBeInTheDocument();

    // Click Recent History
    const recentTab = screen.getByText(/Recent History/i);
    fireEvent.click(recentTab);

    expect(screen.getByText("HDFC Bank Ltd")).toBeInTheDocument();
    expect(screen.getByText("1:10 Split")).toBeInTheDocument();
    expect(screen.queryByText("Tata Consultancy Services Ltd")).not.toBeInTheDocument();
  });

  it("filters events using text search", () => {
    render(<MarketCorporateActionsWidget data={mockCorporateActions} />);

    const searchInput = screen.getByPlaceholderText(/Search company or symbol.../i);
    fireEvent.change(searchInput, { target: { value: "TCS" } });

    expect(screen.getByText("Tata Consultancy Services Ltd")).toBeInTheDocument();
    expect(screen.queryByText("Reliance Industries Ltd")).not.toBeInTheDocument();
  });
});
