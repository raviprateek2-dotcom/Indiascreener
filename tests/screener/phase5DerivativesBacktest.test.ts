import { describe, expect, it } from "vitest";
import { computeBlackScholesGreeks } from "../../src/screener/application/derivativesAndCommodities.js";
import {
  simulateSmaCrossover,
  type BacktestBar,
} from "../../src/screener/application/strategyBacktest.js";

function makeSineBars(count: number): BacktestBar[] {
  const bars: BacktestBar[] = [];
  const start = new Date("2025-01-01T00:00:00Z");
  for (let i = 0; i < count; i++) {
    const d = new Date(start.getTime() + i * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const close =
      Math.round((1000 + 80 * Math.sin(i / 6) + i * 0.8) * 100) / 100;
    bars.push({ date: d, open: close - 2, close });
  }
  return bars;
}

describe("Phase 5 Derivatives & Deterministic Backtesting (M11, M16)", () => {
  it("computes Black-Scholes Greeks satisfying call-put delta parity", () => {
    const ce = computeBlackScholesGreeks({
      spot: 24550,
      strike: 24500,
      timeYears: 7 / 365,
      rate: 0.065,
      ivDecimal: 0.14,
      optionType: "CE",
    });
    const pe = computeBlackScholesGreeks({
      spot: 24550,
      strike: 24500,
      timeYears: 7 / 365,
      rate: 0.065,
      ivDecimal: 0.14,
      optionType: "PE",
    });
    expect(ce.delta).toBeGreaterThan(0.5);
    expect(pe.delta).toBeLessThan(0);
    expect(ce.delta - pe.delta).toBeCloseTo(1, 3);
    expect(ce.gamma).toBeCloseTo(pe.gamma, 5);
  });

  it("runs deterministic, look-ahead-free SMA crossover backtest and handles unsupported periods", () => {
    const bars = makeSineBars(90);
    const run1 = simulateSmaCrossover("TCS", bars, {
      fastPeriod: 5,
      slowPeriod: 15,
      costBpsRoundTrip: 20,
    });
    const run2 = simulateSmaCrossover("TCS", bars, {
      fastPeriod: 5,
      slowPeriod: 15,
      costBpsRoundTrip: 20,
    });

    expect(run1.status).toBe("COMPLETED");
    expect(run1.tradeCount).toBeGreaterThan(0);
    expect(run1.finalCapitalInr).toBe(run2.finalCapitalInr);
    expect(run1.trades).toEqual(run2.trades);
    expect(run1.assumptions.lookAheadFree).toBe(true);

    // Mutating future bars after bar 50 must not alter trades completed on or before bar 50
    const prefixBars = bars.slice(0, 50);
    const prefixRun = simulateSmaCrossover("TCS", prefixBars, {
      fastPeriod: 5,
      slowPeriod: 15,
      costBpsRoundTrip: 20,
    });
    const cutoffDate = prefixBars[49]!.date;
    expect(run1.trades.filter((t) => t.exitDate < cutoffDate)).toEqual(
      prefixRun.trades.filter((t) => t.exitDate < cutoffDate),
    );

    // Unsupported short period
    const shortRun = simulateSmaCrossover("TCS", bars.slice(0, 10), {
      fastPeriod: 5,
      slowPeriod: 15,
    });
    expect(shortRun.status).toBe("UNSUPPORTED_PERIOD");
    expect(shortRun.trades).toHaveLength(0);
  });
});
