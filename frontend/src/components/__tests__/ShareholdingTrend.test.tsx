import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { ShareholdingTrend } from "../ShareholdingTrend";
import { ThemeProvider } from "../ThemeProvider";
import { makeShareholding, makeShareholdingPoint } from "@/test/fixtures";

// ShareholdingTrend reads the theme via useThemeColors -> useTheme, which
// throws outside a ThemeProvider (see ThemeProvider's docstring for why a
// shared provider replaced a per-call-site hook).
function renderChart(ui: Parameters<typeof render>[0]) {
  return render(<ThemeProvider>{ui}</ThemeProvider>);
}

describe("ShareholdingTrend", () => {
  it("states each series' current value, so the chart doesn't rely on colour", () => {
    renderChart(<ShareholdingTrend shareholding={makeShareholding()} />);
    const legend = screen.getByRole("group", {
      name: /current shareholding composition/i,
    });
    for (const label of ["Promoter", "FII", "DII", "Public"]) {
      expect(within(legend).getByText(label)).toBeInTheDocument();
    }
    expect(within(legend).getByText("45.00%")).toBeInTheDocument();
    expect(within(legend).getByText("22.00%")).toBeInTheDocument();
  });

  it("provides the full series as a text alternative to the chart", () => {
    renderChart(<ShareholdingTrend shareholding={makeShareholding()} />);
    const table = screen.getByRole("table", {
      name: /shareholding pattern by reporting date/i,
    });
    // One row per reporting date, plus the header row.
    expect(within(table).getAllByRole("row")).toHaveLength(3);
    expect(
      within(table).getByRole("rowheader", { name: "30 Jun 2026" }),
    ).toBeInTheDocument();
  });

  it("stays silent about pledging when the backend hasn't flagged it", () => {
    renderChart(<ShareholdingTrend shareholding={makeShareholding()} />);
    expect(screen.queryByText(/promoter pledging is/i)).not.toBeInTheDocument();
  });

  it("discloses promoter pledging as fact, without assessing the company", () => {
    renderChart(
      <ShareholdingTrend
        shareholding={makeShareholding({
          promoter_pledge_flagged: true,
          trend: [makeShareholdingPoint({ promoter_pledge_pct: 34.5 })],
        })}
      />,
    );
    expect(screen.getByText(/promoter pledging is 34\.50%/i)).toBeInTheDocument();
    expect(screen.getByText(/not an assessment of the company/i)).toBeInTheDocument();
  });

  it("renders an empty state rather than an axis with no data", () => {
    renderChart(<ShareholdingTrend shareholding={makeShareholding({ trend: [] })} />);
    expect(screen.getByText(/no shareholding pattern data/i)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("renders an absent series value as an em-dash, not a zero", () => {
    renderChart(
      <ShareholdingTrend
        shareholding={makeShareholding({
          trend: [makeShareholdingPoint({ fii_pct: null })],
        })}
      />,
    );
    const legend = screen.getByRole("group", {
      name: /current shareholding composition/i,
    });
    // Only FII is null, so exactly one em-dash belongs in the legend.
    expect(within(legend).getByText("—")).toBeInTheDocument();
    expect(within(legend).queryByText("0.00%")).not.toBeInTheDocument();
  });

  it("renders the Institutional Shift Analysis & Multi-Quarter Matrix panel", () => {
    renderChart(<ShareholdingTrend shareholding={makeShareholding()} />);
    expect(screen.getByTestId("ace-investors-panel")).toBeInTheDocument();
    expect(screen.getByText(/Smart-Money & Institutional Ownership Shift/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Promoter Stake/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/FII \/ FPI Holding/i)).toBeInTheDocument();
    expect(screen.getByText(/Quarter-by-Quarter Shareholding History/i)).toBeInTheDocument();
  });
});
