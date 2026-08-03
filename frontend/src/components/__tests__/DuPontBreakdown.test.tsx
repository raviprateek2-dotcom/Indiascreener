import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { DuPontBreakdown } from "../DuPontBreakdown";
import { makeDuPont } from "@/test/fixtures";

describe("DuPontBreakdown", () => {
  it("renders all three factors and the implied ROE", () => {
    render(<DuPontBreakdown dupont={makeDuPont()} />);
    expect(screen.getByText("Net margin")).toBeInTheDocument();
    expect(screen.getByText("Asset turnover")).toBeInTheDocument();
    expect(screen.getByText("Equity multiplier")).toBeInTheDocument();
    // 10.0% x 1.50 x 2.00 = 30.00% — hand-checkable.
    expect(screen.getByText("10.00%")).toBeInTheDocument();
    expect(screen.getByText("1.50")).toBeInTheDocument();
    expect(screen.getByText("2.00")).toBeInTheDocument();
    expect(screen.getByText("30.00%")).toBeInTheDocument();
  });

  it("shows the reported ROE alongside the implied one", () => {
    render(<DuPontBreakdown dupont={makeDuPont()} />);
    expect(screen.getByText(/reported: 30\.00%/i)).toBeInTheDocument();
  });

  it("stays quiet when the two ROE figures reconcile", () => {
    render(<DuPontBreakdown dupont={makeDuPont({ reported_roe: 30.4 })} />);
    expect(screen.queryByText(/need not reconcile exactly/i)).not.toBeInTheDocument();
  });

  it("says so plainly when the two ROE figures diverge materially", () => {
    render(<DuPontBreakdown dupont={makeDuPont({ reported_roe: 24.0 })} />);
    expect(screen.getByText(/need not reconcile exactly/i)).toBeInTheDocument();
  });

  it("does not claim a divergence when no reported ROE exists to compare", () => {
    render(<DuPontBreakdown dupont={makeDuPont({ reported_roe: null })} />);
    expect(screen.queryByText(/need not reconcile exactly/i)).not.toBeInTheDocument();
    expect(screen.getByText(/reported: —/i)).toBeInTheDocument();
  });

  it("explains what's missing instead of rendering a broken breakdown", () => {
    render(<DuPontBreakdown dupont={null} />);
    expect(screen.getByText(/at least one of those hasn't been ingested/i)).toBeInTheDocument();
    expect(screen.queryByText("Net margin")).not.toBeInTheDocument();
  });
});
