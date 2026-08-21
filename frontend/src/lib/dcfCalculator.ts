/**
 * Discounted Cash Flow (DCF), Reverse DCF & Fair Value Formulas
 *
 * All formulas are standard quantitative valuation arithmetic:
 * - 2-Stage DCF with explicit forecast period + Gordon Growth Terminal Value.
 * - Reverse DCF: Binary search for the market-implied FCF growth rate.
 * - Graham Number: sqrt(22.5 * EPS * BVPS).
 * - Peter Lynch Fair Value: EPS * Growth Rate (capped at 25%).
 */

export interface DcfInputs {
  freeCashFlowCr: number;      // Base year Free Cash Flow in ₹ Crores
  growthRatePct: number;       // Stage 1 annual FCF growth rate (%)
  forecastYears: number;       // Stage 1 forecast horizon (typically 5 or 10 years)
  terminalGrowthPct: number;   // Perpetual terminal growth rate (%) (typically 3-5%)
  discountRatePct: number;     // WACC / Required Rate of Return (%) (typically 10-14%)
  cashAndEquivCr: number;      // Cash & liquid equivalents (₹ Cr)
  totalDebtCr: number;         // Total debt / borrowings (₹ Cr)
  sharesOutstandingCr: number; // Diluted shares count in Crores
}

export interface DcfResult {
  pvForecastCashFlowsCr: number;
  terminalValueCr: number;
  pvTerminalValueCr: number;
  enterpriseValueCr: number;
  equityValueCr: number;
  fairValuePerShare: number;
  yearlyCashFlows: { year: number; fcfCr: number; pvCr: number }[];
}

/**
 * Calculates 2-Stage DCF Intrinsic Value per share.
 */
export function calculateDcf(inputs: DcfInputs): DcfResult {
  const {
    freeCashFlowCr,
    growthRatePct,
    forecastYears,
    terminalGrowthPct,
    discountRatePct,
    cashAndEquivCr,
    totalDebtCr,
    sharesOutstandingCr,
  } = inputs;

  const r = discountRatePct / 100;
  const g = growthRatePct / 100;
  const gT = terminalGrowthPct / 100;

  if (r <= gT) {
    throw new Error("Discount rate (WACC) must be strictly greater than terminal growth rate.");
  }

  const yearlyCashFlows: { year: number; fcfCr: number; pvCr: number }[] = [];
  let pvForecastSum = 0;
  let currentFcf = freeCashFlowCr;

  for (let year = 1; year <= forecastYears; year++) {
    currentFcf = currentFcf * (1 + g);
    const pv = currentFcf / Math.pow(1 + r, year);
    pvForecastSum += pv;
    yearlyCashFlows.push({
      year,
      fcfCr: Math.round(currentFcf * 100) / 100,
      pvCr: Math.round(pv * 100) / 100,
    });
  }

  // Terminal Value = FCF_N * (1 + gT) / (r - gT)
  const finalYearFcf = currentFcf;
  const terminalValue = (finalYearFcf * (1 + gT)) / (r - gT);
  const pvTerminalValue = terminalValue / Math.pow(1 + r, forecastYears);

  const enterpriseValue = pvForecastSum + pvTerminalValue;
  const equityValue = enterpriseValue + cashAndEquivCr - totalDebtCr;
  const fairValuePerShare = sharesOutstandingCr > 0 ? equityValue / sharesOutstandingCr : 0;

  return {
    pvForecastCashFlowsCr: Math.round(pvForecastSum * 100) / 100,
    terminalValueCr: Math.round(terminalValue * 100) / 100,
    pvTerminalValueCr: Math.round(pvTerminalValue * 100) / 100,
    enterpriseValueCr: Math.round(enterpriseValue * 100) / 100,
    equityValueCr: Math.round(equityValue * 100) / 100,
    fairValuePerShare: Math.round(fairValuePerShare * 100) / 100,
    yearlyCashFlows,
  };
}

/**
 * Reverse DCF: Solves for the implied growth rate priced in by current stock price.
 */
export function calculateImpliedGrowthRate(
  targetPrice: number,
  baseInputs: Omit<DcfInputs, "growthRatePct">,
): number {
  if (targetPrice <= 0 || baseInputs.freeCashFlowCr <= 0 || baseInputs.sharesOutstandingCr <= 0) {
    return 0;
  }

  let low = -50.0;
  let high = 100.0;
  let bestG = 0;

  // Binary search for growth rate that matches target price within 0.05
  for (let iter = 0; iter < 40; iter++) {
    const mid = (low + high) / 2;
    try {
      const res = calculateDcf({ ...baseInputs, growthRatePct: mid });
      if (Math.abs(res.fairValuePerShare - targetPrice) < 0.05) {
        return Math.round(mid * 10) / 10;
      }
      if (res.fairValuePerShare < targetPrice) {
        low = mid;
      } else {
        high = mid;
      }
      bestG = mid;
    } catch {
      high = mid;
    }
  }

  return Math.round(bestG * 10) / 10;
}

/**
 * Benjamin Graham Number: sqrt(22.5 * EPS * BVPS)
 */
export function calculateGrahamNumber(eps: number, bookValuePerShare: number): number | null {
  if (eps <= 0 || bookValuePerShare <= 0) return null;
  return Math.round(Math.sqrt(22.5 * eps * bookValuePerShare) * 100) / 100;
}

/**
 * Peter Lynch Fair Value: EPS * min(25, max(5, Growth Rate %))
 */
export function calculateLynchFairValue(eps: number, growthRatePct: number): number | null {
  if (eps <= 0) return null;
  const cappedGrowth = Math.min(25, Math.max(5, growthRatePct));
  return Math.round(eps * cappedGrowth * 100) / 100;
}

export interface SensitivityMatrixCell {
  discountRatePct: number;
  terminalGrowthPct: number;
  fairValuePerShare: number;
  marginOfSafetyPct: number;
}

/**
 * Calculates a 2D Sensitivity Matrix for Fair Value varying WACC vs Terminal Growth.
 */
export function calculateSensitivityMatrix(
  baseInputs: DcfInputs,
  cmp: number,
  discountRates: number[] = [10.0, 11.0, 12.0, 13.0, 14.0],
  terminalGrowths: number[] = [3.0, 4.0, 5.0, 6.0, 7.0],
): SensitivityMatrixCell[][] {
  return discountRates.map((r) => {
    return terminalGrowths.map((gT) => {
      if (r <= gT) {
        return {
          discountRatePct: r,
          terminalGrowthPct: gT,
          fairValuePerShare: 0,
          marginOfSafetyPct: -100,
        };
      }
      try {
        const res = calculateDcf({
          ...baseInputs,
          discountRatePct: r,
          terminalGrowthPct: gT,
        });
        const mos = cmp > 0 ? ((res.fairValuePerShare - cmp) / cmp) * 100 : 0;
        return {
          discountRatePct: r,
          terminalGrowthPct: gT,
          fairValuePerShare: res.fairValuePerShare,
          marginOfSafetyPct: Math.round(mos * 10) / 10,
        };
      } catch {
        return {
          discountRatePct: r,
          terminalGrowthPct: gT,
          fairValuePerShare: 0,
          marginOfSafetyPct: -100,
        };
      }
    });
  });
}
