/**
 * Shared test fixtures for the company detail page.
 *
 * These live in one place deliberately. Each new section added to
 * `CompanyDetail` is a required field, so per-file inline factories
 * break every previously-written test the moment a section lands — which
 * is exactly what happened when `financials` was added. One factory
 * means one edit per new section instead of N.
 *
 * Not named `*.test.ts` / `*.spec.ts`, so vitest's default include
 * pattern won't try to run this file as a suite.
 */

import type {
  AnnouncementRecord,
  AnnualPeriod,
  CompanyDetail,
  ComputedValuationPoint,
  CorporateAction,
  DividendRecord,
  DuPont,
  IndicatorPoint,
  NewsArticle,
  Peer,
  PeerPercentile,
  PricePoint,
  PriceSeries,
  Financials,
  QuarterlyPeriod,
  Shareholding,
  ShareholdingPoint,
  Snapshot,
  SnapshotExtras,
  ValuationPoint,
} from "@/lib/types";

export function makeSnapshot(overrides: Partial<Snapshot> = {}): Snapshot {
  return {
    cmp: 3500.5,
    day_change_abs: 42.25,
    day_change_pct: 1.22,
    as_of: "2026-08-03",
    market_cap: 1.2e13,
    cap_tier: "Large Cap",
    pe: 28.4,
    ptb: 12.1,
    book_value_per_share: 289.3,
    roe: 46.2,
    roce: 58.9,
    dividend_yield: 1.35,
    dividend_yield_available: true,
    ...overrides,
  };
}

export function makeAnnual(overrides: Partial<AnnualPeriod> = {}): AnnualPeriod {
  return {
    fiscal_year: "FY2025",
    reported_date: "2025-04-15",
    revenue: 2.4e12,
    net_profit: 4.8e11,
    eps: 132.4,
    roe: 46.2,
    roce: 58.9,
    debt_to_equity: 0.09,
    net_margin: 20.0,
    asset_turnover: 1.4,
    equity_multiplier: 1.6,
    operating_profit: 6.2e11,
    opm_pct: 25.8,
    total_assets: 5.0e12,
    total_liabilities: 2.0e12,
    total_equity: 3.0e12,
    total_debt: 1.0e12,
    cash: 4.0e11,
    total_current_assets: 1.5e12,
    total_current_liabilities: 8.0e11,
    total_inventory: 3.0e11,
    accounts_receivable: 2.0e11,
    accounts_payable: 2.5e11,
    net_ppe: 1.8e12,
    retained_earnings: 2.2e12,
    operating_cash_flow: 7.0e11,
    capital_expenditures: -3.0e11,
    fcf: 4.0e11,
    gross_profit: 1.2e12,
    cost_of_revenue: 1.2e12,
    depreciation_amortization: 1.5e11,
    interest_expense: 5.0e10,
    income_tax_expense: 1.8e11,
    income_before_tax: 6.6e11,
    ebitda: 7.7e11,
    shares_outstanding: 3.6e9,
    gross_margin: 50.0,
    ebitda_margin: 32.1,
    current_ratio: 1.88,
    quick_ratio: 1.5,
    inventory_days: 45.6,
    receivable_days: 30.4,
    payable_days: 38.0,
    cash_conversion_cycle: 38.0,
    fixed_asset_turnover: 1.33,
    interest_coverage: 12.4,
    net_debt_to_ebitda: 0.78,
    roa: 9.6,
    roic: 15.2,
    ocf_to_net_profit: 1.46,
    fcf_capex_intensity: 0.43,
    working_capital_days: 42.5,
    ...overrides,
  };
}

export function makeQuarterly(
  overrides: Partial<QuarterlyPeriod> = {},
): QuarterlyPeriod {
  return {
    quarter: "Q1 FY2026",
    reported_date: "2026-07-10",
    revenue: 6.3e11,
    net_profit: 1.25e11,
    eps: 34.5,
    operating_profit: 1.6e11,
    opm_pct: 25.4,
    ...overrides,
  };
}

export function makeFinancials(overrides: Partial<Financials> = {}): Financials {
  const annual = [
    makeAnnual({ fiscal_year: "FY2024" }),
    makeAnnual({ fiscal_year: "FY2025" }),
  ];
  const quarterly = [makeQuarterly()];
  return {
    annual,
    annual_periods_available: annual.length,
    quarterly,
    quarterly_periods_available: quarterly.length,
    basis_available: ["consolidated"],
    ...overrides,
  };
}

