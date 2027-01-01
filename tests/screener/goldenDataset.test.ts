import { describe, it, expect } from "vitest";
import { GOLDEN_DATASET } from "../../src/screener/ingestion/goldenDataset.js";
import {
  calculateFinancialRatios,
  calculatePiotroskiScore,
  adjustValueForCorporateActions,
} from "../../src/screener/analytics/ratios.js";
import {
  generateProsAndCons,
  SEBI_DISCLAIMER,
} from "../../src/screener/analytics/prosCons.js";
import { ExactDecimal } from "../../src/screener/domain/decimal.js";
import {
  CsvJsonFeedAdapter,
  LocalDeterministicAdapter,
} from "../../src/screener/ingestion/marketAdapter.js";

function registerGoldenDatasetRatiosCases1() {
  it("verifies TCS FY24 audited financial ratios match hand-calculated benchmark values", () => {
    const tcsData = GOLDEN_DATASET.find((d) => d.company.symbol === "TCS")!;
    expect(tcsData).toBeDefined();

    const latestAnnual = tcsData.annuals.find((a) => a.fiscalYear === 2024)!;
    const annual3YrAgo = tcsData.annuals.find((a) => a.fiscalYear === 2021)!;
    const annual5YrAgo = tcsData.annuals.find((a) => a.fiscalYear === 2018)!;

    // Convert to row types
    const ratios = calculateFinancialRatios({
      currentPrice: tcsData.company.currentPrice.toString(),
      sharesOutstanding: tcsData.company.sharesOutstanding.toString(),
      marketCap: tcsData.company.marketCap.toString(),
      latestAnnual: {
        companyId: 1,
        statementType: "annual",
        reportingType: "consolidated",
        fiscalYear: 2024,
        periodEnd: latestAnnual.periodEnd,
        periodName: latestAnnual.periodName,
        sales: latestAnnual.sales.toString(),
        expenses: latestAnnual.expenses.toString(),
        operatingProfit: latestAnnual.operatingProfit.toString(),
        opmPercent: latestAnnual.opmPercent.toString(),
        profitBeforeTax: latestAnnual.profitBeforeTax.toString(),
        netProfit: latestAnnual.netProfit.toString(),
        eps: latestAnnual.eps.toString(),
        equityCapital: latestAnnual.equityCapital.toString(),
        reserves: latestAnnual.reserves.toString(),
        borrowings: latestAnnual.borrowings.toString(),
        depreciation: latestAnnual.depreciation.toString(),
        source: "BSE_XBRL",
        isRestated: false,
      },
      annual3YrAgo: {
        companyId: 1,
        statementType: "annual",
        reportingType: "consolidated",
        fiscalYear: 2021,
        periodEnd: annual3YrAgo.periodEnd,
        periodName: annual3YrAgo.periodName,
        sales: annual3YrAgo.sales.toString(),
        expenses: annual3YrAgo.expenses.toString(),
        operatingProfit: annual3YrAgo.operatingProfit.toString(),
        opmPercent: annual3YrAgo.opmPercent.toString(),
        profitBeforeTax: annual3YrAgo.profitBeforeTax.toString(),
        netProfit: annual3YrAgo.netProfit.toString(),
        eps: annual3YrAgo.eps.toString(),
        source: "BSE_XBRL",
        isRestated: false,
      },
      annual5YrAgo: {
        companyId: 1,
        statementType: "annual",
        reportingType: "consolidated",
        fiscalYear: 2018,
        periodEnd: annual5YrAgo.periodEnd,
        periodName: annual5YrAgo.periodName,
        sales: annual5YrAgo.sales.toString(),
        expenses: annual5YrAgo.expenses.toString(),
        operatingProfit: annual5YrAgo.operatingProfit.toString(),
        opmPercent: annual5YrAgo.opmPercent.toString(),
        profitBeforeTax: annual5YrAgo.profitBeforeTax.toString(),
        netProfit: annual5YrAgo.netProfit.toString(),
        eps: annual5YrAgo.eps.toString(),
        source: "BSE_XBRL",
        isRestated: false,
      },
    });

    // Net Worth = 362 + 90127 = 90489
    // Book value per share = 90489 / 361.80 = 250.11
    expect(ratios.bookValue).toBe("250.11");

    // ROCE = EBIT / Capital Employed * 100 = (64366 - 5122) / (90489 + 0) * 100 = 59244 / 90489 * 100 = 65.47%
    expect(ratios.roce).toBe("65.47");

    // ROE = Net Profit / Net Worth * 100 = 46098 / 90489 * 100 = 50.94%
    expect(ratios.roe).toBe("50.94");

    // Debt to Equity = 0 / 90489 = 0.00
    expect(ratios.debtToEquity).toBe("0.00");

    // Sales 3Yr CAGR: (240893 / 164177) ^ (1/3) - 1 = 13.63%
    expect(ratios.salesGrowth3Yr).toBe("13.63");
  });
}

