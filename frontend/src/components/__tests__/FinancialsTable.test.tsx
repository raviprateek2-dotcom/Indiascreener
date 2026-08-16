import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { FinancialsTable } from "../FinancialsTable";
import { makeAnnual, makeFinancials } from "@/test/fixtures";

describe("FinancialsTable", () => {
  it("defaults to annual and renders a column per fiscal year", () => {
    render(<FinancialsTable financials={makeFinancials()} />);
    expect(screen.getByRole("columnheader", { name: /^FY2024(?! —)/ })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /^FY2025(?! —)/ })).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "Revenue" })).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "ROCE" })).toBeInTheDocument();
  });

  it("states the reporting basis rather than leaving it implicit", () => {
    render(<FinancialsTable financials={makeFinancials()} />);
    expect(screen.getByText(/consolidated/i)).toBeInTheDocument();
  });

  it("switches to quarterly metrics when toggled", () => {
    render(<FinancialsTable financials={makeFinancials()} />);

    fireEvent.click(screen.getByRole("tab", { name: "Quarterly" }));

    expect(screen.getByRole("columnheader", { name: /^Q1 FY2026/ })).toBeInTheDocument();
    // ROCE is annual-only -- it must not leak into the quarterly view.
    expect(screen.queryByRole("rowheader", { name: "ROCE" })).not.toBeInTheDocument();
  });

  it("disables the quarterly toggle when no quarterly data exists", () => {
    render(
      <FinancialsTable
        financials={makeFinancials({ quarterly: [], quarterly_periods_available: 0 })}
      />,
    );
    expect(screen.getByRole("tab", { name: "Quarterly" })).toBeDisabled();
  });

  it("renders an empty state instead of a blank table when annual data is absent", () => {
    render(
      <FinancialsTable
        financials={makeFinancials({ annual: [], annual_periods_available: 0 })}
      />,
    );
    expect(screen.getByText(/no annual financial data/i)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("renders absent figures as an em-dash, never a fabricated zero", () => {
    render(
      <FinancialsTable
        financials={makeFinancials({
          annual: [makeAnnual({ fiscal_year: "FY2025", roce: null, eps: null })],
          annual_periods_available: 1,
        })}
      />,
    );
    expect(screen.getAllByText("—")).toHaveLength(2);
  });

  describe("compounded growth (18d)", () => {
    it("shows only the horizons real reported history actually supports", () => {
      // 2 annual periods -> only a 1Y column can be computed; 10Y/5Y/3Y
      // would need periods this fixture doesn't have.
      render(<FinancialsTable financials={makeFinancials()} />);
      expect(screen.getByRole("columnheader", { name: "1Y" })).toBeInTheDocument();
      expect(screen.queryByRole("columnheader", { name: "3Y" })).not.toBeInTheDocument();
      expect(screen.queryByRole("columnheader", { name: "5Y" })).not.toBeInTheDocument();
      expect(screen.queryByRole("columnheader", { name: "10Y" })).not.toBeInTheDocument();
    });

    it("computes a real, hand-checkable CAGR value", () => {
      render(
        <FinancialsTable
          financials={makeFinancials({
            annual: [
              makeAnnual({ fiscal_year: "FY2024", revenue: 100 }),
              makeAnnual({ fiscal_year: "FY2025", revenue: 121 }),
            ],
          })}
        />,
      );
      // (121/100)^(1/1) - 1 = 21%
      expect(screen.getByText("21.00%")).toBeInTheDocument();
    });

    it("renders nothing when fewer than 2 real annual periods exist", () => {
      render(
        <FinancialsTable
          financials={makeFinancials({
            annual: [makeAnnual({ fiscal_year: "FY2025" })],
            annual_periods_available: 1,
          })}
        />,
      );
      expect(screen.queryByText(/compounded growth/i)).not.toBeInTheDocument();
    });

    it("does not appear in the quarterly view", () => {
      render(<FinancialsTable financials={makeFinancials()} />);
      fireEvent.click(screen.getByRole("tab", { name: "Quarterly" }));
      expect(screen.queryByText(/compounded growth/i)).not.toBeInTheDocument();
    });
  });

  describe("YoY highlighting (18d)", () => {
    it("flags a cell that moved more than 20% from the prior period", () => {
      render(
        <FinancialsTable
          financials={makeFinancials({
            annual: [
              makeAnnual({ fiscal_year: "FY2024", revenue: 100 }),
              makeAnnual({ fiscal_year: "FY2025", revenue: 200 }),
            ],
          })}
        />,
      );
      const cell = screen.getByTitle(/moved more than 20%/i);
      expect(cell).toBeInTheDocument();
      expect(cell.className).toContain("bg-accent-muted");
    });

    it("does not flag a ratio row even when it moves sharply", () => {
      // ROE has no highlightYoy flag -- a swing from 10% to 40% ROE is
      // a percentage-point story, not a "20% relative change" one.
      render(
        <FinancialsTable
          financials={makeFinancials({
            annual: [
              makeAnnual({ fiscal_year: "FY2024", roe: 10 }),
              makeAnnual({ fiscal_year: "FY2025", roe: 40 }),
            ],
          })}
        />,
      );
      expect(screen.queryByTitle(/moved more than 20%/i)).not.toBeInTheDocument();
    });

    it("does not flag a modest change under the threshold", () => {
      render(
        <FinancialsTable
          financials={makeFinancials({
            annual: [
              makeAnnual({ fiscal_year: "FY2024", revenue: 100 }),
              makeAnnual({ fiscal_year: "FY2025", revenue: 110 }),
            ],
          })}
        />,
      );
      expect(screen.queryByTitle(/moved more than 20%/i)).not.toBeInTheDocument();
    });
  });

  describe("card view (18d)", () => {
    it("switches from a table to per-period cards", () => {
      render(<FinancialsTable financials={makeFinancials()} />);
      fireEvent.click(screen.getByRole("tab", { name: "Cards" }));
      // The wide periods-as-columns table is gone -- the small
      // compounded-growth summary table (a separate, deliberately
      // still-tabular block) is untouched by this toggle.
      expect(screen.queryByRole("columnheader", { name: /^FY2025(?! —)/ })).not.toBeInTheDocument();
      const fy2025Cards = screen.getAllByRole("heading", { name: /^FY2025/ });
      expect(fy2025Cards.length).toBeGreaterThanOrEqual(1);
      const fy2024Cards = screen.getAllByRole("heading", { name: /^FY2024/ });
      expect(fy2024Cards.length).toBeGreaterThanOrEqual(1);
    });

    it("orders cards newest first", () => {
      render(<FinancialsTable financials={makeFinancials()} />);
      fireEvent.click(screen.getByRole("tab", { name: "Cards" }));
      // Matched by name pattern, not heading level -- the compounded
      // growth block below the cards has its own h3 and isn't part of
      // what this test is checking the order of.
      const headings = screen.getAllByRole("heading", { name: /^FY\d{4}/ });
      expect(headings[0]).toHaveTextContent("FY2025");
      expect(headings[1]).toHaveTextContent("FY2024");
    });
  });
});
