import { describe, expect, it } from "vitest";
import {
  OWNERSHIP_SERIES,
  ownershipDelta,
  ownershipEvidence,
  shareholdingCsv,
} from "../src/lib/shareholdingOwnership";
const publicTotal = OWNERSHIP_SERIES.find((s) => s.measure === "PUBLIC_TOTAL")!;
const subset = OWNERSHIP_SERIES.find(
  (s) => s.measure === "PUBLIC_NON_INSTITUTIONAL",
)!;
const row = (
  quarter_end: string,
  total: string,
  nonInstitutional: string,
  isin = "TEST-ISIN",
) => ({
  quarter_end,
  public_total_holding: total,
  public_non_institutional_holding: nonInstitutional,
  ownership_evidence: {
    PUBLIC_TOTAL: {
      holding_percent: total,
      period_end: quarter_end,
      security_isin: isin,
      source: "NSE_SHP_MASTER",
    },
    PUBLIC_NON_INSTITUTIONAL: {
      holding_percent: nonInstitutional,
      period_end: quarter_end,
      security_isin: isin,
      source: "ISSUER_SHP_XBRL",
    },
  },
  legacy_reported: { basis: "UNVERIFIED_LEGACY", public_holding: "30.09" },
});
describe("F50 shareholding presentation evidence", () => {
  it("distinguishes total public and subset; unknown is not zero", () => {
    const current = row("2026-09-30", "32.34", "30.09");
    expect(ownershipEvidence(current, publicTotal)?.value).toBe(32.34);
    expect(ownershipEvidence(current, subset)?.value).toBe(30.09);
    expect(
      ownershipEvidence({ ...current, ownership_evidence: {} }, publicTotal),
    ).toBeNull();
    expect(
      ownershipEvidence(
        { ...current, public_total_holding: null },
        publicTotal,
      ),
    ).toBeNull();
    expect(
      ownershipEvidence(row("2026-09-30", "0", "0"), publicTotal)?.value,
    ).toBe(0);
  });
  it("computes exact comparable percentage-point deltas only with matching identity", () => {
    const a = row("2026-09-30", "32.340001", "30.09"),
      b = row("2026-06-30", "32.34", "30.09");
    expect(ownershipDelta(a, b, "PUBLIC_TOTAL")).toBe(0.000001);
    expect(
      ownershipDelta(
        a,
        row("2026-06-30", "32.34", "30.09", "OTHER"),
        "PUBLIC_TOTAL",
      ),
    ).toBeNull();
    expect(
      ownershipDelta(a, { ...b, ownership_evidence: {} }, "PUBLIC_TOTAL"),
    ).toBeNull();
    const csv = shareholdingCsv([a]);
    expect(csv).toContain("Total public (non-promoter)");
    expect(csv).toContain("Non-institutional public subset");
    expect(csv).toContain("Legacy public reported % (definition unverified)");
    expect(csv).toContain("32.340001");
    expect(csv).toContain("30.09");
  });
});
