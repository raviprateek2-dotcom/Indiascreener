import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ExecutiveVerdictCard } from "../ExecutiveVerdictCard";
import { makeCompany } from "@/test/fixtures";
import type {
  CompanyForensicsResponse,
  ValuationModelsResponse,
} from "@/lib/types";

function makeMockForensics(overrides: Partial<CompanyForensicsResponse> = {}): CompanyForensicsResponse {
  return {
    symbol: "ZQTEST",
    name: "ZQ Test Industries",
    sector: "Technology",
    industry: "IT Services",
    is_financial: false,
    piotroski_f_score: {
      score: 8,
      max_score: 9,
      rating: "strong",
      category: "Profitability",
      criteria: [],
    },
    altman_z_score: {
      score: 4.85,
      zone: "Safe Zone",
      zone_color: "green",
      description: "Safe zone bankruptcy risk.",
      components: {
        working_capital_to_assets: 0.25,
        retained_earnings_to_assets: 0.4,
        ebit_to_assets: 0.3,
        market_cap_to_liabilities: 3.5,
        sales_to_assets: 1.2,
      },
    },
    beneish_m_score: {
      score: -2.85,
      manipulation_risk: "Unlikely Manipulator",
      risk_level: "green",
      description: "Low risk of earnings manipulation.",
      indices: {
        dsri: 0.95,
        gmi: 1.02,
        aqi: 0.88,
        sgi: 1.15,
        depi: 0.92,
        sgai: 0.98,
        lvgi: 0.85,
        tata: -0.04,
      },
    },
    camel_scorecard: null,
    qvgm_scores: {
      symbol: "ZQTEST",
      quality: 85,
      value: 65,
      growth: 78,
      momentum: 72,
      composite: 76,
      rank_in_sector: 1,
      total_in_sector: 20,
      sector: "Technology",
    },
    financial_health: {
      symbol: "ZQTEST",
      pros: ["Robust balance sheet with zero debt."],
      cons: [],
    },
    disclaimer: "Informational only.",
    ...overrides,
  };
}

function makeMockValuationModels(): ValuationModelsResponse {
  return {
    symbol: "ZQTEST",
    dcf_model: {
      symbol: "ZQTEST",
      wacc_pct: 11.5,
      terminal_growth_pct: 4.5,
      assumed_growth_5y_pct: 12.0,
      base_fcf_cr: 1500,
      sum_pv_fcf_cr: 5400,
      pv_terminal_value_cr: 12000,
      enterprise_value_cr: 17400,
      equity_value_cr: 18000,
      fair_value_per_share: 4200,
      cmp: 3500.5,
      margin_of_safety_pct: 19.98,
      valuation_verdict: "Undervalued",
      projections: [],
      sensitivity_matrix: {
        terminal_growth_columns: [3.5, 4.5, 5.5],
        rows: [],
      },
    },
    reverse_dcf: {
      symbol: "ZQTEST",
      cmp: 3500.5,
      implied_fcf_cagr_5y: 8.5,
      historical_3y_cagr: 14.2,
      growth_premium_pct: -5.7,
      verdict: "Modest Expectations",
    },
    graham_and_lynch: {
      symbol: "ZQTEST",
      cmp: 3500.5,
      eps_ttm: 125.4,
      bvps: 289.3,
      eps_growth_3y: 15.0,
      graham_number: 2850,
      graham_discount_pct: -18.5,
      peter_lynch_fair_value: 3762,
      peter_lynch_discount_pct: 7.4,
    },
    disclaimer: "Informational only.",
  };
}

