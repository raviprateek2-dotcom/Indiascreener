import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MarketPulse } from "../MarketPulse";
import type { MarketPulse as MarketPulseData, PulseItem, PulseSection } from "@/lib/types";

function item(overrides: Partial<PulseItem> = {}): PulseItem {
  return {
    ticker_id: "ZQA",
    company_name: "ZQ Alpha Ltd",
    price: "100.50",
    percent_change: "1.22",
    net_change: "1.20",
    volume: "250000",
    open: null,
    high: null,
    low: null,
    close: null,
    year_low: null,
    year_high: null,
    ...overrides,
  };
}

type TrendingData = { top_gainers: PulseItem[]; top_losers: PulseItem[] };

function section<T>(data: T | null, available = true): PulseSection<T> {
  return { available, refreshed_at: available ? "2026-08-03T10:00:00" : null, data };
}

/**
 * A never-ingested section. Separate from `section(null)` because
 * passing a bare null gives TypeScript nothing to infer `T` from, and it
 * settles on `PulseSection<null>` — which then doesn't satisfy the
 * component's prop type. The explicit parameter is the point.
 */
function missingSection<T>(): PulseSection<T> {
  return { available: false, refreshed_at: null, data: null };
}

function pulse(overrides: Partial<MarketPulseData> = {}): MarketPulseData {
  return {
    trending: section({ top_gainers: [item()], top_losers: [] }),
    shockers: section({ nse: [item({ ticker_id: "ZQS" })], bse: [] }),
    most_active_nse: section({ items: [item({ ticker_id: "ZQM" })] }),
    most_active_bse: section({ items: [] }),
    disclaimer: "Informational only.",
    ...overrides,
  };
}

describe("MarketPulse", () => {
  it("attributes the lists to the data provider rather than implying we chose them", () => {
    render(<MarketPulse pulse={pulse()} />);
    expect(
      screen.getByText(/as reported by our data provider, not selected by us/i),
    ).toBeInTheDocument();
  });

  it("parses a string percent change into a real Delta", () => {
    render(<MarketPulse pulse={pulse()} />);
    // "1.22" arrives as a string; it must become a signed, labelled Delta.
    expect(screen.getAllByLabelText(/up 1\.22 percent/i).length).toBeGreaterThan(0);
  });

  it("renders an unparseable change as absent, never as zero", () => {
    render(
      <MarketPulse
        pulse={pulse({
          trending: section({
            top_gainers: [item({ percent_change: "n/a" })],
            top_losers: [],
          }),
        })}
      />,
    );
    expect(screen.getAllByText("—").length).toBeGreaterThan(0);
    expect(screen.queryByLabelText(/unchanged 0\.00/i)).not.toBeInTheDocument();
  });

  it("says a section wasn't ingested rather than showing it as empty", () => {
    render(<MarketPulse pulse={pulse({ trending: missingSection<TrendingData>() })} />);
    expect(screen.getByText(/trending hasn't been ingested yet/i)).toBeInTheDocument();
  });

  it("shows an ingested but empty list as reporting nothing", () => {
    render(
      <MarketPulse
        pulse={pulse({ trending: section({ top_gainers: [], top_losers: [] }) })}
      />,
    );
    expect(screen.getAllByText(/nothing reported/i).length).toBeGreaterThan(0);
  });

  it("links an item only when it carries a symbol", () => {
    render(
      <MarketPulse
        pulse={pulse({
          trending: section({
            top_gainers: [item({ ticker_id: null, company_name: "ZQ Unlinked Ltd" })],
            top_losers: [],
          }),
        })}
      />,
    );
    expect(screen.getByText("ZQ Unlinked Ltd")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "ZQ Unlinked Ltd" }),
    ).not.toBeInTheDocument();
  });

  it("cannot display rating or trend fields, which never reach the client", () => {
    // Rule 2 strips them before storage; this asserts the shape the UI
    // actually consumes has no place to put them.
    const { container } = render(<MarketPulse pulse={pulse()} />);
    expect(container.textContent?.toLowerCase()).not.toContain("bullish");
    expect(container.textContent?.toLowerCase()).not.toContain("rating");
  });
});