export function makeDuPont(overrides: Partial<DuPont> = {}): DuPont {
  // 10.0 x 1.5 x 2.0 = 30.0 — deliberately hand-checkable, matching the
  // backend's own reconciliation test case.
  return {
    fiscal_year: "FY2025",
    net_margin_pct: 10.0,
    asset_turnover: 1.5,
    equity_multiplier: 2.0,
    reported_roe: 30.0,
    computed_roe: 30.0,
    ...overrides,
  };
}

export function makeShareholdingPoint(
  overrides: Partial<ShareholdingPoint> = {},
): ShareholdingPoint {
  return {
    as_of_date: "2026-06-30",
    promoter_pct: 45.0,
    promoter_pledge_pct: 0.0,
    fii_pct: 22.0,
    dii_pct: 18.0,
    public_pct: 15.0,
    ...overrides,
  };
}

export function makeShareholding(
  overrides: Partial<Shareholding> = {},
): Shareholding {
  return {
    trend: [
      makeShareholdingPoint({ as_of_date: "2026-03-31" }),
      makeShareholdingPoint({ as_of_date: "2026-06-30" }),
    ],
    promoter_pledge_flagged: false,
    promoter_pledge_flag_threshold_pct: 10.0,
    ...overrides,
  };
}

export function makeValuationPoint(
  overrides: Partial<ValuationPoint> = {},
): ValuationPoint {
  return {
    date: "2026-06-30",
    pe: 28.4,
    // Always null upstream — no verified source. Kept null here so tests
    // exercise the same reality the app actually sees.
    ev_ebitda: null,
    ptb: 12.1,
    ...overrides,
  };
}

export function makeValuationHistory(): ValuationPoint[] {
  return [
    makeValuationPoint({ date: "2026-03-31", pe: 26.2, ptb: 11.4 }),
    makeValuationPoint({ date: "2026-06-30" }),
  ];
}

export function makeComputedValuationPoint(
  overrides: Partial<ComputedValuationPoint> = {},
): ComputedValuationPoint {
  return {
    date: "2026-01-15",
    computed_pe: 25.1,
    computed_ptb: 10.9,
    ...overrides,
  };
}

export function makeComputedValuationHistory(): ComputedValuationPoint[] {
  return [
    makeComputedValuationPoint({ date: "2025-08-11", computed_pe: 26.9, computed_ptb: 12.2 }),
    makeComputedValuationPoint({ date: "2026-01-15" }),
    makeComputedValuationPoint({ date: "2026-06-30", computed_pe: 22.0, computed_ptb: 10.1 }),
  ];
}

export function makeCorporateAction(
  overrides: Partial<CorporateAction> = {},
): CorporateAction {
  return {
    action_date: "2026-05-20",
    type: "Dividend",
    ratio_or_amount: "1200%",
    ...overrides,
  };
}

export function makeNewsArticle(overrides: Partial<NewsArticle> = {}): NewsArticle {
  return {
    published_at: "2026-07-15T09:30:00",
    title: "ZQ Test Industries reports Q1 results",
    summary: "Revenue rose year on year, according to the company's filing.",
    source_url: "https://example.com/zqtest-q1",
    source_name: "Example Wire",
    ...overrides,
  };
}

export function makePeer(overrides: Partial<Peer> = {}): Peer {
  return {
    symbol: "ZQPEER",
    name: "ZQ Peer Industries",
    market_cap: 8.4e12,
    pe: 24.1,
    ptb: 9.8,
    ...overrides,
  };
}

export function makePeerPercentile(
  overrides: Partial<PeerPercentile> = {},
): PeerPercentile {
  return {
    metric: "roe",
    display_name: "ROE",
    unit: "%",
    value: 22.5,
    peer_median: 15.0,
    percentile: 80,
    peer_count: 5,
    ...overrides,
  };
}

/** A historical row as IndianAPI ingestion actually leaves it. */
export function makeCloseOnlyPoint(
  overrides: Partial<PricePoint> = {},
): PricePoint {
  return {
    date: "2026-07-01",
    open: null,
    high: null,
    low: null,
    close: 100,
    volume: 1000,
    has_ohlc: false,
    ...overrides,
  };
}

/** A row after the Bhavcopy job has filled open/high/low. */
export function makeCandlePoint(overrides: Partial<PricePoint> = {}): PricePoint {
  return {
    date: "2026-07-03",
    open: 100,
    high: 105,
    low: 98,
    close: 102,
    volume: 2000,
    has_ohlc: true,
    ...overrides,
  };
}

