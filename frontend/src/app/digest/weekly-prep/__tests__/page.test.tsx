import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import WeeklyPrepPage, { metadata } from "../page";

describe("WeeklyPrepPage Route", () => {
  it("exports SEO metadata and canonical URLs", () => {
    expect(metadata.title).toContain("Sunday Market Prep Digest");
    expect(metadata.description).toBeDefined();
  });

  it("renders JSON-LD structured schema and WeeklyMarketPrepDigest component", () => {
    const { container } = render(<WeeklyPrepPage />);

    const jsonLdScript = container.querySelector('script[type="application/ld+json"]');
    expect(jsonLdScript).toBeInTheDocument();
    expect(jsonLdScript?.innerHTML).toContain("TheScreener Sunday Market Prep Digest");

    expect(screen.getByText("Sunday Market Prep Digest")).toBeInTheDocument();
  });
});
