import { describe, expect, it } from "vitest";
import { createStockSlug, parseSymbolFromSlug } from "../slugify";

describe("createStockSlug", () => {
  it("returns just the symbol when no name is provided", () => {
    expect(createStockSlug("TCS")).toBe("TCS");
    expect(createStockSlug("RELIANCE", undefined)).toBe("RELIANCE");
  });

  it("joins symbol and kebab-cased name", () => {
    expect(createStockSlug("TCS", "Tata Consultancy Services")).toBe(
      "TCS-tata-consultancy-services",
    );
  });

  it("strips non-alphanumeric characters from the name", () => {
    expect(createStockSlug("M&M", "Mahindra & Mahindra Ltd.")).toBe(
      "M&M-mahindra-mahindra-ltd",
    );
  });

  it("strips leading and trailing hyphens from normalised name", () => {
    expect(createStockSlug("ABC", "---Test Company---")).toBe(
      "ABC-test-company",
    );
  });
});

describe("parseSymbolFromSlug", () => {
  it("extracts symbol from a simple slug", () => {
    expect(parseSymbolFromSlug("TCS-tata-consultancy-services")).toBe("TCS");
  });

  it("handles URL-encoded slugs", () => {
    expect(parseSymbolFromSlug("RELIANCE")).toBe("RELIANCE");
    expect(parseSymbolFromSlug("%20reliance%20")).toBe("RELIANCE");
  });

  it("recognises known dash symbols: BAJAJ-AUTO", () => {
    expect(parseSymbolFromSlug("BAJAJ-AUTO")).toBe("BAJAJ-AUTO");
    expect(parseSymbolFromSlug("bajaj-auto")).toBe("BAJAJ-AUTO");
    expect(parseSymbolFromSlug("BAJAJ-AUTO-bajaj-auto-ltd")).toBe("BAJAJ-AUTO");
  });

  it("recognises known dash symbols: NAM-INDIA", () => {
    expect(parseSymbolFromSlug("NAM-INDIA")).toBe("NAM-INDIA");
    expect(parseSymbolFromSlug("nam-india-nippon-asset-management")).toBe(
      "NAM-INDIA",
    );
  });

  it("recognises ampersand dash aliases: M-AND-M, M-AND-MFIN, L-AND-TFH", () => {
    expect(parseSymbolFromSlug("m-and-m")).toBe("M&M");
    expect(parseSymbolFromSlug("m-and-m-mahindra-and-mahindra-ltd")).toBe("M&M");
    expect(parseSymbolFromSlug("M%26M-mahindra-ltd")).toBe("M&M");
    expect(parseSymbolFromSlug("m-and-mfin")).toBe("M&MFIN");
    expect(parseSymbolFromSlug("l-and-tfh")).toBe("L&TFH");
  });

  it("recognises known dash symbols: MCDOWELL-N", () => {
    expect(parseSymbolFromSlug("mcdowell-n")).toBe("MCDOWELL-N");
    expect(parseSymbolFromSlug("mcdowell-n-united-spirits-ltd")).toBe("MCDOWELL-N");
  });

  it("falls back to first uppercase segment for unknown symbols", () => {
    expect(parseSymbolFromSlug("INFY-infosys-limited")).toBe("INFY");
  });

  it("returns uppercase for a bare symbol with no name portion", () => {
    expect(parseSymbolFromSlug("hdfc")).toBe("HDFC");
  });
});
