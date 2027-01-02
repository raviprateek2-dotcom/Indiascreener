import { describe, expect, it } from "vitest";
import {
  buildCsv,
  formatCurrencyCr,
  formatNumber,
  formatSignedDelta,
} from "../src/lib/format";
import { StatusResponseSchema } from "../src/lib/schemas";
import {
  normalizeSearchQuery,
  relaxFormulaThreshold,
  validateFormulaSyntax,
} from "../src/lib/screenerHelpers";

describe("formatters & Zod contracts", () => {
  it("formats Indian and International number grouping cleanly", () => {
    expect(formatNumber(1234567.89, "en-IN")).toBe("12,34,567.89");
    expect(formatNumber(1234567.89, "en-US")).toBe("1,234,567.89");
    expect(formatCurrencyCr(955260.54, "en-IN")).toBe("₹ 9,55,260.54 Cr");
    expect(formatNumber(null)).toBe("—");
  });

  it("pairs signed deltas with directional arrows", () => {
    expect(formatSignedDelta(2.4)).toEqual({ text: "▲ +2.40%", tone: "pos" });
    expect(formatSignedDelta(-1.15)).toEqual({ text: "▼ -1.15%", tone: "neg" });
    expect(formatSignedDelta(null)).toEqual({ text: "—", tone: "neutral" });
  });

  it("escapes CSV cells safely and neutralizes formula injection", () => {
    const csv = buildCsv(
      ["Name", "Val", "Formula"],
      [["Alpha, Inc.", 42, '=CMD("calc")']],
    );
    expect(csv).toBe(
      '"Name","Val","Formula"\n"Alpha, Inc.","42","\'=CMD(""calc"")"',
    );
  });

  it("validates /api/v1/status shape and rejects malformed payloads", () => {
    const valid = StatusResponseSchema.safeParse({
      generated_at: "2026-11-26T14:00:00Z",
      overall_status: "FRESH",
      datasets: {
        prices: {
          source: "NSE_BHAVCOPY",
          as_of: "2026-11-26",
          status: "FRESH",
          row_count: 4972,
        },
      },
    });
    expect(valid.success).toBe(true);
    expect(StatusResponseSchema.safeParse({ bad: true }).success).toBe(false);
  });

  it("normalizes common Indian ticker aliases", () => {
    expect(normalizeSearchQuery("ril")).toBe("RELIANCE");
    expect(normalizeSearchQuery("L&T")).toBe("LT");
    expect(normalizeSearchQuery("  tcs  ")).toBe("tcs");
  });

  it("validates screener formula syntax and relaxes thresholds", () => {
    expect(validateFormulaSyntax("ROCE > 15")).toBeNull();
    expect(validateFormulaSyntax("(ROCE > 15")).toContain("Unclosed");
    expect(validateFormulaSyntax("ROCE > 15)")).toContain("Unmatched");
    expect(validateFormulaSyntax("ROCE 15")).toContain("comparison operator");
    expect(
      relaxFormulaThreshold("Market Capitalization > 5000 AND ROCE > 15"),
    ).toBe("Market Capitalization > 3000 AND ROCE > 15");
    expect(relaxFormulaThreshold("PE Ratio < 20")).toBe("PE Ratio < 30");
  });
});