export function makeIndicatorPoint(
  overrides: Partial<IndicatorPoint> = {},
): IndicatorPoint {
  return {
    date: "2026-07-03",
    sma_50: 100.5,
    sma_200: 98.2,
    rsi_14: 55.3,
    macd: 1.25,
    macd_signal: 0.98,
    ema_20: 101.2,
    ema_50: 100.8,
    ema_200: 97.5,
    bollinger_pct_b: 0.65,
    obv: 1250000,
    volatility_20d: 0.0234,
    volume_ratio: 1.15,
    ...overrides,
  };
}

export function makePriceSeries(overrides: Partial<PriceSeries> = {}): PriceSeries {
  const prices = [
    makeCloseOnlyPoint({ date: "2026-07-01", close: 100 }),
    makeCloseOnlyPoint({ date: "2026-07-02", close: 101 }),
    makeCandlePoint({ date: "2026-07-03" }),
  ];
  return {
    symbol: "ZQTEST",
    range: "1y",
    prices,
    indicators: [],
    corporate_actions: [],
    points: prices.length,
    ohlc_points: 1,
    ohlc_from: "2026-07-03",
    ohlc_complete: false,
    disclaimer: "Informational only.",
    ...overrides,
  };
}

export function makeCompany(
  overrides: Partial<CompanyDetail> = {},
): CompanyDetail {
  return {
    symbol: "ZQTEST",
    name: "ZQ Test Industries",
    sector: "Information Technology",
    industry: "Software Services",
    exchange_bse: "500000",
    exchange_nse: "ZQTEST",
    listing_date: "2001-04-01",
    disclaimer: "Informational only.",
    snapshot: makeSnapshot(),
    key_metrics: [
      { metric: "market_cap", display_name: "Market Cap", unit: "₹ cr", value: 1200000 },
      { metric: "pe", display_name: "P/E", unit: "x", value: 28.4 },
      { metric: "roe", display_name: "ROE", unit: "%", value: 46.2 },
      { metric: "roce", display_name: "ROCE", unit: "%", value: 58.9 },
    ],
    financials: makeFinancials(),
    dupont: makeDuPont(),
    shareholding: makeShareholding(),
    valuation_history: makeValuationHistory(),
    valuation_history_computed: makeComputedValuationHistory(),
    corporate_actions: [makeCorporateAction()],
    news: [makeNewsArticle()],
    peers: [makePeer()],
    peer_percentiles: [makePeerPercentile()],
    observations: [
      "ROCE above 20% in each of the last 3 financial years (2023-2024, 2024-2025, 2025-2026).",
    ],
    roce_observation_threshold_pct: 20,
    snapshot_extras: makeSnapshotExtras(),
    dividend_history: [makeDividendRecord()],
    announcements: [makeAnnouncement()],
    ...overrides,
  };
}

export function makeAnnouncement(
  overrides: Partial<AnnouncementRecord> = {},
): AnnouncementRecord {
  return {
    date: "2026-07-10",
    category: "Board Meeting",
    title: "Board meeting to consider Q1 FY2027 results",
    source_url: "https://example.com/ann/123",
    ...overrides,
  };
}

export function makeDividendRecord(
  overrides: Partial<DividendRecord> = {},
): DividendRecord {
  return {
    ex_date: "2026-05-20",
    amount_per_share: 12.0,
    dividend_type: "Final",
    ...overrides,
  };
}

export function makeSnapshotExtras(
  overrides: Partial<SnapshotExtras> = {},
): SnapshotExtras {
  return {
    piotroski_f_score: 7,
    altman_z_score: 4.2,
    graham_number: 2800,
    peg_ratio: 1.5,
    earnings_yield: 3.52,
    price_to_fcf: 22.5,
    fcf_yield: 4.44,
    payout_ratio: 35.0,
    net_net_ratio: null,
    high_52wk: 3800,
    low_52wk: 2900,
    high_52wk_distance: -7.89,
    revenue_cagr_1y: 12.5,
    revenue_cagr_3y: 15.2,
    revenue_cagr_5y: 18.1,
    net_profit_cagr_1y: 14.3,
    net_profit_cagr_3y: 16.8,
    net_profit_cagr_5y: 20.2,
    eps_cagr_1y: 13.1,
    eps_cagr_3y: 15.5,
    eps_cagr_5y: 19.0,
    revenue_growth_qoq: 3.2,
    revenue_growth_yoy: 12.5,
    net_profit_growth_qoq: 4.1,
    net_profit_growth_yoy: 14.3,
    eps_growth_qoq: 3.8,
    eps_growth_yoy: 13.1,
    gross_margin_change_1y: 1.5,
    ebitda_margin_change_1y: 0.8,
    net_margin_change_1y: 0.3,
    opm_pct_change_1y: 0.5,
    fii_pct_change: -0.5,
    dii_pct_change: 1.2,
    ...overrides,
  };
}