describe("ExecutiveVerdictCard", () => {
  it("renders all 4 analytical pillars for non-financial equity", () => {
    const company = makeCompany();
    const forensics = makeMockForensics();
    const valuation = makeMockValuationModels();

    render(
      <ExecutiveVerdictCard
        company={company}
        forensics={forensics}
        valuationModels={valuation}
      />
    );

    // Header synthesis banner
    expect(screen.getByTestId("executive-verdict-card")).toBeInTheDocument();
    expect(screen.getByText("Executive Investment Verdict & Quality Synthesis")).toBeInTheDocument();

    // Pillar 1: Moat
    expect(screen.getByText(/1\. Capital Efficiency & Moat/i)).toBeInTheDocument();
    expect(screen.getByText("High ROCE Compounder")).toBeInTheDocument();
    expect(screen.getByText("58.90%")).toBeInTheDocument(); // fixture roce

    // Pillar 2: Forensics
    expect(screen.getByText(/2\. Forensic Health & Solvency/i)).toBeInTheDocument();
    expect(screen.getByText("8/9")).toBeInTheDocument(); // Piotroski
    expect(screen.getByText("Piotroski 8/9 · Strong Health")).toBeInTheDocument();

    // Pillar 3: Valuation
    expect(screen.getByText(/3\. Valuation & DCF Spread/i)).toBeInTheDocument();
    expect(screen.getByText("₹4,200")).toBeInTheDocument(); // Fair value
    expect(screen.getByText("+20.0% Margin of Safety")).toBeInTheDocument();

    // Pillar 4: Ownership
    expect(screen.getByText(/4\. Ownership & Governance/i)).toBeInTheDocument();
    expect(screen.getByText("Clean Promoter Holding")).toBeInTheDocument();
  });

  it("renders CAMEL banking resilience scorecard for banking/financial institutions", () => {
    const company = makeCompany();
    const forensics = makeMockForensics({
      is_financial: true,
      camel_scorecard: {
        title: "CAMEL Banking Scorecard",
        net_profit: 45000,
        pillars: [
          { name: "Capital Adequacy", value: "18.5%", benchmark: ">= 11.5%", status: "Adequate" },
          { name: "Asset Quality", value: "1.2%", benchmark: "<= 3.0%", status: "Strong" },
        ],
      },
    });

    render(
      <ExecutiveVerdictCard
        company={company}
        forensics={forensics}
      />
    );

    expect(screen.getByText("CAMEL Regulated Resilient")).toBeInTheDocument();
    expect(screen.getByText("CAMEL Pass")).toBeInTheDocument();
    expect(screen.getByText("Banking Matrix")).toBeInTheDocument();
  });

  it("handles missing/unpriced data with graceful em-dash fallbacks", () => {
    const company = makeCompany({
      snapshot: {
        cmp: null,
        day_change_abs: null,
        day_change_pct: null,
        as_of: null,
        market_cap: null,
        cap_tier: "Small Cap",
        pe: null,
        ptb: null,
        book_value_per_share: null,
        roe: null,
        roce: null,
        dividend_yield: null,
        dividend_yield_available: false,
      },
      shareholding: {
        trend: [],
        promoter_pledge_flagged: false,
        promoter_pledge_flag_threshold_pct: 15,
      },
    });

    render(<ExecutiveVerdictCard company={company} />);

    expect(screen.getByTestId("executive-verdict-card")).toBeInTheDocument();
    expect(screen.getByText("Moderate Return")).toBeInTheDocument();
    expect(screen.getByText("Data Pending")).toBeInTheDocument();
  });

  it("flags elevated promoter pledge as a warning", () => {
    const company = makeCompany({
      shareholding: {
        trend: [
          {
            as_of_date: "2026-06-30",
            promoter_pct: 48.5,
            fii_pct: 15.0,
            dii_pct: 12.0,
            public_pct: 24.5,
            promoter_pledge_pct: 28.4,
          },
        ],
        promoter_pledge_flagged: true,
        promoter_pledge_flag_threshold_pct: 15,
      },
    });

    render(<ExecutiveVerdictCard company={company} />);

    expect(screen.getByText("Pledge Alert: 28.4% Pledged")).toBeInTheDocument();
  });
});
