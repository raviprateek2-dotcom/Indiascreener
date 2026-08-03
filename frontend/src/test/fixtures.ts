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
  AnnualPeriod,
  CompanyDetail,
  DuPont,
  Financials,
  QuarterlyPeriod,
  Shareholding,
  ShareholdingPoint,
  Snapshot,
} from "@/lib/types";

export function makeSnapshot(overrides: Partial<Snapshot> = {}): Snapshot {
  return {
    cmp: 3500.5,
    day_change_abs: 42.25,
    day_change_pct: 1.22,
    as_of: "2026-08-03",
    market_cap: 1.2e13,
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
    financials: makeFinancials(),
    dupont: makeDuPont(),
    shareholding: makeShareholding(),
    ...overrides,
  };
}
