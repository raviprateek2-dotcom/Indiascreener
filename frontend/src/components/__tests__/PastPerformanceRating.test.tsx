import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { FundReturns } from "../FundReturns";
import { PastPerformanceRating } from "../PastPerformanceRating";
import type { FundSummary, StarRating } from "@/lib/types";

const BASIS =
  "A backward-looking classification derived from past NAV and returns. " +
  "It describes historical performance only and is not a recommendation.";

function rating(overrides: Partial<StarRating> = {}): StarRating {
  return { value: 4, max: 5, basis: BASIS, ...overrides };
}

describe("PastPerformanceRating", () => {
  it("renders the rating as a measurement, not as stars", () => {
    const { container } = render(<PastPerformanceRating rating={rating()} />);
    expect(screen.getByText("4 of 5")).toBeInTheDocument();
    expect(screen.getByText(/past performance/i)).toBeInTheDocument();
    // Star glyphs read as endorsement regardless of caption, so none
    // are rendered at all.
    expect(container.textContent).not.toContain("★");
    expect(container.textContent).not.toContain("☆");
  });

  it("carries the full basis in its accessible name even when compact", () => {
    render(<PastPerformanceRating rating={rating()} />);
    expect(
      screen.getByLabelText(/not a recommendation/i),
    ).toBeInTheDocument();
  });

  it("shows the basis as visible text when asked", () => {
    render(<PastPerformanceRating rating={rating()} showBasis />);
    expect(screen.getByText(BASIS)).toBeInTheDocument();
  });

  it("distinguishes unrated from a low rating", () => {
    const { rerender } = render(<PastPerformanceRating rating={null} />);
    expect(screen.getByText(/not rated/i)).toBeInTheDocument();

    // A 1-star fund is genuinely classified as poor; unrated is
    // unmeasured. They must not look alike.
    rerender(<PastPerformanceRating rating={rating({ value: 1 })} />);
    expect(screen.getByText("1 of 5")).toBeInTheDocument();
    expect(screen.queryByText(/not rated/i)).not.toBeInTheDocument();
  });
});

function fund(overrides: Partial<FundSummary> = {}): FundSummary {
  return {
    id: 1,
    scheme_name: "ZQ Alpha Fund",
    isin: "ZQ0000000001",
    scheme_type: "Equity",
    category_id: null,
    as_of_date: "2026-08-01",
    return_1m: 2.5,
    return_3m: 6.0,
    return_6m: 9.5,
    return_1y: 18.2,
    return_3y: 45.0,
    return_5y: 90.0,
    star_rating: rating(),
    asset_size: 500.0,
    day_change_pct: 0.5,
    ...overrides,
  };
}

describe("FundReturns", () => {
  it("states every period's return with direction carried by Delta", () => {
    render(<FundReturns fund={fund()} />);
    expect(screen.getByLabelText(/up 18\.20 percent/i)).toBeInTheDocument();
    expect(screen.getByText("1Y")).toBeInTheDocument();
  });

  it("shows a negative return with its own direction cue", () => {
    render(<FundReturns fund={fund({ return_1y: -7.5 })} />);
    expect(screen.getByLabelText(/down 7\.50 percent/i)).toBeInTheDocument();
  });

  it("keeps periods with no data visible rather than dropping the row", () => {
    // A fund with no 5-year history is young; omitting the row would
    // make it look established.
    render(<FundReturns fund={fund({ return_5y: null, return_3y: null })} />);
    expect(screen.getByText("5Y")).toBeInTheDocument();
    expect(screen.getAllByText("—")).toHaveLength(2);
  });

  it("survives a fund with no returns at all without dividing by zero", () => {
    render(
      <FundReturns
        fund={fund({
          return_1m: null,
          return_3m: null,
          return_6m: null,
          return_1y: null,
          return_3y: null,
          return_5y: null,
        })}
      />,
    );
    expect(screen.getAllByText("—")).toHaveLength(6);
  });
});
