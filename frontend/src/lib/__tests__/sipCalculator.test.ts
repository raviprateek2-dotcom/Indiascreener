import { describe, expect, it } from "vitest";
import {
  buildGrowthSeries,
  lumpsumFutureValue,
  sipFutureValue,
  stepUpSipFutureValue,
  inflationAdjustedValue,
} from "../sipCalculator";

describe("lumpsumFutureValue", () => {
  it("matches a hand-computed compound interest figure", () => {
    // 1,00,000 at 10% for 5 years: 100000 * 1.1^5 = 161051
    expect(lumpsumFutureValue(100_000, 10, 5)).toBeCloseTo(161_051, 0);
  });

  it("returns the principal unchanged at 0% and 0 years", () => {
    expect(lumpsumFutureValue(50_000, 0, 0)).toBe(50_000);
  });
});

describe("sipFutureValue", () => {
  it("matches the commonly-cited reference figure for ₹10,000/month at 12% for 10 years", () => {
    // The standard worked example every Indian SIP calculator uses for
    // exactly these inputs -- real invested total is 12,00,000.
    expect(sipFutureValue(10_000, 12, 10)).toBeCloseTo(23_23_391, -1);
  });

  it("degenerates to a plain sum at 0% (no growth, just contributions)", () => {
    expect(sipFutureValue(5_000, 0, 2)).toBe(5_000 * 24);
  });

  it("returns 0 for a non-positive duration", () => {
    expect(sipFutureValue(5_000, 10, 0)).toBe(0);
  });
});

describe("buildGrowthSeries", () => {
  it("starts at year 0 with nothing invested yet", () => {
    const series = buildGrowthSeries("sip", 5_000, 12, 3);
    expect(series[0]).toEqual({ year: 0, invested: 0, projectedValue: 0 });
  });

  it("tracks real cumulative contributions separately from projected value (SIP)", () => {
    const series = buildGrowthSeries("sip", 10_000, 12, 10);
    const last = series[series.length - 1];
    expect(last.year).toBe(10);
    expect(last.invested).toBe(10_000 * 12 * 10); // 12,00,000 actually paid in
    expect(last.projectedValue).toBeGreaterThan(last.invested); // growth from the chosen rate
    expect(last.projectedValue).toBeCloseTo(23_23_391, -1);
  });

  it("keeps invested constant across years for lumpsum (paid once, not monthly)", () => {
    const series = buildGrowthSeries("lumpsum", 100_000, 10, 5);
    expect(series.every((p) => p.invested === 100_000)).toBe(true);
    expect(series[5].projectedValue).toBeCloseTo(161_051, 0);
  });

  it("produces exactly years+1 points, one per year including year 0", () => {
    expect(buildGrowthSeries("sip", 1_000, 10, 7)).toHaveLength(8);
  });
});

describe("stepUpSipFutureValue", () => {
  it("calculates step-up SIP with 10% annual increase correctly", () => {
    const result = stepUpSipFutureValue(10_000, 12, 10, 10);
    expect(result.totalInvested).toBeGreaterThan(12_00_000);
    expect(result.futureValue).toBeGreaterThan(23_23_391);
    expect(result.growthSeries).toHaveLength(11);
  });

  it("matches standard SIP when annualStepUpPct is 0", () => {
    const stepUp = stepUpSipFutureValue(10_000, 12, 10, 0);
    const standardFv = sipFutureValue(10_000, 12, 10);
    expect(stepUp.totalInvested).toBe(12_00_000);
    expect(stepUp.futureValue).toBeCloseTo(standardFv, -1);
  });
});

describe("inflationAdjustedValue", () => {
  it("adjusts future value downwards given positive inflation rate", () => {
    const fv = 1_000_000;
    const realVal = inflationAdjustedValue(fv, 6, 10);
    expect(realVal).toBeLessThan(fv);
    // 1,000,000 / (1.06^10) ≈ 558,395
    expect(realVal).toBeCloseTo(558_395, -2);
  });

  it("returns future value unchanged when inflation is 0", () => {
    expect(inflationAdjustedValue(500_000, 0, 5)).toBe(500_000);
  });
});

