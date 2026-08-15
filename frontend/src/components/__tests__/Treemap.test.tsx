import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { Treemap } from "../Treemap";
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

function renderTreemap(tiles: HeatmapTile[]) {
  return render(
    <ThemeProvider>
      <Treemap tiles={tiles} />
    </ThemeProvider>,
  );
}

describe("Treemap", () => {
  it("gives the largest market cap the largest tile weight", () => {
    renderTreemap([
      tile({ symbol: "ZQBIG", name: "ZQ Big Ltd", market_cap: 9e12 }),
      tile({ symbol: "ZQSMALL", name: "ZQ Small Ltd", market_cap: 1e11 }),
    ]);
    const big = screen.getByRole("link", { name: /ZQ Big Ltd/i });
    const small = screen.getByRole("link", { name: /ZQ Small Ltd/i });
    const bigWeight = Number(big.style.flexGrow);
    const smallWeight = Number(small.style.flexGrow);
    expect(bigWeight).toBeGreaterThan(smallWeight);
  });

  it("gives a company with no market cap a small real weight, not zero", () => {
    renderTreemap([tile({ symbol: "ZQNONE", name: "ZQ None Ltd", market_cap: null })]);
    const link = screen.getByRole("link", { name: /ZQ None Ltd/i });
    expect(Number(link.style.flexGrow)).toBeGreaterThan(0);
    expect(link.className).toContain("border-dashed");
  });

  it("states the symbol and signed change in a guaranteed-contrast chip", () => {
    renderTreemap([tile({ symbol: "ZQA", day_change_pct: 2.4 })]);
    const link = screen.getByRole("link", { name: /ZQ Alpha Ltd/i });
    expect(within(link).getByText("ZQA")).toBeInTheDocument();
    expect(within(link).getByText("+2.4%")).toBeInTheDocument();
  });

  it("gives each tile a screen-reader label naming direction and market cap", () => {
    renderTreemap([tile({ day_change_pct: -3.2 })]);
    expect(
      screen.getByLabelText(/ZQ Alpha Ltd, down 3\.2 percent, market cap/i),
    ).toBeInTheDocument();
  });

  it("links each tile to its company page", () => {
    renderTreemap([tile()]);
    expect(screen.getByRole("link", { name: /ZQ Alpha Ltd/i })).toHaveAttribute(
      "href",
      "/stocks/ZQA-zq-alpha-ltd",
    );
  });

  it("groups by sector, same as the grid view", () => {
    renderTreemap([
      tile({ symbol: "ZQIT", sector: "Information Technology" }),
      tile({ symbol: "ZQBANK", sector: "Banking" }),
    ]);
    const headings = screen.getAllByRole("heading", { level: 3 });
    expect(headings.map((h) => h.textContent)).toEqual(
      expect.arrayContaining(["Information Technology", "Banking"]),
    );
  });

  it("carries the full dataset as a text alternative, not just shapes and colour", () => {
    renderTreemap([tile({ symbol: "ZQA", market_cap: 1.2e12, day_change_pct: 1.5 })]);
    const table = screen.getByText(/the treemap encodes as area and colour/i).closest("table");
    expect(table).not.toBeNull();
    expect(within(table as HTMLElement).getByText("ZQ Alpha Ltd")).toBeInTheDocument();
    expect(within(table as HTMLElement).getByText("+1.5%")).toBeInTheDocument();
  });

  it("renders nothing for an empty dataset rather than an empty shell", () => {
    const { container } = renderTreemap([]);
    expect(container).toBeEmptyDOMElement();
  });
});
