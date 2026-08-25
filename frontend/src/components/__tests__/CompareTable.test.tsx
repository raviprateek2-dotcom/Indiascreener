import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { CompareTable } from "../CompareTable";
import type { CompareRow, CustomCompare } from "@/lib/types";

function makeRow(overrides: Partial<CompareRow> = {}): CompareRow {
  return {
    symbol: "ZQONE",
    name: "ZQ One",
    sector: "Information Technology",
    cmp: 3500.5,
    market_cap: 1.2e13,
    pe: 28.4,
    ptb: 12.1,
    roe: 46.2,
    roce: 58.9,
    debt_to_equity: 0.09,
    ...overrides,
  };
}

function makeCompare(overrides: Partial<CustomCompare> = {}): CustomCompare {
  const results = [
    makeRow(),
    makeRow({ symbol: "ZQTWO", name: "ZQ Two", pe: 19.6 }),
  ];
  return {
    requested: results.map((r) => r.symbol),
    results,
    disclaimer: "Informational only.",
    ...overrides,
  };
}

describe("CompareTable", () => {
  it("renders one column per company and one row per metric", () => {
    render(<CompareTable compare={makeCompare()} />);
    expect(screen.getByRole("columnheader", { name: /ZQ One/ })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /ZQ Two/ })).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "P/E" })).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "Debt / equity" })).toBeInTheDocument();
  });

  it("places each metric's values side by side on one row", () => {
    render(<CompareTable compare={makeCompare()} />);
    const peRow = screen.getByRole("rowheader", { name: "P/E" }).closest("tr");
    expect(peRow).not.toBeNull();
    expect(within(peRow as HTMLElement).getByText("28.40")).toBeInTheDocument();
    expect(within(peRow as HTMLElement).getByText("19.60")).toBeInTheDocument();
  });

  it("links each column heading to that company's page", () => {
    render(<CompareTable compare={makeCompare()} />);
    expect(screen.getByRole("link", { name: "ZQ One" })).toHaveAttribute(
      "href",
      "/stocks/ZQONE-zq-one",
    );
  });

  it("names symbols the backend didn't recognise instead of dropping them silently", () => {
    const compare = makeCompare();
    compare.requested = [...compare.requested, "ZQGHOST"];
    render(<CompareTable compare={compare} />);
    expect(screen.getByText(/not recognised/i)).toBeInTheDocument();
    expect(screen.getByText("ZQGHOST")).toBeInTheDocument();
  });

  it("stays quiet when every requested symbol matched", () => {
    render(<CompareTable compare={makeCompare()} />);
    expect(screen.queryByText(/not recognised/i)).not.toBeInTheDocument();
  });

  it("renders an absent metric as an em-dash, not a zero", () => {
    render(
      <CompareTable
        compare={makeCompare({
          requested: ["ZQONE"],
          results: [makeRow({ roe: null, sector: null })],
        })}
      />,
    );
    expect(screen.getAllByText("—")).toHaveLength(2);
  });

  it("explains when nothing matched at all", () => {
    render(
      <CompareTable
        compare={makeCompare({ requested: ["ZQGHOST", "ZQPHANTOM"], results: [] })}
      />,
    );
    expect(screen.getByText(/none of the requested symbols matched/i)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
