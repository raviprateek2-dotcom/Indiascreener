import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  EM_DASH,
  formatCurrency,
  formatDate,
  formatIndianCurrencyScaled,
  formatMetricValue,
  formatPercent,
  formatRatio,
  formatRelativeAge,
  isStale,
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
    // 1,23,456 crore — a realistic Nifty 500 market cap in rupees.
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

describe("formatMetricValue", () => {
  it("glues a percentage or percentage-point unit directly to the number", () => {
    expect(formatMetricValue(45.89, "%")).toBe("45.89%");
    expect(formatMetricValue(1.2, "pp")).toBe("1.20pp");
  });

  it("puts a space before any other unit", () => {
    expect(formatMetricValue(17.45, "x")).toBe("17.45 x");
    expect(formatMetricValue(879683.71, "₹ cr")).toBe("8,79,683.71 ₹ cr");
  });

  it("renders a unitless ratio with no suffix at all", () => {
    expect(formatMetricValue(2.14, "")).toBe("2.14");
  });

  it("returns an em-dash, not a zero, for missing data regardless of unit", () => {
    expect(formatMetricValue(null, "%")).toBe(EM_DASH);
    expect(formatMetricValue(undefined, "x")).toBe(EM_DASH);
  });
});

describe("formatRelativeAge", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-09T12:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns null, not a fabricated age, for missing or unparseable input", () => {
    expect(formatRelativeAge(null)).toBeNull();
    expect(formatRelativeAge(undefined)).toBeNull();
    expect(formatRelativeAge("not-a-date")).toBeNull();
  });

  it("says 'just now' for anything under a minute old", () => {
    expect(formatRelativeAge("2026-08-09T11:59:45Z")).toBe("just now");
  });

  it("reports minutes for anything under an hour", () => {
    expect(formatRelativeAge("2026-08-09T11:45:00Z")).toBe("15 minutes ago");
    expect(formatRelativeAge("2026-08-09T11:59:00Z")).toBe("1 minute ago");
  });

  it("reports hours for anything under a day", () => {
    expect(formatRelativeAge("2026-08-09T09:00:00Z")).toBe("3 hours ago");
    expect(formatRelativeAge("2026-08-09T11:00:00Z")).toBe("1 hour ago");
  });

  it("reports days beyond that", () => {
    expect(formatRelativeAge("2026-08-06T12:00:00Z")).toBe("3 days ago");
  });

  it("clamps clock skew (a future timestamp) to 'just now' rather than a negative age", () => {
    expect(formatRelativeAge("2026-08-09T12:05:00Z")).toBe("just now");
  });
});

describe("isStale", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-09T12:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("is false for missing input -- absence of a timestamp is not staleness", () => {
    expect(isStale(null, 20)).toBe(false);
    expect(isStale(undefined, 20)).toBe(false);
  });

  it("is false under the threshold, true at or beyond it", () => {
    expect(isStale("2026-08-08T17:00:00Z", 20)).toBe(false); // 19h old
    expect(isStale("2026-08-08T16:00:00Z", 20)).toBe(true); // 20h old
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
