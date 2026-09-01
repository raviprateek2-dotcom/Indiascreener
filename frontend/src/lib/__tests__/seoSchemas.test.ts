import { describe, expect, it } from "vitest";
import {
  buildBreadcrumbSchema,
  buildFaqPageSchema,
  buildFinancialProductSchema,
  buildScreenItemListSchema,
  sanitizeJsonLd,
} from "@/lib/seoSchemas";
import type { CompanyDetail } from "@/lib/types";

const mockCompany: CompanyDetail = {
  symbol: "RELIANCE",
  name: "Reliance Industries Limited",
  sector: "Energy",
  industry: "Oil & Gas - Refining & Marketing",
  exchange_bse: "500325",
  exchange_nse: "RELIANCE",
  listing_date: "1977-11-29",
  snapshot: {
    cmp: 2950.5,
    day_change_abs: 15.2,
    day_change_pct: 0.52,
    as_of: "2026-03-31",
    market_cap: 19800000000000,
    cap_tier: "Large Cap",
    pe: 27.8,
    ptb: 2.3,
    book_value_per_share: 1280.0,
    roe: 10.8,
    roce: 12.4,
    dividend_yield: 0.35,
    dividend_yield_available: true,
  },
  key_metrics: [],
  financials: {
    annual: [],
    annual_periods_available: 0,
    quarterly: [],
    quarterly_periods_available: 0,
    basis_available: ["consolidated"],
  },
  dupont: {
    fiscal_year: "FY25",
    net_margin_pct: 8.5,
    asset_turnover: 0.65,
    equity_multiplier: 1.95,
    reported_roe: 10.8,
    computed_roe: 10.77,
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
  peers: [],
  peer_percentiles: [],
  observations: [],
  roce_observation_threshold_pct: 20.0,
  snapshot_extras: {
    piotroski_f_score: 7,
    altman_z_score: 2.8,
    graham_number: 2850.0,
    peg_ratio: 1.8,
    earnings_yield: 3.6,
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

describe("seoSchemas library", () => {
  it("builds valid FinancialProduct Schema.org structure with price and multiples", () => {
    const canonical = "https://www.thescreener.in/stocks/reliance-industries-reliance/pe-ratio";
    const schema = buildFinancialProductSchema(mockCompany, canonical);

    expect(schema["@context"]).toBe("https://schema.org");
    expect(schema["@type"]).toBe("FinancialProduct");
    expect(schema.name).toBe("Reliance Industries Limited (RELIANCE)");
    expect(schema.tickerSymbol).toBe("RELIANCE");
    expect(schema.url).toBe(canonical);
    expect(schema.offers?.price).toBe(2950.5);
    expect(schema.offers?.priceCurrency).toBe("INR");
    expect(schema.additionalProperty.length).toBeGreaterThanOrEqual(4);
  });

  it("builds valid FAQPage Schema.org structure", () => {
    const faqs = [
      {
        question: "What is the P/E ratio of Reliance Industries?",
        answer: "The current Price to Earnings (P/E) ratio of Reliance Industries is 27.80.",
      },
      {
        question: "Is Reliance Industries overvalued compared to its sector?",
        answer: "Reliance Industries trades at a P/E of 27.80 compared to its sector median P/E of 22.00.",
      },
    ];

    const schema = buildFaqPageSchema(faqs);
    expect(schema["@context"]).toBe("https://schema.org");
    expect(schema["@type"]).toBe("FAQPage");
    expect(schema.mainEntity).toHaveLength(2);
    expect(schema.mainEntity[0].name).toBe("What is the P/E ratio of Reliance Industries?");
    expect(schema.mainEntity[0].acceptedAnswer.text).toContain("27.80");
  });

  it("builds valid BreadcrumbList Schema.org structure", () => {
    const breadcrumbs = [
      { name: "Home", url: "https://www.thescreener.in/" },
      { name: "Stocks", url: "https://www.thescreener.in/screener" },
      { name: "Reliance Industries", url: "https://www.thescreener.in/stocks/reliance-industries-reliance" },
      { name: "P/E Ratio", url: "https://www.thescreener.in/stocks/reliance-industries-reliance/pe-ratio" },
    ];

    const schema = buildBreadcrumbSchema(breadcrumbs);
    expect(schema["@context"]).toBe("https://schema.org");
    expect(schema["@type"]).toBe("BreadcrumbList");
    expect(schema.itemListElement).toHaveLength(4);
    expect(schema.itemListElement[3].position).toBe(4);
    expect(schema.itemListElement[3].name).toBe("P/E Ratio");
  });

  it("builds valid ItemList Schema.org structure for screeners", () => {
    const stocks = [
      { name: "Tata Consultancy Services", symbol: "TCS", url: "https://www.thescreener.in/stocks/tata-consultancy-services-tcs" },
      { name: "Infosys", symbol: "INFY", url: "https://www.thescreener.in/stocks/infosys-infy" },
    ];

    const schema = buildScreenItemListSchema(
      "Debt-Free IT Leaders",
      "High ROCE, cash-rich Indian IT compounders",
      stocks,
      "https://www.thescreener.in/screens/debt-free-it-leaders"
    );

    expect(schema["@type"]).toBe("ItemList");
    expect(schema.numberOfItems).toBe(2);
    expect(schema.itemListElement[0].name).toBe("Tata Consultancy Services (TCS)");
  });

  it("sanitizes JSON-LD scripts against script injection", () => {
    const dirty = { name: "Test <script>alert('xss')</script>" };
    const sanitized = sanitizeJsonLd(dirty);
    expect(sanitized).not.toContain("<script>");
    expect(sanitized).toContain("\\u003cscript>");
  });
});
