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
    const items = screen.getAllByRole("listitem");
    expect(within(items[0]).getByText("Dividend")).toBeInTheDocument();
    expect(within(items[1]).getByText("Split")).toBeInTheDocument();
    expect(within(items[2]).getByText("Bonus")).toBeInTheDocument();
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
    const years = screen.getAllByRole("heading", { level: 3 });
    expect(years.map((h) => h.textContent)).toEqual(["2026", "2025"]);
    // Two actions in 2026, one in 2025.
    expect(within(screen.getAllByRole("list")[0]).getAllByRole("listitem")).toHaveLength(2);
  });

  it("does not shift a 1 January action into the previous year", () => {
    // Parsing ISO dates through Date() can shift across a timezone
    // boundary; the year is taken from the string instead.
    render(
      <CorporateActionsTimeline
        actions={[makeCorporateAction({ action_date: "2026-01-01" })]}
      />,
    );
    expect(screen.getByRole("heading", { level: 3, name: "2026" })).toBeInTheDocument();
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
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
