import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MarketPulse } from "../MarketPulse";
import type {
  HighLowItem,
  MarketPulse as MarketPulseData,
  PulseItem,
  PulseSection,
} from "@/lib/types";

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

function highLowItem(overrides: Partial<HighLowItem> = {}): HighLowItem {
  return {
    ticker: "ZQHL.NS",
    company: "ZQ High-Low Ltd",
    price: "500.00",
    week_52_high: "520.00",
    week_52_low: "410.00",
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
    shockers: section({ nse: [item({ ticker_id: "ZQS" })], bse: [item({ ticker_id: "ZQSB" })] }),
    most_active_nse: section({ items: [item({ ticker_id: "ZQM" })] }),
    most_active_bse: section({ items: [item({ ticker_id: "ZQMB" })] }),
    high_low_52wk: section({
      nse: { high: [highLowItem()], low: [] },
      bse: { high: [], low: [highLowItem({ ticker: "ZQLOW.BO", company: "ZQ Low Ltd" })] },
    }),
    disclaimer: "Informational only.",
    ...overrides,
  };
}

function selectTab(name: RegExp) {
  fireEvent.click(screen.getByRole("tab", { name }));
}

describe("MarketPulse", () => {
  it("attributes the lists to the data provider rather than implying we chose them", () => {
    render(<MarketPulse pulse={pulse()} />);
    expect(
      screen.getByText(/as reported by our data provider, not selected by us/i),
    ).toBeInTheDocument();
  });

  it("defaults to the Trending tab", () => {
    render(<MarketPulse pulse={pulse()} />);
    expect(screen.getByRole("tab", { name: "Trending" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("ZQ Alpha Ltd")).toBeInTheDocument();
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

  it("shows both NSE and BSE price shockers on the Price Shockers tab", () => {
    render(<MarketPulse pulse={pulse()} />);
    selectTab(/price shockers/i);
    expect(screen.getByText("Price shockers (NSE)")).toBeInTheDocument();
    expect(screen.getByText("Price shockers (BSE)")).toBeInTheDocument();
  });

  it("shows Most Active NSE and BSE as separate tabs", () => {
    render(<MarketPulse pulse={pulse()} />);
    selectTab(/most active nse/i);
    expect(screen.getByText("Most active (NSE)")).toBeInTheDocument();
    expect(screen.queryByText("Most active (BSE)")).not.toBeInTheDocument();

    selectTab(/most active bse/i);
    expect(screen.getByText("Most active (BSE)")).toBeInTheDocument();
    expect(screen.queryByText("Most active (NSE)")).not.toBeInTheDocument();
  });

  it("shows real 52-week high/low data for both exchanges, plain text not linked", () => {
    render(<MarketPulse pulse={pulse()} />);
    selectTab(/52w high-low/i);
    expect(screen.getByText("ZQ High-Low Ltd")).toBeInTheDocument();
    expect(screen.getByText("ZQ Low Ltd")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /ZQ High-Low Ltd/i })).not.toBeInTheDocument();
  });

  it("says 52-week data hasn't been ingested rather than showing it empty", () => {
    render(
      <MarketPulse
        pulse={pulse({
          high_low_52wk: missingSection<{
            nse: { high: HighLowItem[]; low: HighLowItem[] };
            bse: { high: HighLowItem[]; low: HighLowItem[] };
          }>(),
        })}
      />,
    );
    selectTab(/52w high-low/i);
    expect(screen.getByText(/52-week high\/low hasn't been ingested yet/i)).toBeInTheDocument();
  });

  it("shows the active tab's own freshness, not a fixed one", () => {
    render(
      <MarketPulse
        pulse={pulse({
          most_active_bse: {
            available: true,
            refreshed_at: "2026-08-05T09:00:00",
            data: { items: [item()] },
          },
        })}
      />,
    );
    selectTab(/most active bse/i);
    expect(screen.getByText(/as of 05 aug 2026/i)).toBeInTheDocument();
  });
});
