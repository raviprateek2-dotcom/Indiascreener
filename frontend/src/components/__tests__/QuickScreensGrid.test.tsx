import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { QuickScreensGrid } from "../QuickScreensGrid";
import type { QuickScreen } from "@/lib/types";

function screen_(overrides: Partial<QuickScreen> = {}): QuickScreen {
  return {
    slug: "quality-compounders",
    name: "Quality Compounders",
    description: "High, capital-efficient returns with conservative leverage.",
    match_count: 12,
    ...overrides,
  };
}

describe("QuickScreensGrid", () => {
  it("links each card to the screener via the same share-link URL scheme", () => {
    render(<QuickScreensGrid screens={[screen_()]} />);
    expect(screen.getByRole("link", { name: /quality compounders/i })).toHaveAttribute(
      "href",
      "/screener?share=quality-compounders",
    );
  });

  it("states the real live match count, not a stale or fabricated one", () => {
    render(<QuickScreensGrid screens={[screen_({ match_count: 7 })]} />);
    expect(screen.getByText("7 matches")).toBeInTheDocument();
  });

  it("uses singular phrasing for exactly one match", () => {
    render(<QuickScreensGrid screens={[screen_({ match_count: 1 })]} />);
    expect(screen.getByText("1 match")).toBeInTheDocument();
  });

  it("says the count is unavailable rather than showing a fabricated zero", () => {
    render(<QuickScreensGrid screens={[screen_({ match_count: null })]} />);
    expect(screen.getByText(/match count unavailable/i)).toBeInTheDocument();
    expect(screen.queryByText("0 matches")).not.toBeInTheDocument();
  });

  it("renders nothing when there are no screens", () => {
    const { container } = render(<QuickScreensGrid screens={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
