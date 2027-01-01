import { describe, expect, it } from "vitest";
import {
  assessKnownCoverage,
  assessPriceCoverage,
  priceCoverageWindow,
} from "../../src/screener/analytics/priceCoverage.js";

const window = {
  start: "2021-12-17",
  end: "2026-12-17",
  sessions: ["2021-12-17", "2025-12-17", "2026-12-17"],
  unknownSessions: 0,
};
const companies = [
  { id: 1, listing_date: "2000-01-01" },
  { id: 2, listing_date: "2026-01-01" },
  { id: 3, listing_date: "2005-01-01" },
];
const bars = new Map([
  [1, { company_id: 1, bars: 2, matched_sessions: 2 }],
  [2, { company_id: 2, bars: 1, matched_sessions: 1 }],
]);

describe("F06/F07: eligible denominators and verified historical coverage", () => {
  it("keeps old issuers with truncated or absent imports in the eligible denominator", () => {
    expect(assessPriceCoverage(companies, bars, window, true)).toMatchObject({
      eligible: 2,
      recent: 1,
      noBars: 1,
      knownGap: 2,
      numerator: 0,
      denominator: 2,
      percent: 0,
      state: "PARTIAL",
    });
  });
  it("never infers age from imported bars; unknown universe or calendar evidence prevents exact percentages", () => {
    expect(
      assessPriceCoverage(
        [...companies, { id: 4, listing_date: null }],
        bars,
        window,
        true,
      ),
    ).toMatchObject({
      unknownAge: 1,
      knownGap: 2,
      percent: null,
      state: "PARTIAL",
    });
    expect(
      assessPriceCoverage(
        [{ id: 1, listing_date: "2000-01-01" }],
        new Map([[1, { company_id: 1, bars: 3, matched_sessions: 3 }]]),
        { ...window, unknownSessions: 10 },
        true,
      ),
    ).toMatchObject({
      unknownCompleteness: 1,
      full: 0,
      state: "UNKNOWN",
      percent: null,
    });
    expect(assessPriceCoverage(companies, bars, window, false)).toMatchObject({
      noBars: null,
      state: "UNKNOWN",
      percent: null,
    });
  });
  it("requires every expected session for a known eligible company to earn complete coverage", () => {
    expect(
      assessPriceCoverage(
        [companies[0]!],
        new Map([[1, { company_id: 1, bars: 3, matched_sessions: 3 }]]),
        window,
        true,
      ),
    ).toMatchObject({
      numerator: 1,
      denominator: 1,
      percent: 100,
      state: "COMPLETE",
    });
  });
  it("marks out-of-calendar historical days as unknown rather than treating them as open", () => {
    const current = priceCoverageWindow("2026-12-17");
    expect(current.unknownSessions).toBeGreaterThan(0);
    expect(current.sessions.length).toBeGreaterThan(0);
    expect(current.sessions).not.toContain("2025-12-25");
  });
  it("distinguishes zero, target-level, complete and invalid denominators", () => {
    expect(assessKnownCoverage(0, 10)).toEqual({
      percent: 0,
      state: "PARTIAL",
    });
    expect(assessKnownCoverage(9, 10)).toEqual({
      percent: 90,
      state: "PARTIAL",
    });
    expect(assessKnownCoverage(10, 10)).toEqual({
      percent: 100,
      state: "COMPLETE",
    });
    expect(assessKnownCoverage(11, 10)).toEqual({
      percent: null,
      state: "UNKNOWN",
    });
    expect(assessKnownCoverage(0, null)).toEqual({
      percent: null,
      state: "UNKNOWN",
    });
  });
});
