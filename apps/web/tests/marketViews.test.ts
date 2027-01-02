import { describe, expect, it } from "vitest";
import { MARKET_VIEWS, marketViewFromHash } from "../src/lib/marketViews";

describe("Markets navigation", () => {
  it.each(MARKET_VIEWS)("opens $label from its direct link", ({ id }) => {
    expect(marketViewFromHash("#" + id)).toBe(id);
  });

  it.each(["", "#unknown", "#prototype"])(
    "opens Overview for an unrecognised link (%s)",
    (hash) => {
      expect(marketViewFromHash(hash)).toBe("overview");
    },
  );
});
