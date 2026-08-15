import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { CorporateActionsTimeline } from "../CorporateActionsTimeline";
import { makeCorporateAction } from "@/test/fixtures";

describe("CorporateActionsTimeline", () => {
  it("renders the date, type and reported value of an action", () => {
    render(<CorporateActionsTimeline actions={[makeCorporateAction()]} />);
    expect(screen.getByText("20 May 2026")).toBeInTheDocument();
    expect(screen.getByText("Dividend")).toBeInTheDocument();
    expect(screen.getByText("1200%")).toBeInTheDocument();
  });

  it("shows newest first, inverting the backend's ascending order", () => {
    render(
      <CorporateActionsTimeline
        actions={[
          makeCorporateAction({ action_date: "2024-03-01", type: "Bonus" }),
          makeCorporateAction({ action_date: "2026-05-20", type: "Dividend" }),
          makeCorporateAction({ action_date: "2025-07-11", type: "Split" }),
        ]}
      />,
    );
    const rows = screen.getAllByRole("row").filter((r) => !r.querySelector("th"));
    expect(within(rows[0]).getByText("Dividend")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Split")).toBeInTheDocument();
    expect(within(rows[2]).getByText("Bonus")).toBeInTheDocument();
  });

  it("groups actions under their year", () => {
    render(
      <CorporateActionsTimeline
        actions={[
          makeCorporateAction({ action_date: "2026-05-20" }),
          makeCorporateAction({ action_date: "2026-01-10", type: "Split" }),
          makeCorporateAction({ action_date: "2025-06-02", type: "Bonus" }),
        ]}
      />,
    );
    const rows = screen.getAllByRole("row").filter((r) => !r.querySelector("th"));
    expect(rows).toHaveLength(3);
    expect(within(rows[0]).getByText("2026")).toBeInTheDocument();
    expect(within(rows[2]).getByText("2025")).toBeInTheDocument();
  });

  it("does not shift a 1 January action into the previous year", () => {
    render(
      <CorporateActionsTimeline
        actions={[makeCorporateAction({ action_date: "2026-01-01" })]}
      />,
    );
    expect(screen.getByText("2026")).toBeInTheDocument();
  });

  it("renders a missing ratio or amount as an em-dash", () => {
    render(
      <CorporateActionsTimeline
        actions={[makeCorporateAction({ ratio_or_amount: null })]}
      />,
    );
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("renders an empty state when nothing has been ingested", () => {
    render(<CorporateActionsTimeline actions={[]} />);
    expect(screen.getByText(/no corporate actions/i)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
