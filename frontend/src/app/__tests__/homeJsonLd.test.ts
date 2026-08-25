import { describe, expect, it } from "vitest";

import { getHomeJsonLd } from "../homeJsonLd";

describe("getHomeJsonLd", () => {
  it("returns Organization and WebApplication schema.org objects", () => {
    const { organizationLd, webAppLd } = getHomeJsonLd();
    expect(organizationLd["@type"]).toBe("Organization");
    expect(webAppLd["@type"]).toBe("WebApplication");
  });

  it("contains only real, already-published fields, never fabricated trust signals", () => {
    const { organizationLd, webAppLd } = getHomeJsonLd();
    for (const obj of [organizationLd, webAppLd]) {
      expect(obj).not.toHaveProperty("aggregateRating");
      expect(obj).not.toHaveProperty("review");
      expect(obj).not.toHaveProperty("ratingCount");
    }
  });

  it("both objects serialize to valid JSON", () => {
    const { organizationLd, webAppLd } = getHomeJsonLd();
    expect(() => JSON.parse(JSON.stringify(organizationLd))).not.toThrow();
    expect(() => JSON.parse(JSON.stringify(webAppLd))).not.toThrow();
  });
});
