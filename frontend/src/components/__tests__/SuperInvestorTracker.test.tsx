import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SuperInvestorTracker } from "../SuperInvestorTracker";
import type { SuperInvestorsResponse } from "@/lib/types";

const mockSuperInvestors: SuperInvestorsResponse = {
  total_investors_tracked: 2,
  disclaimer: "SEBI educational disclaimer",
  investors: [
    {
      slug: "radhakishan-damani",
      name: "Radhakishan Damani",
      avatar_url: null,
      investing_style: "Value Compounding",
      bio: "Veteran value investor and founder of Avenue Supermarts.",
      total_net_worth_cr: 218500,
      holdings_count: 2,
      top_sectors: [
        { sector: "Retail", percentage: 88.5 },
        { sector: "FMCG", percentage: 11.5 },
      ],
      top_holdings: [
        {
          symbol: "DMART",
          company_name: "Avenue Supermarts Ltd",
          sector: "Retail",
          stake_pct: 67.2,
          holding_value_cr: 198400,
          change_qtr: "UNCHANGED",
          change_pct: 0,
          date: "2026-06-30",
        },
        {
          symbol: "VSTIND",
          company_name: "VST Industries Ltd",
          sector: "FMCG",
          stake_pct: 32.8,
          holding_value_cr: 1840,
          change_qtr: "INCREASED",
          change_pct: 1.2,
          date: "2026-06-30",
        },
      ],
    },
    {
      slug: "vijay-kedia",
      name: "Vijay Kedia",
      avatar_url: null,
      investing_style: "SMILE Framework",
      bio: "Spotting turnaround multibaggers.",
      total_net_worth_cr: 1820,
      holdings_count: 1,
      top_sectors: [{ sector: "Telecom", percentage: 100 }],
      top_holdings: [
        {
          symbol: "TEJASNET",
          company_name: "Tejas Networks Ltd",
          sector: "Telecom",
          stake_pct: 1.9,
          holding_value_cr: 395,
          change_qtr: "NEW",
          change_pct: 1.9,
          date: "2026-06-30",
        },
      ],
    },
  ],
};

describe("SuperInvestorTracker", () => {
  it("renders investor overview, net worth, and high-conviction holdings", () => {
    render(<SuperInvestorTracker data={mockSuperInvestors} />);

    expect(screen.getByText("Superstar & Ace Investor Portfolios")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Radhakishan Damani" })).toBeInTheDocument();
    expect(screen.getByText("DMART")).toBeInTheDocument();
    expect(screen.getByText("VST Industries Ltd")).toBeInTheDocument();
    expect(screen.getByText("Value Compounding")).toBeInTheDocument();
  });

  it("switches investor tabs and filters holdings", () => {
    render(<SuperInvestorTracker data={mockSuperInvestors} />);

    // Switch to Vijay Kedia
    const kediaBtn = screen.getByRole("button", { name: /Vijay Kedia/i });
    fireEvent.click(kediaBtn);

    expect(screen.getByText("SMILE Framework")).toBeInTheDocument();
    expect(screen.getByText("TEJASNET")).toBeInTheDocument();
    expect(screen.queryByText("DMART")).not.toBeInTheDocument();

    // Filter holdings
    const searchInput = screen.getByPlaceholderText("Filter holdings...");
    fireEvent.change(searchInput, { target: { value: "NonExistent" } });

    expect(screen.getByText(/No holdings found matching/i)).toBeInTheDocument();
  });
});
