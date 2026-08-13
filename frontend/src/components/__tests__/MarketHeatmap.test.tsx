import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MarketHeatmap } from "../MarketHeatmap";
import { ThemeProvider } from "../ThemeProvider";
import type { HeatmapTile } from "@/lib/types";

function tile(overrides: Partial<HeatmapTile> = {}): HeatmapTile {
  return {
    symbol: "ZQA",
    name: "ZQ Alpha Ltd",
    sector: "Information Technology",
    close: 100,
    day_change_pct: 1.5,
    market_cap: 1.2e12,
    ...overrides,
  };
}

describe("MarketHeatmap", () => {
  it("states the change on every tile, so colour is never the only carrier", () => {
    render(<MarketHeatmap tiles={[tile()]} priced={1} count={1} />);
    expect(screen.getByText("ZQA")).toBeInTheDocument();
    expect(screen.getByText("+1.5%")).toBeInTheDocument();
  });

  it("signs the change, so direction survives with no colour perception", () => {
    render(
      <MarketHeatmap
        tiles={[
          tile({ symbol: "ZQUP", day_change_pct: 2.4 }),
          tile({ symbol: "ZQDOWN", day_change_pct: -2.4 }),
        ]}
        priced={2}
        count={2}
      />,
    );
    expect(screen.getByText("+2.4%")).toBeInTheDocument();
    expect(screen.getByText("-2.4%")).toBeInTheDocument();
  });

  it("gives each tile a screen-reader label with direction in words", () => {
    render(<MarketHeatmap tiles={[tile({ day_change_pct: -3.2 })]} priced={1} count={1} />);
    expect(screen.getByLabelText(/ZQ Alpha Ltd, down 3\.2 percent/i)).toBeInTheDocument();
  });

  it("renders an unpriced tile as an em-dash, not a zero", () => {
    render(<MarketHeatmap tiles={[tile({ day_change_pct: null })]} priced={0} count={1} />);
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.queryByText("+0.0%")).not.toBeInTheDocument();
    expect(screen.getByLabelText(/day change unavailable/i)).toBeInTheDocument();
  });

  it("keeps unpriced companies in the grid rather than dropping them", () => {
    render(
      <MarketHeatmap
        tiles={[tile({ symbol: "ZQA" }), tile({ symbol: "ZQB", day_change_pct: null })]}
        priced={1}
        count={2}
      />,
    );
    expect(screen.getAllByRole("link")).toHaveLength(2);
  });

  it("says how many tiles are priced when some are not", () => {
    render(<MarketHeatmap tiles={[tile()]} priced={94} count={100} />);
    expect(screen.getByText(/94 of 100 priced/i)).toBeInTheDocument();
  });

  it("stays quiet about coverage when every tile is priced", () => {
    render(<MarketHeatmap tiles={[tile()]} priced={1} count={1} />);
    expect(screen.queryByText(/priced/i)).not.toBeInTheDocument();
  });

  it("groups tiles by sector", () => {
    render(
      <MarketHeatmap
        tiles={[
          tile({ symbol: "ZQIT1", sector: "Information Technology" }),
          tile({ symbol: "ZQIT2", sector: "Information Technology" }),
          tile({ symbol: "ZQBANK", sector: "Banking" }),
        ]}
        priced={3}
        count={3}
      />,
    );
    const headings = screen.getAllByRole("heading", { level: 3 });
    // Largest sector first.
    expect(headings[0]).toHaveTextContent("Information Technology");
    expect(headings.map((h) => h.textContent)).toContain("Banking");
  });

  it("gives companies with no sector their own group rather than dropping them", () => {
    render(<MarketHeatmap tiles={[tile({ sector: null })]} priced={1} count={1} />);
    expect(
      screen.getByRole("heading", { level: 3, name: /sector not recorded/i }),
    ).toBeInTheDocument();
    expect(screen.getByText("ZQA")).toBeInTheDocument();
  });

  it("links each tile to its company page", () => {
    render(<MarketHeatmap tiles={[tile()]} priced={1} count={1} />);
    expect(screen.getByRole("link", { name: /ZQ Alpha Ltd/i })).toHaveAttribute(
      "href",
      "/stocks/ZQA-zq-alpha-ltd",
    );
  });

  it("renders an empty state when nothing has been ingested", () => {
    render(<MarketHeatmap tiles={[]} priced={0} count={0} />);
    expect(screen.getByText(/no index constituents/i)).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("distinguishes a flat day from an unknown one", () => {
    const { container } = render(
      <MarketHeatmap
        tiles={[
          tile({ symbol: "ZQFLAT", day_change_pct: 0 }),
          tile({ symbol: "ZQNONE", day_change_pct: null }),
        ]}
        priced={1}
        count={2}
      />,
    );
    const flat = within(container).getByLabelText(/ZQ Alpha Ltd, unchanged/i);
    const unknown = within(container).getByLabelText(/day change unavailable/i);
    // Unknown is outlined, flat is filled -- different kinds of thing,
    // not different shades of the same one.
    expect(unknown.className).toContain("border-dashed");
    expect(flat.className).not.toContain("border-dashed");
  });

  it("offers a Grid/Treemap toggle, defaulting to Grid", () => {
    render(<MarketHeatmap tiles={[tile()]} priced={1} count={1} />);
    expect(screen.getByRole("tab", { name: "Grid" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Treemap" })).toHaveAttribute("aria-selected", "false");
  });

  it("omits the toggle entirely when there's nothing to switch between", () => {
    render(<MarketHeatmap tiles={[]} priced={0} count={0} />);
    expect(screen.queryByRole("tab", { name: "Treemap" })).not.toBeInTheDocument();
  });

  it("switches to the treemap view on toggle, without losing any company", () => {
    render(
      <ThemeProvider>
        <MarketHeatmap
          tiles={[
            tile({ symbol: "ZQA", name: "ZQ Alpha Ltd" }),
            tile({ symbol: "ZQB", name: "ZQ Beta Ltd" }),
          ]}
          priced={2}
          count={2}
        />
      </ThemeProvider>,
    );
    fireEvent.click(screen.getByRole("tab", { name: "Treemap" }));
    expect(screen.getByRole("link", { name: /ZQ Alpha Ltd/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /ZQ Beta Ltd/i })).toBeInTheDocument();
  });
});
