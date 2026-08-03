import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { ShareholdingTrend } from "../ShareholdingTrend";
import { makeShareholding, makeShareholdingPoint } from "@/test/fixtures";

describe("ShareholdingTrend", () => {
  it("states each series' current value, so the chart doesn't rely on colour", () => {
    render(<ShareholdingTrend shareholding={makeShareholding()} />);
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
    render(<ShareholdingTrend shareholding={makeShareholding()} />);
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
    render(<ShareholdingTrend shareholding={makeShareholding()} />);
    expect(screen.queryByText(/promoter pledging is/i)).not.toBeInTheDocument();
  });

  it("discloses promoter pledging as fact, without assessing the company", () => {
    render(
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
    render(<ShareholdingTrend shareholding={makeShareholding({ trend: [] })} />);
    expect(screen.getByText(/no shareholding pattern data/i)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("renders an absent series value as an em-dash, not a zero", () => {
    render(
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
});