function registerGoldenDatasetRatiosCases2() {
  it("calculates Piotroski F-Score for fundamentally strong bluechip", () => {
    const tcsData = GOLDEN_DATASET.find((d) => d.company.symbol === "TCS")!;
    const cur = tcsData.annuals.find((a) => a.fiscalYear === 2024)!;
    const prev = tcsData.annuals.find((a) => a.fiscalYear === 2023)!;

    const score = calculatePiotroskiScore(
      {
        companyId: 1,
        statementType: "annual",
        reportingType: "consolidated",
        fiscalYear: 2024,
        periodEnd: cur.periodEnd,
        periodName: cur.periodName,
        sales: cur.sales.toString(),
        expenses: cur.expenses.toString(),
        operatingProfit: cur.operatingProfit.toString(),
        opmPercent: cur.opmPercent.toString(),
        profitBeforeTax: cur.profitBeforeTax.toString(),
        netProfit: cur.netProfit.toString(),
        eps: cur.eps.toString(),
        totalAssets: cur.totalAssets.toString(),
        cfOperating: cur.cfOperating.toString(),
        borrowings: cur.borrowings.toString(),
        equityCapital: cur.equityCapital.toString(),
        source: "BSE_XBRL",
        isRestated: false,
      },
      {
        companyId: 1,
        statementType: "annual",
        reportingType: "consolidated",
        fiscalYear: 2023,
        periodEnd: prev.periodEnd,
        periodName: prev.periodName,
        sales: prev.sales.toString(),
        expenses: prev.expenses.toString(),
        operatingProfit: prev.operatingProfit.toString(),
        opmPercent: prev.opmPercent.toString(),
        profitBeforeTax: prev.profitBeforeTax.toString(),
        netProfit: prev.netProfit.toString(),
        eps: prev.eps.toString(),
        totalAssets: prev.totalAssets.toString(),
        cfOperating: prev.cfOperating.toString(),
        borrowings: prev.borrowings.toString(),
        equityCapital: prev.equityCapital.toString(),
        source: "BSE_XBRL",
        isRestated: false,
      },
    );

    expect(score).toBeGreaterThanOrEqual(7); // High quality score
  });

  it("generates SEBI-compliant automated Pros & Cons with non-advisory disclaimer", () => {
    const analysis = generateProsAndCons({
      debtToEquity: 0.0,
      profitGrowth5Yr: 18.5,
      salesGrowth5Yr: 12.4,
      roe: 35.0,
      roce: 42.0,
      priceToBook: 8.5,
      dividendPayout: 75.0,
      promoterHolding: 71.8,
    });

    expect(analysis.pros).toContain("Company is almost debt free.");
    expect(analysis.pros).toContain(
      "Company has delivered good profit growth of 18.5% CAGR over last 5 years.",
    );
    expect(analysis.cons).toContain(
      "Stock is trading at 8.50 times its book value.",
    );
    expect(analysis.sebiDisclaimer).toContain(
      "SEBI (Research Analysts) Regulations, 2014",
    );
  });

  it("handles negative denominators and zero divisions gracefully without exceptions", () => {
    // Negative equity: ROE must be null, not negative or Infinity
    const roe = ExactDecimal.safePercentage("500", "-2000", true);
    expect(roe).toBeNull();

    // Zero sales: Margin must be null
    const margin = ExactDecimal.safePercentage("100", "0", true);
    expect(margin).toBeNull();

    // Negative initial value in CAGR: must safely return null
    const cagr = ExactDecimal.safeCAGR("-100", "200", 3);
    expect(cagr).toBeNull();
  });

  it("adjusts historical EPS and price series accurately for splits and bonuses using ExactDecimal", () => {
    const actions = [
      {
        actionType: "BONUS",
        exDate: "2018-05-31",
        adjustmentFactor: "0.500000",
      },
      {
        actionType: "SPLIT",
        exDate: "2022-09-15",
        adjustmentFactor: "0.200000",
      },
      {
        actionType: "DIVIDEND",
        exDate: "2024-01-10",
        adjustmentFactor: "0.980000",
      },
    ];

    // Pre-2018 record gets both BONUS (0.5) and SPLIT (0.2) -> factor 0.1, ignores DIVIDEND
    expect(
      adjustValueForCorporateActions("1000.00", "2017-03-31", actions),
    ).toBe("100.00");
    // Post-2018, pre-2022 record gets only SPLIT (0.2)
    expect(
      adjustValueForCorporateActions("500.00", "2020-03-31", actions),
    ).toBe("100.00");
    // Post-2022 record is unchanged
    expect(
      adjustValueForCorporateActions("125.50", "2023-03-31", actions),
    ).toBe("125.50");
    // Null input returns null safely
    expect(
      adjustValueForCorporateActions(null, "2020-03-31", actions),
    ).toBeNull();
  });
}

