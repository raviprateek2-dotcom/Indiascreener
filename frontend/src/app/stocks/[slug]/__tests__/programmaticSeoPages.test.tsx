import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import PeRatioPage, { generateMetadata as generatePeMetadata } from "../pe-ratio/page";
import DupontAnalysisPage, { generateMetadata as generateDupontMetadata } from "../dupont-analysis/page";
import ShareholdingPatternPage, { generateMetadata as generateShareholdingMetadata } from "../shareholding-pattern/page";
import BalanceSheetPage, { generateMetadata as generateBalanceSheetMetadata } from "../balance-sheet/page";
import type { CompanyDetail } from "@/lib/types";

const mockCompany: CompanyDetail = {
  symbol: "RELIANCE",
  name: "Reliance Industries Limited",
  sector: "Energy",
  industry: "Oil & Gas",
  exchange_bse: "500325",
  exchange_nse: "RELIANCE",
  listing_date: "1977-11-29",
  snapshot: {
    cmp: 2950.0,
    day_change_abs: 15.0,
    day_change_pct: 0.51,
    as_of: "2026-03-31",
    market_cap: 19800000000000,
    cap_tier: "Large Cap",
    pe: 27.5,
    ptb: 2.3,
    book_value_per_share: 1280.0,
    roe: 10.5,
    roce: 12.5,
    dividend_yield: 0.35,
    dividend_yield_available: true,
  },
  key_metrics: [],
  financials: {
    annual: [
      {
        fiscal_year: "FY25",
        reported_date: "2025-03-31",
        revenue: 900000,
        net_profit: 70000,
        eps: 105.0,
        roe: 10.5,
        roce: 12.5,
        debt_to_equity: 0.35,
        net_margin: 7.8,
        asset_turnover: 0.65,
        equity_multiplier: 1.95,
        operating_profit: 140000,
        opm_pct: 15.5,
        total_assets: 1800000,
        total_liabilities: 850000,
        total_equity: 950000,
        total_debt: 330000,
        cash: 120000,
        total_current_assets: 300000,
        total_current_liabilities: 250000,
        total_inventory: 80000,
        accounts_receivable: 50000,
        accounts_payable: 70000,
        net_ppe: 1200000,
        retained_earnings: 850000,
        operating_cash_flow: 130000,
        capital_expenditures: 90000,
        fcf: 40000,
        gross_profit: 300000,
        cost_of_revenue: 600000,
        depreciation_amortization: 40000,
        interest_expense: 15000,
        income_tax_expense: 20000,
        income_before_tax: 90000,
        ebitda: 145000,
        shares_outstanding: 676,
        gross_margin: 33.3,
        ebitda_margin: 16.1,
        current_ratio: 1.2,
        quick_ratio: 0.88,
        inventory_days: 32,
        receivable_days: 20,
        payable_days: 28,
        cash_conversion_cycle: 24,
        fixed_asset_turnover: 0.75,
        interest_coverage: 9.6,
        net_debt_to_ebitda: 1.45,
        roa: 5.4,
        roic: 9.8,
        ocf_to_net_profit: 1.85,
        fcf_capex_intensity: 0.44,
        working_capital_days: 20,
      },
    ],
    annual_periods_available: 1,
    quarterly: [],
    quarterly_periods_available: 0,
    basis_available: ["consolidated"],
  },
  dupont: {
    fiscal_year: "FY25",
    net_margin_pct: 7.8,
    asset_turnover: 0.65,
    equity_multiplier: 1.95,
    reported_roe: 10.5,
    computed_roe: 10.45,
  },
  shareholding: {
    trend: [
      {
        as_of_date: "2026-03-31",
        promoter_pct: 50.3,
        promoter_pledge_pct: 0.0,
        fii_pct: 22.1,
        dii_pct: 16.4,
        public_pct: 11.2,
      },
    ],
    promoter_pledge_flagged: false,
    promoter_pledge_flag_threshold_pct: 10.0,
  },
  valuation_history: [],
  valuation_history_computed: [],
  corporate_actions: [],
  news: [],
  peers: [
    {
      symbol: "TCS",
      name: "Tata Consultancy Services",
      pe: 30.2,
      ptb: 12.4,
      market_cap: 14000000000000,
    },
  ],
  peer_percentiles: [],
  observations: [],
  roce_observation_threshold_pct: 20.0,
  snapshot_extras: {
    piotroski_f_score: 8,
    altman_z_score: 2.9,
    graham_number: 2850.0,
    peg_ratio: 1.8,
    earnings_yield: 3.64,
    price_to_fcf: 24.5,
    fcf_yield: 4.1,
    payout_ratio: 18.5,
    net_net_ratio: null,
    high_52wk: 3024.9,
    low_52wk: 2220.3,
    high_52wk_distance: -2.4,
    revenue_cagr_1y: 11.2,
    revenue_cagr_3y: 14.5,
    revenue_cagr_5y: 12.8,
    net_profit_cagr_1y: 9.8,
    net_profit_cagr_3y: 12.1,
    net_profit_cagr_5y: 11.0,
    eps_cagr_1y: 9.5,
    eps_cagr_3y: 11.8,
    eps_cagr_5y: 10.7,
    revenue_growth_qoq: 3.2,
    revenue_growth_yoy: 8.5,
    net_profit_growth_qoq: 4.1,
    net_profit_growth_yoy: 7.2,
    eps_growth_qoq: 4.0,
    eps_growth_yoy: 7.0,
    gross_margin_change_1y: 0.4,
    ebitda_margin_change_1y: 0.2,
    net_margin_change_1y: 0.1,
    opm_pct_change_1y: 0.3,
    fii_pct_change: 0.4,
    dii_pct_change: -0.2,
  },
  dividend_history: [],
  announcements: [],
  disclaimer: "SEBI Registered Disclaimer",
};

