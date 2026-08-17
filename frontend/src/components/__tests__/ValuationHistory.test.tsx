import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { ValuationHistory } from "../ValuationHistory";
import { ThemeProvider } from "../ThemeProvider";
import {
  makeComputedValuationHistory,
  makeComputedValuationPoint,
  makeValuationHistory,
  makeValuationPoint,
} from "@/test/fixtures";

// ValuationHistory reads the theme via useThemeColors -> useTheme, which
// throws outside a ThemeProvider (see ThemeProvider's docstring for why a
// shared provider replaced a per-call-site hook).
function renderChart(ui: Parameters<typeof render>[0]) {
  return render(<ThemeProvider>{ui}</ThemeProvider>);
}

/**
 * Queries for on-screen readings are scoped to the labelled group.
 * Unscoped `getByText` is ambiguous by construction here: the sr-only
 * text-alternative table repeats every label and value, which is the
 * whole point of it existing.
 */
function currentReadings() {
  return screen.getByRole("group", { name: /current valuation multiples/i });
}

describe("ValuationHistory", () => {
  it("states each multiple's current value in text", () => {
    renderChart(<ValuationHistory history={makeValuationHistory()} computed={[]} />);
    const group = currentReadings();
    expect(within(group).getByText("P/E")).toBeInTheDocument();
    expect(within(group).getByText("28.40")).toBeInTheDocument();
    expect(within(group).getByText("P/B")).toBeInTheDocument();
    expect(within(group).getByText("12.10")).toBeInTheDocument();
  });

  it("provides the full series as a text alternative to the charts", () => {
    renderChart(<ValuationHistory history={makeValuationHistory()} computed={[]} />);
    const table = screen.getByRole("table", { name: /valuation multiples by date/i });
    expect(within(table).getAllByRole("row")).toHaveLength(3);
  });

  it("falls back to the most recent present value for a metric", () => {
    // Newest row has no P/E -- the current reading should come from the
    // earlier row that does, rather than blanking out.
    renderChart(
      <ValuationHistory
        history={[
          makeValuationPoint({ date: "2026-03-31", pe: 26.2 }),
          makeValuationPoint({ date: "2026-06-30", pe: null }),
        ]}
        computed={[]}
      />,
    );
    expect(within(currentReadings()).getByText("26.20")).toBeInTheDocument();
  });

  it("shows an em-dash when a metric has no value anywhere in the series", () => {
    renderChart(
      <ValuationHistory history={[makeValuationPoint({ pe: null, ptb: null })]} computed={[]} />,
    );
    expect(within(currentReadings()).getAllByText("—")).toHaveLength(2);
  });

  it("explains why EV/EBITDA is absent rather than silently omitting it", () => {
    renderChart(<ValuationHistory history={makeValuationHistory()} computed={[]} />);
    expect(screen.getByText(/no verified source for it/i)).toBeInTheDocument();
  });

  it("drops the EV/EBITDA note if a real value ever appears", () => {
    renderChart(
      <ValuationHistory history={[makeValuationPoint({ ev_ebitda: 18.2 })]} computed={[]} />,
    );
    expect(screen.queryByText(/no verified source for it/i)).not.toBeInTheDocument();
  });

  it("renders an empty state rather than empty axes", () => {
    renderChart(<ValuationHistory history={[]} computed={[]} />);
    expect(screen.getByText(/no valuation history/i)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("does not render the empty state when only computed data exists", () => {
    renderChart(<ValuationHistory history={[]} computed={makeComputedValuationHistory()} />);
    expect(screen.queryByText(/no valuation history/i)).not.toBeInTheDocument();
  });

  it("shows the computed-series disclosure when computed data exists", () => {
    renderChart(
      <ValuationHistory
        history={makeValuationHistory()}
        computed={makeComputedValuationHistory()}
      />,
    );
    expect(screen.getByText(/computed from historical close price/i)).toBeInTheDocument();
  });

  it("omits the computed-series disclosure when there is no computed data", () => {
    renderChart(<ValuationHistory history={makeValuationHistory()} computed={[]} />);
    expect(screen.queryByText(/computed from historical close price/i)).not.toBeInTheDocument();
  });

  it("still shows the real current value in text when a computed series is also present", () => {
    renderChart(
      <ValuationHistory
        history={makeValuationHistory()}
        computed={[makeComputedValuationPoint({ date: "2026-06-30", computed_pe: 999 })]}
      />,
    );
    // The real reading (28.40) wins over the computed one (999) for the
    // same date -- the "current" text figure must never come from the
    // approximation.
    expect(within(currentReadings()).getByText("28.40")).toBeInTheDocument();
    expect(within(currentReadings()).queryByText("999.00")).not.toBeInTheDocument();
  });

  it("renders time period tabs when data exists", () => {
    renderChart(<ValuationHistory history={makeValuationHistory()} computed={[]} />);
    for (const label of ["1Y", "3Y", "5Y", "Max"]) {
      expect(screen.getByRole("tab", { name: label })).toBeInTheDocument();
    }
  });
});
