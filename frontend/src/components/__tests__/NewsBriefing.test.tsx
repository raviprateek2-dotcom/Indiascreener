import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { NewsBriefing } from "../NewsBriefing";
import type { BriefingArticle } from "@/lib/types";

function article(overrides: Partial<BriefingArticle> = {}): BriefingArticle {
  return {
    symbol: null,
    title: "Markets close higher on strong earnings",
    summary: "A summary.",
    published_at: "2026-08-05T10:00:00Z",
    source_name: "IndianAPI",
    source_url: "https://example.com/article",
    ...overrides,
  };
}

describe("NewsBriefing", () => {
  it("separates market-wide from company news, not one interleaved feed", () => {
    render(
      <NewsBriefing
        market={[article({ title: "Market wide item" })]}
        company={[article({ title: "Company item", symbol: "TCS" })]}
        stale={false}
        windowDays={3}
      />,
    );
    expect(screen.getByText("Market-wide")).toBeInTheDocument();
    expect(screen.getByText("Company news")).toBeInTheDocument();
    expect(screen.getByText("Market wide item")).toBeInTheDocument();
    expect(screen.getByText("Company item")).toBeInTheDocument();
  });

  it("links a company article to its company page", () => {
    render(
      <NewsBriefing
        market={[]}
        company={[article({ symbol: "TCS" })]}
        stale={false}
        windowDays={3}
      />,
    );
    expect(screen.getByRole("link", { name: "TCS" })).toHaveAttribute("href", "/company/TCS");
  });

  it("links the headline out to the real source, opened in a new tab", () => {
    render(
      <NewsBriefing
        market={[article({ source_url: "https://example.com/real-article" })]}
        company={[]}
        stale={false}
        windowDays={3}
      />,
    );
    const link = screen.getByRole("link", { name: /markets close higher/i });
    expect(link).toHaveAttribute("href", "https://example.com/real-article");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("says plainly when showing stale items rather than presenting them as fresh", () => {
    render(
      <NewsBriefing market={[article()]} company={[]} stale windowDays={3} />,
    );
    expect(screen.getByText(/nothing new in the last 3 days/i)).toBeInTheDocument();
  });

  it("stays quiet about staleness when the briefing is current", () => {
    render(
      <NewsBriefing market={[article()]} company={[]} stale={false} windowDays={3} />,
    );
    expect(screen.queryByText(/nothing new/i)).not.toBeInTheDocument();
  });

  it("renders nothing when there is no news at all", () => {
    const { container } = render(
      <NewsBriefing market={[]} company={[]} stale={false} windowDays={3} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("never ranks by relevance or sentiment, only by recency (no score field rendered)", () => {
    render(
      <NewsBriefing market={[article()]} company={[]} stale={false} windowDays={3} />,
    );
    const body = document.body.textContent ?? "";
    expect(body).not.toMatch(/\b(score|rating|sentiment|relevant)\b/i);
  });
});