describe("Golden Dataset Ratios & Exact Decimal Precision Tests", () => {
  registerGoldenDatasetRatiosCases1();
  registerGoldenDatasetRatiosCases2();
});

describe("Multi-Year Valuation & Market Adapter Validation", () => {
  it("validates EV/EBITDA, P/E, 5Y CAGR and rejects malformed ticks in CsvJsonFeedAdapter", async () => {
    const tcsData = GOLDEN_DATASET.find((d) => d.company.symbol === "TCS")!;
    const latestAnnual = tcsData.annuals.find((a) => a.fiscalYear === 2024)!;
    const annual5YrAgo = tcsData.annuals.find((a) => a.fiscalYear === 2018)!;

    const ratios = calculateFinancialRatios({
      currentPrice: tcsData.company.currentPrice.toString(),
      sharesOutstanding: tcsData.company.sharesOutstanding.toString(),
      marketCap: tcsData.company.marketCap.toString(),
      latestAnnual: {
        companyId: 1,
        statementType: "annual",
        reportingType: "consolidated",
        fiscalYear: 2024,
        periodEnd: latestAnnual.periodEnd,
        periodName: latestAnnual.periodName,
        sales: latestAnnual.sales.toString(),
        expenses: latestAnnual.expenses.toString(),
        operatingProfit: latestAnnual.operatingProfit.toString(),
        opmPercent: latestAnnual.opmPercent.toString(),
        profitBeforeTax: latestAnnual.profitBeforeTax.toString(),
        netProfit: latestAnnual.netProfit.toString(),
        eps: latestAnnual.eps.toString(),
        equityCapital: latestAnnual.equityCapital.toString(),
        reserves: latestAnnual.reserves.toString(),
        borrowings: latestAnnual.borrowings.toString(),
        depreciation: latestAnnual.depreciation.toString(),
        source: "BSE_XBRL",
        isRestated: false,
      },
      annual5YrAgo: {
        companyId: 1,
        statementType: "annual",
        reportingType: "consolidated",
        fiscalYear: 2018,
        periodEnd: annual5YrAgo.periodEnd,
        periodName: annual5YrAgo.periodName,
        sales: annual5YrAgo.sales.toString(),
        expenses: annual5YrAgo.expenses.toString(),
        operatingProfit: annual5YrAgo.operatingProfit.toString(),
        opmPercent: annual5YrAgo.opmPercent.toString(),
        profitBeforeTax: annual5YrAgo.profitBeforeTax.toString(),
        netProfit: annual5YrAgo.netProfit.toString(),
        eps: annual5YrAgo.eps.toString(),
        source: "BSE_XBRL",
        isRestated: false,
      },
    });

    expect(Number(ratios.peRatio)).toBeGreaterThan(20);
    expect(Number(ratios.evToEbitda)).toBeGreaterThan(15);
    expect(ratios.salesGrowth5Yr).toBeDefined();

    const local = new LocalDeterministicAdapter();
    expect(local.isConfigured()).toBe(true);
    const localTicks = await local.fetchDailyTicks(["TCS", "INFY"]);
    expect(localTicks.length).toBe(2);

    const feed = new CsvJsonFeedAdapter([
      {
        symbol: "tcs",
        priceDeltaPercent: 1.25,
        volume: 2000000,
        deliveryPercent: 52.4,
        tradeDate: "2026-12-24",
        exactOpen: 100,
        exactHigh: 103,
        exactLow: 99,
        exactClose: 101.25,
      },
    ]);
    const parsed = await feed.fetchDailyTicks(["TCS"]);
    expect(parsed[0]?.symbol).toBe("TCS");

    expect(() =>
      CsvJsonFeedAdapter.validateTick({
        symbol: "BAD$SYM",
        priceDeltaPercent: 1,
        volume: 10,
        deliveryPercent: 50,
      }),
    ).toThrow();
    expect(() =>
      CsvJsonFeedAdapter.validateTick({
        symbol: "TCS",
        priceDeltaPercent: 99,
        volume: 10,
        deliveryPercent: 50,
      }),
    ).toThrow();
  });
});
