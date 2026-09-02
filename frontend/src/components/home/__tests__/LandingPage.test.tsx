import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { LandingPage } from "../LandingPage";

vi.mock("@/components/ClientDynamicComponents", () => ({
  ScreenerLiveDemo: () => <div data-testid="mock-screener-live-demo">Try it live</div>,
  LiveStockCaseStudy: () => <div data-testid="mock-case-study">Case study</div>,
}));

vi.mock("../LandingScreenerPreview", () => ({
  LandingScreenerPreview: () => <div data-testid="mock-preview-table">Preview table</div>,
}));

describe("LandingPage", () => {
  it("shows exactly one compliance disclaimer", () => {
    render(<LandingPage />);
    expect(screen.getAllByRole("note")).toHaveLength(1);
  });

  it("embeds the live interactive filter demo", () => {
    render(<LandingPage />);
    expect(screen.getByTestId("mock-screener-live-demo")).toBeInTheDocument();
  });

  it("embeds the DuPont case study and links to the full article", () => {
    render(<LandingPage />);
    expect(screen.getByTestId("mock-case-study")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /read the full/i })).toHaveAttribute(
      "href",
      "/learn/dupont-analysis-5-stage",
    );
  });

  it("links to the public community screens feed", () => {
    render(<LandingPage />);
    expect(screen.getByRole("link", { name: /other investors/i })).toHaveAttribute(
      "href",
      "/discover",
    );
  });

  it("links to the methodology section on the about page", () => {
    render(<LandingPage />);
    expect(screen.getByRole("link", { name: /how these scores are calculated/i })).toHaveAttribute(
      "href",
      "/about#methodology-heading",
    );
  });

  it("renders the Big Hero Search bar and trending equity chips", () => {
    render(<LandingPage />);
    expect(screen.getByTestId("hero-search-container")).toBeInTheDocument();
    expect(screen.getByText("TCS")).toBeInTheDocument();
    expect(screen.getByText("RELIANCE")).toBeInTheDocument();
  });

  it("does not render the Telegram tips copy", () => {
    render(<LandingPage />);
    expect(screen.queryByText(/relying on Telegram tips/i)).not.toBeInTheDocument();
  });
});
