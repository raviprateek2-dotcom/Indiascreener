import { describe, it, expect } from "vitest";
import {
  CANONICAL_SECTORS,
  resolveCanonicalSector,
  sectorToSlug,
} from "../../src/screener/analytics/sectors.js";

describe("Sector taxonomy normalization", () => {
  it("maps generic Diversified sector using specific industry", () => {
    expect(
      resolveCanonicalSector("Diversified", "Chemical Manufacturing"),
    ).toBe("Chemicals & Materials");
    expect(resolveCanonicalSector("Diversified", "Biotechnology & Drugs")).toBe(
      "Healthcare & Pharma",
    );
    expect(
      resolveCanonicalSector("Diversified", "Software & Programming"),
    ).toBe("Information Technology");
    expect(resolveCanonicalSector("Diversified", "Investment Services")).toBe(
      "Financial Services",
    );
    expect(resolveCanonicalSector("Diversified", "Iron & Steel")).toBe(
      "Metals & Mining",
    );
    expect(resolveCanonicalSector("Diversified", "Auto & Truck Parts")).toBe(
      "Automobile",
    );
    expect(resolveCanonicalSector("Diversified", "Apparel/Accessories")).toBe(
      "Textiles & Apparel",
    );
  });

  it("merges fragmented sector variants into canonical buckets", () => {
    expect(resolveCanonicalSector("Energy", "")).toBe("Energy & Power");
    expect(resolveCanonicalSector("Energy & Petrochemicals", "")).toBe(
      "Energy & Power",
    );
    expect(resolveCanonicalSector("Utilities & Power", "")).toBe(
      "Energy & Power",
    );
    expect(resolveCanonicalSector("Technology", "")).toBe(
      "Information Technology",
    );
    expect(resolveCanonicalSector("Information Technology", "")).toBe(
      "Information Technology",
    );
    expect(resolveCanonicalSector("Textiles & Paper", "")).toBe(
      "Textiles & Apparel",
    );
    expect(resolveCanonicalSector("Textiles", "")).toBe("Textiles & Apparel");
    expect(resolveCanonicalSector("Fast Moving Consumer Goods", "")).toBe(
      "Consumer & Retail",
    );
  });

  it("generates clean URL slugs for all canonical sectors", () => {
    const slugs = CANONICAL_SECTORS.map(sectorToSlug);
    expect(new Set(slugs).size).toBe(CANONICAL_SECTORS.length);
    expect(sectorToSlug("Energy & Power")).toBe("energy-and-power");
  });
});
