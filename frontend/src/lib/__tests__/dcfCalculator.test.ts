import { describe, expect, it } from "vitest";
import {
  calculateDcf,
  calculateImpliedGrowthRate,
  calculateGrahamNumber,
  calculateLynchFairValue,
  calculateSensitivityMatrix,
} from "../dcfCalculator";

describe("calculateDcf", () => {
  it("calculates 2-stage DCF intrinsic value correctly for a sample firm", () => {
    const inputs = {
      freeCashFlowCr: 1000,
      growthRatePct: 15,
      forecastYears: 5,
      terminalGrowthPct: 4,
      discountRatePct: 12,
      cashAndEquivCr: 500,
      totalDebtCr: 200,
      sharesOutstandingCr: 10,
    };

    const res = calculateDcf(inputs);
    expect(res.fairValuePerShare).toBeGreaterThan(0);
    expect(res.enterpriseValueCr).toBeGreaterThan(res.pvForecastCashFlowsCr);
    expect(res.yearlyCashFlows).toHaveLength(5);
  });

  it("throws an error when discount rate is less than or equal to terminal growth", () => {
    const inputs = {
      freeCashFlowCr: 1000,
      growthRatePct: 15,
      forecastYears: 5,
      terminalGrowthPct: 12,
      discountRatePct: 10,
      cashAndEquivCr: 0,
      totalDebtCr: 0,
      sharesOutstandingCr: 10,
    };

    expect(() => calculateDcf(inputs)).toThrowError();
  });
});

describe("calculateImpliedGrowthRate", () => {
  it("recovers the growth rate that matches target price", () => {
    const base = {
      freeCashFlowCr: 1000,
      forecastYears: 5,
      terminalGrowthPct: 4,
      discountRatePct: 12,
      cashAndEquivCr: 500,
      totalDebtCr: 200,
      sharesOutstandingCr: 10,
    };

    const forwardRes = calculateDcf({ ...base, growthRatePct: 18.5 });
    const impliedG = calculateImpliedGrowthRate(forwardRes.fairValuePerShare, base);
    expect(impliedG).toBeCloseTo(18.5, 0);
  });
});

describe("calculateGrahamNumber", () => {
  it("computes Graham Number for profitable firm with positive BVPS", () => {
    // sqrt(22.5 * 50 * 200) = sqrt(225,000) = 474.34
    const gn = calculateGrahamNumber(50, 200);
    expect(gn).toBeCloseTo(474.34, 1);
  });

  it("returns null when EPS or BVPS is non-positive", () => {
    expect(calculateGrahamNumber(-10, 100)).toBeNull();
    expect(calculateGrahamNumber(50, -20)).toBeNull();
  });
});

describe("calculateLynchFairValue", () => {
  it("computes Peter Lynch Fair Value with growth cap", () => {
    // EPS 40 * Growth 15 = 600
    expect(calculateLynchFairValue(40, 15)).toBe(600);
    // Growth rate capped at 25% max
    expect(calculateLynchFairValue(40, 35)).toBe(1000);
  });

  it("returns null for non-positive EPS", () => {
    expect(calculateLynchFairValue(-5, 15)).toBeNull();
  });
});

describe("calculateSensitivityMatrix", () => {
  const baseInputs = {
    freeCashFlowCr: 1000,
    growthRatePct: 15,
    forecastYears: 5,
    terminalGrowthPct: 4,
    discountRatePct: 12,
    cashAndEquivCr: 500,
    totalDebtCr: 200,
    sharesOutstandingCr: 10,
  };

  it("produces a 2D grid of correct dimensions", () => {
    const rates = [10, 12, 14];
    const growths = [3, 5];
    const matrix = calculateSensitivityMatrix(baseInputs, 1300, rates, growths);

    expect(matrix).toHaveLength(3); // 3 discount rates
    expect(matrix[0]).toHaveLength(2); // 2 terminal growths each
  });

  it("returns zero fair value when discount rate <= terminal growth", () => {
    const matrix = calculateSensitivityMatrix(baseInputs, 1300, [5], [5]);
    expect(matrix[0][0].fairValuePerShare).toBe(0);
    expect(matrix[0][0].marginOfSafetyPct).toBe(-100);
  });

  it("reports positive margin of safety when fair value exceeds CMP", () => {
    const matrix = calculateSensitivityMatrix(baseInputs, 100, [12], [4]);
    const cell = matrix[0][0];
    expect(cell.fairValuePerShare).toBeGreaterThan(100);
    expect(cell.marginOfSafetyPct).toBeGreaterThan(0);
  });

  it("reports negative margin of safety when CMP exceeds fair value", () => {
    const matrix = calculateSensitivityMatrix(baseInputs, 999999, [14], [3]);
    const cell = matrix[0][0];
    expect(cell.marginOfSafetyPct).toBeLessThan(0);
  });

  it("uses default 5x5 grid when no custom rates provided", () => {
    const matrix = calculateSensitivityMatrix(baseInputs, 1300);
    expect(matrix).toHaveLength(5);
    expect(matrix[0]).toHaveLength(5);
  });
});
