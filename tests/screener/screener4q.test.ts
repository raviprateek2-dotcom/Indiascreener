import { describe, expect, it } from "vitest";
import { compileFormulaToSQL } from "../../src/screener/formula/compiler.js";
import {
  HNI_COUNTER_GUIDANCE,
  PRIMARY_SCREEN_FILTERS,
  SCREENER_4Q_PROFILES,
  calculatePositionSizing,
  evaluateScreenerRowSafety,
} from "../../src/screener/domain/screener4q.js";

describe("4-Question Screener Profiles & Guardrails", () => {
  it("maps every audience profile to 2-3 questions and valid compilable AST formulas", () => {
    expect(SCREENER_4Q_PROFILES.length).toBe(4);
    for (const profile of SCREENER_4Q_PROFILES) {
      expect(profile.questionsAnswered.length).toBeGreaterThanOrEqual(2);
      expect(profile.questionsAnswered.length).toBeLessThanOrEqual(3);
      expect(profile.exitRules.length).toBeGreaterThan(0);
      const filters = PRIMARY_SCREEN_FILTERS[profile.id];
      expect(filters).toHaveLength(4);
      for (const filter of filters)
        expect(() =>
          compileFormulaToSQL(
            "(" + profile.defaultFormula + ") AND (" + filter.clause + ")",
          ),
        ).not.toThrow();
      const compiled = compileFormulaToSQL(profile.defaultFormula);
      expect(compiled.sql).toContain("FROM mv_company_ttm_ratios");
    }
    expect(HNI_COUNTER_GUIDANCE.stance).toContain("Out of Scope");
  });

  it("computes bounded position sizing and respects max position caps", () => {
    const res = calculatePositionSizing({
      portfolioValueInr: 1_000_000,
      riskPct: 1,
      stopLossPct: 5,
      maxPositionPct: 5,
      currentPrice: 1250,
      tranches: 3,
    });
    // 1% of 10L = 10,000 risk; 10,000 / 5% = 200,000 risk-based, capped at 5% = 50,000
    expect(res.riskBudgetInr).toBe(10_000);
    expect(res.riskBasedAllocationInr).toBe(200_000);
    expect(res.maxCapAllocationInr).toBe(50_000);
    expect(res.recommendedAllocationInr).toBe(50_000);
    expect(res.cappedByMaxLimit).toBe(true);
    expect(res.estimatedShares).toBe(40);
    expect(res.perTrancheInr).toBe(16_667);
  });

  it("handles zero portfolio and edge-case P/E and lender rows safely", () => {
    const zeroRes = calculatePositionSizing({
      portfolioValueInr: 0,
      riskPct: 1,
      stopLossPct: 10,
      maxPositionPct: 5,
    });
    expect(zeroRes.recommendedAllocationInr).toBe(0);
    expect(zeroRes.estimatedShares).toBeNull();

    const negPe = evaluateScreenerRowSafety({
      pe_ratio: -12.4,
      roce: 18.2,
      sector: "Information Technology",
    });
    expect(negPe.isNegativeOrNullPe).toBe(true);
    expect(negPe.peDisplay).toBe("N/M");
    expect(negPe.roceDisplay).toBe("18.2%");

    const lender = evaluateScreenerRowSafety({
      pe_ratio: 16.5,
      roce: 12.1,
      sector: "Financial Services",
    });
    expect(lender.isLender).toBe(true);
    expect(lender.peDisplay).toBe("16.50");
    expect(lender.roceDisplay).toBe("n/m");
  });
});
