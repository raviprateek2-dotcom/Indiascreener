import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { InsiderTradingTracker } from "../InsiderTradingTracker";
import type { InsiderTradeRecord } from "@/lib/types";

const mockTrades: InsiderTradeRecord[] = [
  {
    id: "trade-1",
    symbol: "TCS",
    company_name: "Tata Consultancy Services Ltd",
    date: "2025-08-15",
    person_name: "Tata Sons Private Limited",
    person_category: "Promoter",
    transaction_type: "BUY",
    mode_of_acquisition: "Market Purchase",
    quantity: 150000,
    trade_price: 3450,
    total_value_lakhs: 5175, // 51.75 Cr
    pre_transaction_stake_pct: 71.8,
    post_transaction_stake_pct: 72.05,
    net_delta_pct: 0.25,
    is_high_conviction_signal: true,
    exchange: "NSE",
  },
  {
    id: "trade-2",
    symbol: "TCS",
    company_name: "Tata Consultancy Services Ltd",
    date: "2025-07-10",
    person_name: "Executive Director & COO",
    person_category: "Director",
    transaction_type: "SELL",
    mode_of_acquisition: "Market Sale",
    quantity: 10000,
    trade_price: 3500,
    total_value_lakhs: 350, // 3.5 Cr
    pre_transaction_stake_pct: 0.05,
    post_transaction_stake_pct: 0.03,
    net_delta_pct: -0.02,
    is_high_conviction_signal: false,
    exchange: "BSE",
  },
  {
    id: "trade-3",
    symbol: "TCS",
    company_name: "Tata Consultancy Services Ltd",
    date: "2025-06-01",
    person_name: "Promoter Entity B",
    person_category: "Promoter Group",
    transaction_type: "PLEDGE_REVOKE",
    mode_of_acquisition: "Pledge Revocation",
    quantity: 50000,
    trade_price: 3400,
    total_value_lakhs: 1700,
    pre_transaction_stake_pct: 2.5,
    post_transaction_stake_pct: 2.5,
    net_delta_pct: 0,
    is_high_conviction_signal: false,
    exchange: "NSE",
  },
];

describe("InsiderTradingTracker", () => {
  it("renders insider trading tracker with summary KPIs and table rows", () => {
    render(
      <InsiderTradingTracker
        trades={mockTrades}
        symbol="TCS"
        companyName="Tata Consultancy Services Ltd"
      />
    );

    expect(screen.getByTestId("insider-trading-tracker")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /SEBI SAST & PIT Insider Trading Intelligence/i })
    ).toBeInTheDocument();
    expect(screen.getAllByText(/51\.75/i)[0]).toBeInTheDocument(); // Promoter buying
    expect(screen.getAllByText(/3\.50/i)[0]).toBeInTheDocument(); // Promoter selling
    expect(screen.getByText(/1 Signals/i)).toBeInTheDocument(); // High conviction count
  });

  it("filters table rows when category tab is selected", () => {
    render(
      <InsiderTradingTracker
        trades={mockTrades}
        symbol="TCS"
        companyName="Tata Consultancy Services Ltd"
      />
    );

    // Filter to High Conviction
    fireEvent.click(screen.getByRole("tab", { name: /High Conviction/i }));
    expect(screen.getByText("Tata Sons Private Limited")).toBeInTheDocument();
    expect(screen.queryByText("Executive Director & COO")).not.toBeInTheDocument();

    // Filter to Directors / KMP
    fireEvent.click(screen.getByRole("tab", { name: /Directors \/ KMP/i }));
    expect(screen.getByText("Executive Director & COO")).toBeInTheDocument();
    expect(screen.queryByText("Tata Sons Private Limited")).not.toBeInTheDocument();
  });

  it("filters disclosures based on search input", () => {
    render(
      <InsiderTradingTracker
        trades={mockTrades}
        symbol="TCS"
        companyName="Tata Consultancy Services Ltd"
      />
    );

    const input = screen.getByPlaceholderText(/Search person or company/i);
    fireEvent.change(input, { target: { value: "Executive" } });

    expect(screen.getByText("Executive Director & COO")).toBeInTheDocument();
    expect(screen.queryByText("Tata Sons Private Limited")).not.toBeInTheDocument();
  });

  it("renders empty state when no trades exist", () => {
    render(<InsiderTradingTracker trades={[]} symbol="TCS" />);
    expect(screen.getByTestId("insider-trading-empty")).toBeInTheDocument();
  });
});
