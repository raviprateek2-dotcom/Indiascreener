import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { SnapshotHeader } from "../SnapshotHeader";
import { makeCompany } from "@/test/fixtures";

describe("SnapshotHeader", () => {
  it("renders identity, price and the key metrics", () => {
    render(<SnapshotHeader company={makeCompany()} />);
    expect(screen.getByText("ZQ Test Industries")).toBeInTheDocument();
    expect(screen.getByText("ZQTEST")).toBeInTheDocument();
    expect(screen.getByText("₹3,500.50")).toBeInTheDocument();
    expect(screen.getByText("₹12,00,000.00 Cr")).toBeInTheDocument();
    expect(screen.getByText("28.40")).toBeInTheDocument();
    expect(screen.getByText("1.35%")).toBeInTheDocument();
  });

  it("shows a gain with a direction cue, not colour alone", () => {
    render(<SnapshotHeader company={makeCompany()} />);
    expect(screen.getByLabelText(/up 1\.22 percent/i)).toBeInTheDocument();
  });

  it("renders missing metrics as an em-dash rather than a zero", () => {
    const company = makeCompany();
    company.snapshot.pe = null;
    company.snapshot.roe = null;
    company.snapshot.market_cap = null;
    render(<SnapshotHeader company={company} />);
    // Three absent metrics -> three em-dashes, no fabricated 0.00 values.
    expect(screen.getAllByText("—")).toHaveLength(3);
    expect(screen.queryByText("0.00")).not.toBeInTheDocument();
    expect(screen.queryByText("0.00%")).not.toBeInTheDocument();
  });

  it("hides dividend yield when no dividend data was ingested", () => {
    const company = makeCompany();
    company.snapshot.dividend_yield = null;
    company.snapshot.dividend_yield_available = false;
    render(<SnapshotHeader company={company} />);
    expect(screen.getByText("Dividend yield")).toBeInTheDocument();
    expect(screen.getAllByText("—").length).toBeGreaterThan(0);
  });

  it("degrades gracefully when the day change is unavailable", () => {
    const company = makeCompany();
    company.snapshot.day_change_abs = null;
    company.snapshot.day_change_pct = null;
    render(<SnapshotHeader company={company} />);
    expect(screen.getByText(/day change unavailable/i)).toBeInTheDocument();
  });

  it("omits an exchange badge the company isn't listed on", () => {
    render(<SnapshotHeader company={makeCompany({ exchange_bse: null })} />);
    expect(screen.getByText("NSE")).toBeInTheDocument();
    expect(screen.queryByText("BSE")).not.toBeInTheDocument();
  });
});
