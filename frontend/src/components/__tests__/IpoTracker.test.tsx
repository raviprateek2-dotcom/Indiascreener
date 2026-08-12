import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { CommoditiesWidget } from "../CommoditiesWidget";
import { IpoTracker } from "../IpoTracker";
import type { CommodityQuote, Ipo } from "@/lib/types";

function ipo(overrides: Partial<Ipo> = {}): Ipo {
  return {
    company_name: "ZQ Newco Ltd",
    symbol: null,
    status: "upcoming",
    price_band: "100-110",
    issue_size: "₹500 Cr",
    open_date: "2026-08-10",
    close_date: "2026-08-12",
    ...overrides,
  };
}

describe("IpoTracker", () => {
  it("renders an IPO's band, size and window", () => {
    render(<IpoTracker upcoming={[ipo()]} listed={[]} />);
    expect(screen.getByText("ZQ Newco Ltd")).toBeInTheDocument();
    expect(screen.getByText("100-110")).toBeInTheDocument();
    expect(screen.getByText("₹500 Cr")).toBeInTheDocument();
    expect(screen.getByText(/10 Aug 2026 — 12 Aug 2026/)).toBeInTheDocument();
  });

  it("links only when a company page exists", () => {
    render(<IpoTracker upcoming={[ipo()]} listed={[ipo({ company_name: "ZQ Listed Ltd", symbol: "ZQL" })]} />);
    expect(screen.queryByRole("link", { name: "ZQ Newco Ltd" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ZQ Listed Ltd" })).toHaveAttribute(
      "href",
      "/company/ZQL",
    );
  });

  it("renders a missing price band as an em-dash", () => {
    render(<IpoTracker upcoming={[ipo({ price_band: null })]} listed={[]} />);
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("gives each column its own empty state", () => {
    render(<IpoTracker upcoming={[]} listed={[]} />);
    expect(screen.getByText(/no upcoming IPOs have been ingested/i)).toBeInTheDocument();
    expect(screen.getByText(/no listed IPOs have been ingested/i)).toBeInTheDocument();
  });
});

function quote(overrides: Partial<CommodityQuote> = {}): CommodityQuote {
  return {
    symbol: "GOLD",
    contracts: [
      { price: 74250.5, volume: 1200, expiry_date: null, as_of: "2026-08-03T10:00:00" },
    ],
    ...overrides,
  };
}

describe("CommoditiesWidget", () => {
  it("shows each quote with its own timestamp", () => {
    render(<CommoditiesWidget commodities={[quote()]} />);
    expect(screen.getByText("GOLD")).toBeInTheDocument();
    expect(screen.getByText("74,250.50")).toBeInTheDocument();
    // Per-quote freshness: commodities ingest on a different cadence
    // from equities and must not inherit the page's currency.
    expect(screen.getByText("03 Aug 2026")).toBeInTheDocument();
  });

  it("renders a missing price as an em-dash, not a zero", () => {
    render(
      <CommoditiesWidget
        commodities={[
          quote({
            contracts: [
              { price: null, volume: 1200, expiry_date: null, as_of: "2026-08-03T10:00:00" },
            ],
          }),
        ]}
      />,
    );
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.queryByText("0.00")).not.toBeInTheDocument();
  });

  it("renders an empty state rather than a bare heading", () => {
    render(<CommoditiesWidget commodities={[]} />);
    expect(screen.getByText(/no commodity prices/i)).toBeInTheDocument();
  });
});
