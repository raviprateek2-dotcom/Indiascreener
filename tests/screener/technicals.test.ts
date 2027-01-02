import { describe, it, expect } from "vitest";
import {
  computeTechnicalSummary,
  computeCompositeScorecard,
  computeGrowthRates,
  type EodBarInput,
} from "../../src/screener/analytics/technicals.js";

function buildUptrendBars(count: number, startPrice = 500): EodBarInput[] {
  const bars: EodBarInput[] = [];
  const start = new Date("2025-01-01T00:00:00Z");
  for (let i = 0; i < count; i++) {
    const d = new Date(start.getTime() + i * 86_400_000);
    const close = startPrice + i * 1.5;
    bars.push({
      date: d.toISOString().slice(0, 10),
      open: close - 1,
      high: close + 2,
      low: close - 2,
      close,
      volume: 100000 + i * 100,
    });
  }
  return bars;
}

describe("technicals, scorecard & growth analytics", () => {
  it("computes RSI, MACD, SMA50, SMA200, pivots and bullish gauges on 220-bar uptrend", () => {
    const bars = buildUptrendBars(220);
    const res = computeTechnicalSummary(bars);

    expect(res.sessionCount).toBe(220);
    expect(res.latestClose).toBeCloseTo(500 + 219 * 1.5, 2);
    expect(res.keyReadings.rsi14.value).toBe(100);
    expect(res.keyReadings.macd.value).toBeGreaterThan(0);
    expect(res.keyReadings.sma50.value).not.toBeNull();
    expect(res.keyReadings.sma200.value).not.toBeNull();
    expect(res.movingAverages.bullish).toBe(7);
    expect(res.overall.verdict).toMatch(/Bullish/);
    expect(res.pivots).not.toBeNull();
  });

  it("returns null SMA200 and Unavailable signal when fewer than 200 bars exist", () => {
    const bars = buildUptrendBars(60);
    const res = computeTechnicalSummary(bars);

    expect(res.keyReadings.sma50.value).not.toBeNull();
    expect(res.keyReadings.sma200.value).toBeNull();
    expect(res.keyReadings.sma200.signal).toBe("Unavailable");
  });

  function verifiedShareholding(
    quarter_end: string,
    promoter_holding: string,
    promoter_pledged: string,
    fii_holding: string,
    dii_holding: string,
  ) {
    const entries = {
      PROMOTER_TOTAL: promoter_holding,
      PROMOTER_PLEDGED_PCT_OF_PROMOTER: promoter_pledged,
      FII: fii_holding,
      DII: dii_holding,
    };
    return {
      quarter_end,
      promoter_holding,
      promoter_pledged,
      fii_holding,
      dii_holding,
      ownership_evidence: Object.fromEntries(
        Object.entries(entries).map(([k, holding_percent]) => [
          k,
          {
            holding_percent,
            period_end: quarter_end,
            source: "ISSUER_SHP_XBRL",
            security_isin: "TEST-ISIN",
          },
        ]),
      ),
    };
  }

  it("computes deterministic Composite Scorecard & lender-aware Growth Rates", () => {
    const bars = buildUptrendBars(220);
    const tech = computeTechnicalSummary(bars);

    const scorecard = computeCompositeScorecard({
      ttmRatios: {
        roe: "16.5",
        roce: null,
        opm_percent: "22",
        pe_ratio: "12.5",
        price_to_book: "1.6",
        dividend_yield: "1.5",
        sales_growth_3yr: "14",
        sales_growth_5yr: "13",
        profit_growth_3yr: "18",
        profit_growth_5yr: "24",
        interest_coverage: "3.5",
      },
      shareholding: [
        verifiedShareholding("2026-09-30", "56.9", "0", "11.2", "26.1"),
        verifiedShareholding("2026-06-30", "56.9", "0", "10.9", "26.0"),
      ],
      forensicScorecard: { piotroskiFScore: 7 },
      technicals: tech,
      isFinancialSector: true,
      asOf: "2026-11-27",
    });

    expect(scorecard.overallScore).toBeGreaterThan(50);
    expect(scorecard.dataConfidence).toBeGreaterThan(70);
    expect(scorecard.categories).toHaveLength(6);

    const growth = computeGrowthRates({
      annualStatements: [
        {
          period_end: "2021-03-31",
          sales: 1000,
          net_profit: 100,
          cf_operating: 200,
        },
        {
          period_end: "2022-03-31",
          sales: 1100,
          net_profit: 120,
          cf_operating: -50,
        },
        {
          period_end: "2023-03-31",
          sales: 1210,
          net_profit: 144,
          cf_operating: 300,
        },
        {
          period_end: "2024-03-31",
          sales: 1331,
          net_profit: 172.8,
          cf_operating: 150,
        },
        {
          period_end: "2025-03-31",
          sales: 1464.1,
          net_profit: 207.36,
          cf_operating: 400,
        },
        {
          period_end: "2026-03-31",
          sales: 1610.51,
          net_profit: 248.83,
          cf_operating: 500,
        },
      ],
      quarterlyStatements: [],
      isFinancialSector: true,
    });

    expect(growth.revenue.cagr5Y).toBeCloseTo(10, 1);
    expect(growth.netProfit.cagr5Y).toBeCloseTo(20, 1);
    expect(growth.operatingCashFlow.status).toBe("not_meaningful_lender");
    expect(growth.operatingCashFlow.cagr5Y).toBeNull();
  });

  it("distinguishes adjusted vs raw unadjusted price series across a 1:2 stock split", () => {
    const rawBars = buildUptrendBars(60, 1000).map((b, idx) =>
      idx >= 30
        ? {
            ...b,
            open: Number(b.open ?? b.close) / 2,
            high: Number(b.high ?? b.close) / 2,
            low: Number(b.low ?? b.close) / 2,
            close: Number(b.close ?? 0) / 2,
          }
        : b,
    );
    const adjustedBars = buildUptrendBars(60, 500);

    const rawTech = computeTechnicalSummary(rawBars);
    const adjTech = computeTechnicalSummary(adjustedBars);

    expect(adjTech.keyReadings.rsi14.value).toBe(100);
    expect(rawTech.keyReadings.rsi14.value).toBeLessThan(80);
    expect(adjTech.keyReadings.sma50.value).not.toBeNull();
  });
});
