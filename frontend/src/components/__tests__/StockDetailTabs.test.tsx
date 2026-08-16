import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { StockDetailTabs } from "../StockDetailTabs";
import { makeCompany, makePriceSeries } from "@/test/fixtures";

// Mock child sections to verify tab activation without mounting entire subtrees
vi.mock("@/components/ClientDynamicComponents", () => ({
  PriceChart: () => <div data-testid="mock-price-chart">Price Chart</div>,
  FinancialsTable: () => <div data-testid="mock-financials-table">Financials Table</div>,
  DuPontBreakdown: () => <div data-testid="mock-dupont">DuPont Breakdown</div>,
  ShareholdingTrend: () => <div data-testid="mock-shareholding">Shareholding Trend</div>,
  ValuationHistory: () => <div data-testid="mock-valuation">Valuation History</div>,
}));

vi.mock("@/components/SnapshotExtras", () => ({
  SnapshotExtrasSection: () => <div data-testid="mock-snapshot-extras">Snapshot Extras</div>,
}));

vi.mock("@/components/PeerComparison", () => ({
  PeerComparison: () => <div data-testid="mock-peer-comparison">Peer Comparison</div>,
}));

vi.mock("@/components/DividendHistory", () => ({
  DividendHistory: () => <div data-testid="mock-dividend-history">Dividend History</div>,
}));

vi.mock("@/components/Announcements", () => ({
  Announcements: () => <div data-testid="mock-announcements">Announcements</div>,
}));

vi.mock("@/components/CorporateActionsTimeline", () => ({
  CorporateActionsTimeline: () => <div data-testid="mock-corp-actions">Corporate Actions</div>,
}));

vi.mock("@/components/NewsFeed", () => ({
  NewsFeed: () => <div data-testid="mock-news-feed">News Feed</div>,
}));

describe("StockDetailTabs", () => {
  beforeEach(() => {
    window.location.hash = "";
  });

  it("renders all 5 tabs and defaults to the Overview tab", () => {
    const company = makeCompany();
    const priceSeries = makePriceSeries();

    render(<StockDetailTabs company={company} priceSeries={priceSeries} />);

    expect(screen.getByRole("tab", { name: "Overview" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Financials" })).toHaveAttribute("aria-selected", "false");
    expect(screen.getByRole("tab", { name: "Shareholding" })).toHaveAttribute("aria-selected", "false");
    expect(screen.getByRole("tab", { name: "Corporate Actions & Filings" })).toHaveAttribute("aria-selected", "false");
    expect(screen.getByRole("tab", { name: "News" })).toHaveAttribute("aria-selected", "false");

    // Overview components are visible
    expect(screen.getByTestId("mock-price-chart")).toBeInTheDocument();
    expect(screen.getByTestId("mock-snapshot-extras")).toBeInTheDocument();
    expect(screen.getByTestId("mock-dupont")).toBeInTheDocument();
  });

  it("switches to Financials tab when clicked", () => {
    const company = makeCompany();
    const priceSeries = makePriceSeries();

    render(<StockDetailTabs company={company} priceSeries={priceSeries} />);

    const financialsTab = screen.getByRole("tab", { name: "Financials" });
    fireEvent.click(financialsTab);

    expect(financialsTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Overview" })).toHaveAttribute("aria-selected", "false");

    expect(screen.getByTestId("mock-financials-table")).toBeInTheDocument();
  });

  it("switches to Shareholding tab when clicked", () => {
    const company = makeCompany();
    const priceSeries = makePriceSeries();

    render(<StockDetailTabs company={company} priceSeries={priceSeries} />);

    const shareholdingTab = screen.getByRole("tab", { name: "Shareholding" });
    fireEvent.click(shareholdingTab);

    expect(shareholdingTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByTestId("mock-shareholding")).toBeInTheDocument();
  });

  it("switches to Corporate and News tabs when clicked", () => {
    const company = makeCompany();
    const priceSeries = makePriceSeries();

    render(<StockDetailTabs company={company} priceSeries={priceSeries} />);

    // Corporate Tab
    const corporateTab = screen.getByRole("tab", { name: "Corporate Actions & Filings" });
    fireEvent.click(corporateTab);
    expect(corporateTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByTestId("mock-dividend-history")).toBeInTheDocument();
    expect(screen.getByTestId("mock-announcements")).toBeInTheDocument();
    expect(screen.getByTestId("mock-corp-actions")).toBeInTheDocument();

    // News Tab
    const newsTab = screen.getByRole("tab", { name: "News" });
    fireEvent.click(newsTab);
    expect(newsTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByTestId("mock-news-feed")).toBeInTheDocument();
  });
});
