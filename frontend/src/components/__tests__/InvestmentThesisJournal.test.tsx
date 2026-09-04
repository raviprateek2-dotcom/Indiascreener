import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { InvestmentThesisJournal } from "../InvestmentThesisJournal";
import { makeCompany, makeAnnual, makeFinancials } from "@/test/fixtures";

describe("InvestmentThesisJournal", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("renders thesis journal with bull case, bear case, and monitored assumptions", () => {
    const company = makeCompany();
    render(<InvestmentThesisJournal company={company} symbol="TCS" />);

    expect(screen.getByTestId("investment-thesis-journal")).toBeInTheDocument();
    expect(screen.getByText("Structured Investment Thesis & Invalidation Radar")).toBeInTheDocument();
    expect(screen.getByText("OS Stage 8 · Thesis")).toBeInTheDocument();
    expect(screen.getByText("Bull Case & Compounder Hypotheses")).toBeInTheDocument();
    expect(screen.getByText("Bear Case & Downside Vulnerabilities")).toBeInTheDocument();
    expect(screen.getByText(/Monitored Quantitative Assumptions/i)).toBeInTheDocument();
  });

  it("triggers automated invalidation warning when actual metric breaches monitored threshold", () => {
    // Fixture company has ROCE = 58.90%, Debt/Equity = 0.08
    // Let's create a company with severe debt and collapsed ROCE
    const troubledCompany = makeCompany({
      snapshot: {
        cmp: 500,
        day_change_abs: -5,
        day_change_pct: -1.0,
        as_of: "2025-03-31",
        market_cap: 10000,
        cap_tier: "Mid Cap",
        pe: 45,
        ptb: 3.5,
        book_value_per_share: 140,
        roe: 6.0,
        roce: 8.5, // Breaches threshold of >= 18.0%
        dividend_yield: 1.0,
        dividend_yield_available: true,
      },
      financials: makeFinancials({
        annual: [makeAnnual({ debt_to_equity: 1.8 })], // Breaches threshold of <= 0.5x
      }),
    });

    render(<InvestmentThesisJournal company={troubledCompany} symbol="TROUBLE" />);

    // Invalidation warning should be visible
    expect(screen.getByTestId("thesis-invalidation-alert")).toBeInTheDocument();
    expect(screen.getByText("Thesis Invalidation Triggered")).toBeInTheDocument();
    expect(screen.getByText(/2 Assumption Breached/i)).toBeInTheDocument();
    expect(screen.getAllByText("⚠️ Breached").length).toBeGreaterThanOrEqual(1);
  });

  it("allows adding a new monitored assumption", async () => {
    const company = makeCompany();
    render(<InvestmentThesisJournal company={company} symbol="TCS" />);

    const addBtn = screen.getByTestId("add-assumption-btn");
    await act(async () => {
      fireEvent.click(addBtn);
    });

    // Should have 4 rows now (3 default + 1 added)
    const rows = screen.getAllByRole("row");
    expect(rows.length).toBe(5); // 1 header + 4 body rows
  });

  it("copies thesis memo to clipboard on export click", async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: {
        writeText: writeTextMock,
      },
    });

    const company = makeCompany();
    render(<InvestmentThesisJournal company={company} symbol="TCS" />);

    const copyBtn = screen.getByTestId("copy-thesis-memo-btn");
    await act(async () => {
      fireEvent.click(copyBtn);
    });

    expect(writeTextMock).toHaveBeenCalledTimes(1);
    expect(writeTextMock.mock.calls[0][0]).toContain(`# Institutional Investment Thesis: ${company.name} (TCS)`);
  });
});