vi.mock("@/lib/api", () => ({
  fetchCompanyDetail: vi.fn(async () => mockCompany),
}));

describe("Programmatic SEO Stock Landing Pages", () => {
  describe("PE Ratio Page (/stocks/[slug]/pe-ratio)", () => {
    it("generates rich metadata with P/E value and canonical URL", async () => {
      const meta = await generatePeMetadata({ params: Promise.resolve({ slug: "reliance-industries-reliance" }) });
      expect(meta.title).toContain("Reliance Industries Limited");
      expect(meta.title).toContain("P/E Ratio");
      expect(meta.description).toContain("27.50");
    });

    it("renders PE ratio multiples ribbon, diagnostics, and FAQ accordion", async () => {
      const Page = await PeRatioPage({ params: Promise.resolve({ slug: "reliance-industries-reliance" }) });
      render(Page);

      expect(screen.getByText("Reliance Industries Limited (RELIANCE) P/E Ratio & Multiples")).toBeInTheDocument();
      expect(screen.getByText("TTM P/E Ratio")).toBeInTheDocument();
      expect(screen.getAllByText("27.50x").length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText("Sector Median P/E")).toBeInTheDocument();
      expect(screen.getByText("What is the current P/E ratio of Reliance Industries Limited?")).toBeInTheDocument();
    });
  });

  describe("DuPont Analysis Page (/stocks/[slug]/dupont-analysis)", () => {
    it("generates rich metadata for DuPont ROE analysis", async () => {
      const meta = await generateDupontMetadata({ params: Promise.resolve({ slug: "reliance-industries-reliance" }) });
      expect(meta.title).toContain("DuPont ROE Analysis");
      expect(meta.description).toContain("10.5%");
    });

    it("renders 5-stage decomposition cards and formula banner", async () => {
      const Page = await DupontAnalysisPage({ params: Promise.resolve({ slug: "reliance-industries-reliance" }) });
      render(Page);

      expect(screen.getByText("Reliance Industries Limited (RELIANCE) DuPont ROE Analysis")).toBeInTheDocument();
      expect(screen.getByText("1. Tax Burden")).toBeInTheDocument();
      expect(screen.getByText("2. Interest Burden")).toBeInTheDocument();
      expect(screen.getByText("3. Operating Margin")).toBeInTheDocument();
      expect(screen.getByText("4. Asset Turnover")).toBeInTheDocument();
      expect(screen.getByText("5. Equity Multiplier")).toBeInTheDocument();
    });
  });

  describe("Shareholding Pattern Page (/stocks/[slug]/shareholding-pattern)", () => {
    it("generates rich metadata for shareholding pattern", async () => {
      const meta = await generateShareholdingMetadata({ params: Promise.resolve({ slug: "reliance-industries-reliance" }) });
      expect(meta.title).toContain("Shareholding Pattern");
      expect(meta.description).toContain("50.3%");
    });

    it("renders promoter, FII, DII ownership cards and visual bar", async () => {
      const Page = await ShareholdingPatternPage({ params: Promise.resolve({ slug: "reliance-industries-reliance" }) });
      render(Page);

      expect(screen.getByText("Reliance Industries Limited (RELIANCE) Shareholding Pattern")).toBeInTheDocument();
      expect(screen.getByText("Promoter Stake")).toBeInTheDocument();
      expect(screen.getByText("50.30%")).toBeInTheDocument();
      expect(screen.getByText("FII / FPI Stake")).toBeInTheDocument();
      expect(screen.getByText("22.10%")).toBeInTheDocument();
    });
  });

  describe("Balance Sheet Page (/stocks/[slug]/balance-sheet)", () => {
    it("generates rich metadata for balance sheet and debt", async () => {
      const meta = await generateBalanceSheetMetadata({ params: Promise.resolve({ slug: "reliance-industries-reliance" }) });
      expect(meta.title).toContain("Balance Sheet, Debt & Reserves");
    });

    it("renders solvency metrics and balance sheet diagnostics", async () => {
      const Page = await BalanceSheetPage({ params: Promise.resolve({ slug: "reliance-industries-reliance" }) });
      render(Page);

      expect(screen.getByText("Reliance Industries Limited (RELIANCE) Balance Sheet & Debt Analysis")).toBeInTheDocument();
      expect(screen.getByText("Debt-to-Equity")).toBeInTheDocument();
      expect(screen.getByText("Current Ratio")).toBeInTheDocument();
    });
  });
});
