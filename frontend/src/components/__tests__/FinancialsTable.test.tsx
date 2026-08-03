import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { FinancialsTable } from "../FinancialsTable";
import { makeAnnual, makeFinancials } from "@/test/fixtures";

describe("FinancialsTable", () => {
  it("defaults to annual and renders a column per fiscal year", () => {
    render(<FinancialsTable financials={makeFinancials()} />);
    expect(screen.getByRole("columnheader", { name: "FY2024" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "FY2025" })).toBeInTheDocument();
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

    expect(screen.getByRole("columnheader", { name: "Q1 FY2026" })).toBeInTheDocument();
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
});
