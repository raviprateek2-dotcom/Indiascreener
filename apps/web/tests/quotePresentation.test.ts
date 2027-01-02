import { describe, expect, it } from "vitest";
import {
  hasObservedPrice,
  quoteObservationLabel,
} from "../src/lib/quotePresentation";

describe("quote observation labels", () => {
  it("labels database fallback with its own observation date rather than market hours", () => {
    expect(
      quoteObservationLabel({
        price: 123,
        available: true,
        source: "DB EOD Fallback",
        asOfDate: "2026-12-24",
      }),
    ).toBe("EOD · 2026-12-24");
  });
  it("labels provider values conservatively, even if a vendor source contains Live Quote", () => {
    expect(
      quoteObservationLabel({
        price: 123,
        source: "NSE Live Quote (Yahoo 5m)",
        asOfDate: "2026-12-31",
      }),
    ).toBe("Provider quote · 2026-12-31");
    expect(
      quoteObservationLabel({
        price: 123,
        source: "NSE Live Quote (Yahoo 5m)",
      }),
    ).toBe("Provider quote · date unreported");
  });
  it.each([
    null,
    { price: null },
    { price: 0 },
    { price: -1 },
    { price: NaN },
    { price: Infinity },
    { price: 123, available: false },
  ])("rejects an unavailable or malformed price (%j)", (q) => {
    expect(hasObservedPrice(q)).toBe(false);
    expect(quoteObservationLabel(q)).toBe("Quote unavailable");
  });
});
