import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { StockDetailDossier } from "../StockDetailDossier";
import { makeCompany, makePriceSeries } from "@/test/fixtures";
import type { CompanyForensicsResponse, ValuationModelsResponse } from "@/lib/types";

import { ThemeProvider } from "@/components/ThemeProvider";
import { WorkspaceTabsProvider } from "@/components/workspace/WorkspaceTabsContext";

// Mock child sections
vi.mock("@/components/ClientDynamicComponents", () => ({
  PriceChart: () => <div data-testid="mock-price-chart">Price Chart</div>,
}));

vi.mock("@/components/FinancialsTable", () => ({
  FinancialsTable: () => <div data-testid="mock-financials-table">Financials Table</div>,
}));

vi.mock("@/components/DuPontBreakdown", () => ({
  DuPontBreakdown: () => <div data-testid="mock-dupont">DuPont Breakdown</div>,
}));

vi.mock("@/components/ShareholdingTrend", () => ({
  ShareholdingTrend: () => <div data-testid="mock-shareholding">Shareholding Trend</div>,
}));

vi.mock("@/components/ValuationHistory", () => ({
  ValuationHistory: () => <div data-testid="mock-valuation">Valuation History</div>,
}));

vi.mock("@/components/SnapshotExtras", () => ({
  SnapshotExtrasSection: () => <div data-testid="mock-snapshot-extras">Snapshot Extras</div>,
}));

vi.mock("@/components/PeerComparison", () => ({
  PeerComparison: () => <div data-testid="mock-peer-comparison">Peer Comparison</div>,
}));

vi.mock("@/components/CorporateActionsTimeline", () => ({
  CorporateActionsTimeline: () => <div data-testid="mock-corp-actions">Corporate Actions</div>,
}));

vi.mock("@/components/NewsFeed", () => ({
  NewsFeed: () => <div data-testid="mock-news-feed">News Feed</div>,
}));

vi.mock("@/components/Announcements", () => ({
  Announcements: () => <div data-testid="mock-announcements">Announcements</div>,
}));

vi.mock("@/components/DcfCalculator", () => ({
  DcfCalculator: () => <div data-testid="mock-dcf">DCF Calculator</div>,
}));

vi.mock("@/components/ForensicScorecard", () => ({
  ForensicScorecard: () => <div data-testid="mock-forensics">Forensic Scorecard</div>,
}));

describe("StockDetailDossier", () => {
  beforeEach(() => {
    window.location.hash = "";
    // Mock scrollIntoView
    window.scrollTo = vi.fn();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it("renders full-width continuous scroll dossier with sticky horizontal navigation and all 9 sections", () => {
    const company = makeCompany();
    const priceSeries = makePriceSeries();
    const mockValuation = {
      symbol: company.symbol,
      dcf: {
        fair_value_per_share: 1500,
        margin_of_safety_pct: 15.2,
        current_price: 1300,
        intrinsic_value: 1500,
        verdict: "Undervalued",
        wacc_pct: 11.5,
        terminal_growth_pct: 5.0,
        revenue_growth_pct: 12.0,
        projected_fcf: [100, 115, 130, 145, 160],
        terminal_value: 2000,
        pv_fcf_sum: 500,
        pv_terminal_value: 1200,
        enterprise_value: 1700,
        net_debt: 200,
        equity_value: 1500,
        shares_outstanding_cr: 10,
        sensitivity_matrix: [],
      },
      graham: null,
      lynch: null,
      disclaimer: "Disclaimer",
    };
    const mockForensics = {
      symbol: company.symbol,
      piotroski_f_score: { score: 8, rating: "Strong", details: [] },
      altman_z_score: { score: 3.5, zone: "Safe", components: { working_capital_to_assets: 0.2, retained_earnings_to_assets: 0.4, ebit_to_assets: 0.15, market_cap_to_total_liabilities: 2.5 } },
      beneish_m_score: { score: -2.8, zone: "Safe", indices: { dsri: 1.0, gmi: 1.0, aqi: 1.0, sgi: 1.1, depi: 1.0, sgai: 1.0, lvgi: 1.0, tata: 0.05 } },
      qvgm_scores: { quality: 85, value: 65, growth: 80, momentum: 75, composite: 76, rank_in_sector: 3, total_in_sector: 25, sector: "Technology" },
      financial_health: { pros: ["Debt free"], cons: [] },
      disclaimer: "Disclaimer",
    };

    render(
      <ThemeProvider>
        <WorkspaceTabsProvider>
          <StockDetailDossier
            company={company}
            priceSeries={priceSeries}
            valuationModels={mockValuation as unknown as ValuationModelsResponse}
            forensics={mockForensics as unknown as CompanyForensicsResponse}
          />
        </WorkspaceTabsProvider>
      </ThemeProvider>
    );

    // Check Horizontal Navigation Tabs
    expect(screen.getByRole("tab", { name: /Overview & Chart/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Valuation & DCF/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Analyst Targets/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Forensic Health/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Financials & DuPont/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Shareholding/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Corporate Actions/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Peer Comparison/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Filings & News/i })).toBeInTheDocument();

    // Verify all major analytical section containers are rendered in continuous DOM
    expect(screen.getByTestId("mock-price-chart")).toBeInTheDocument();
    expect(screen.getByTestId("mock-snapshot-extras")).toBeInTheDocument();
    expect(screen.getByTestId("mock-dcf")).toBeInTheDocument();
    expect(screen.getByTestId("mock-forensics")).toBeInTheDocument();
    expect(screen.getByTestId("mock-financials-table")).toBeInTheDocument();
    expect(screen.getByTestId("mock-dupont")).toBeInTheDocument();
    expect(screen.getByTestId("mock-shareholding")).toBeInTheDocument();
    expect(screen.getByTestId("mock-corp-actions")).toBeInTheDocument();
    expect(screen.getByTestId("mock-peer-comparison")).toBeInTheDocument();
    expect(screen.getByTestId("mock-news-feed")).toBeInTheDocument();
  });

  it("handles clicking on horizontal tab items to trigger smooth scroll", () => {
    const company = makeCompany();
    const priceSeries = makePriceSeries();

    render(
      <ThemeProvider>
        <WorkspaceTabsProvider>
          <StockDetailDossier company={company} priceSeries={priceSeries} />
        </WorkspaceTabsProvider>
      </ThemeProvider>
    );

    const valTab = screen.getByRole("tab", { name: /Valuation & DCF/i });
    fireEvent.click(valTab);

    expect(window.scrollTo).toHaveBeenCalled();
  });
});
