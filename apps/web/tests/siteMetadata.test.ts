import { afterEach, describe, expect, it, vi } from "vitest";
import {
  canonicalUrl,
  pageStructuredData,
  safeStructuredData,
  siteOrigin,
} from "../src/lib/siteMetadata";

describe("public metadata origin and structured data", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("keeps the verified canonical origin consistent with explicit configuration", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(canonicalUrl("/company/TCS")).toBe(
      "https://indiscreener.vercel.app/company/TCS",
    );
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://indiscreener-web.vercel.app/");
    expect(
      pageStructuredData("/screens", "Stock Screener", "CollectionPage"),
    ).toMatchObject({
      "@type": "CollectionPage",
      url: "https://indiscreener-web.vercel.app/screens",
      isPartOf: { url: "https://indiscreener-web.vercel.app/" },
    });
  });
  it("rejects non-origin, untrusted path and scheme values", () => {
    expect(() => siteOrigin("http://example.com")).toThrow();
    expect(() => siteOrigin("https://a:b@example.com")).toThrow();
    expect(() => siteOrigin("https://example.com/path")).toThrow();
    expect(() => canonicalUrl("//example.com")).toThrow();
    expect(() => canonicalUrl("/\\example.com")).toThrow();
  });
  it("escapes a closing script in untrusted text and contains no fabricated market data", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    const data = pageStructuredData("/company/TCS", "</script><script>");
    const json = safeStructuredData(data);
    expect(json).not.toContain("<");
    expect(JSON.parse(json)).toEqual(data);
    expect(Object.keys(data)).not.toContain("price");
  });
});
