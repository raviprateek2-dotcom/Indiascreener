import { describe, expect, it } from "vitest";
import {
  EM_DASH,
  formatCurrency,
  formatDate,
  formatIndianCurrencyScaled,
  formatPercent,
  formatRatio,
} from "../format";

describe("format — missing data is never fabricated", () => {
  it("returns an em-dash, not a zero, for null/undefined/NaN", () => {
    for (const fn of [
      formatCurrency,
      formatIndianCurrencyScaled,
      formatRatio,
      formatPercent,
    ]) {
      expect(fn(null)).toBe(EM_DASH);
      expect(fn(undefined)).toBe(EM_DASH);
      expect(fn(Number.NaN)).toBe(EM_DASH);
      expect(fn(Number.POSITIVE_INFINITY)).toBe(EM_DASH);
    }
  });

  it("still renders a real zero as zero", () => {
    // A verified 0 is data, not absence — it must not become an em-dash.
    expect(formatRatio(0)).toBe("0.00");
    expect(formatPercent(0)).toBe("0.00%");
  });
});

describe("formatIndianCurrencyScaled", () => {
  it("uses crore for large amounts", () => {
    // 1,23,456 crore — a realistic Nifty 100 market cap in rupees.
    expect(formatIndianCurrencyScaled(1.2e12)).toBe("₹1,20,000.00 Cr");
  });

  it("uses lakh between one lakh and one crore", () => {
    expect(formatIndianCurrencyScaled(5e5)).toBe("₹5.00 L");
  });

  it("shows small amounts in full rather than a misleading 0.00 L", () => {
    expect(formatIndianCurrencyScaled(4200)).toBe("₹4,200.00");
  });

  it("handles negatives without losing the scale suffix", () => {
    expect(formatIndianCurrencyScaled(-2e7)).toBe("₹-2.00 Cr");
  });
});

describe("formatCurrency", () => {
  it("uses Indian digit grouping, not western thousands", () => {
    // en-IN groups as 1,23,456.78 — the western form would be 123,456.78.
    expect(formatCurrency(123456.78)).toBe("₹1,23,456.78");
  });
});

describe("formatDate", () => {
  it("formats an ISO date in Indian convention", () => {
    expect(formatDate("2026-08-03")).toBe("03 Aug 2026");
  });

  it("returns an em-dash for unparseable or missing input", () => {
    expect(formatDate("not-a-date")).toBe(EM_DASH);
    expect(formatDate(null)).toBe(EM_DASH);
  });
});
