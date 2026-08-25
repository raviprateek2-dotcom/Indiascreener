import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ScreenerResults } from "../ScreenerResults";
import { formatRatio } from "@/lib/format";
import type { ScreenerRunResult } from "@/lib/types";

const mockActiveColumns = [
  { key: "market_cap", label: "Mkt cap", format: (v: number) => `₹${v} Cr` },
  { key: "pe", label: "P/E", format: (v: number) => formatRatio(v, 1) },
  { key: "roe", label: "ROE", format: (v: number) => `${formatRatio(v, 1)}%` },
];

const mockResult: ScreenerRunResult = {
  total_matched: 2,
  returned: 2,
  snapshot_refreshed_at: "2026-08-25T10:00:00Z",
  disclaimer: "Informational only.",
  empty_state_hint: null,
  results: [
    {
      symbol: "TCS",
      name: "Tata Consultancy Services Ltd",
      market_cap: 1400000,
      pe: 28.5,
      roe: 48.0,
    },
    {
      symbol: "INFY",
      name: "Infosys Ltd",
      market_cap: 650000,
      pe: 24.0,
      roe: 31.0,
    },
  ],
};

describe("ScreenerResults Component", () => {
  it("renders table with canonical stock slug links", () => {
    render(
      <ScreenerResults
        result={mockResult}
        viewMode="table"
        density="comfortable"
        activeColumns={mockActiveColumns}
        bubbleData={[]}
        sortBy="market_cap"
        sortDir="desc"
        onSort={vi.fn()}
        page={1}
        totalPages={1}
        startRow={1}
        endRow={2}
        onPageChange={vi.fn()}
        running={false}
      />
    );

    const tcsLink = screen.getByRole("link", { name: "Tata Consultancy Services Ltd" });
    expect(tcsLink).toBeInTheDocument();
    expect(tcsLink).toHaveAttribute("href", "/stocks/TCS-tata-consultancy-services-ltd");

    const infyLink = screen.getByRole("link", { name: "Infosys Ltd" });
    expect(infyLink).toHaveAttribute("href", "/stocks/INFY-infosys-ltd");
  });

  it("applies compact density styles when density='compact'", () => {
    const { container } = render(
      <ScreenerResults
        result={mockResult}
        viewMode="table"
        density="compact"
        activeColumns={mockActiveColumns}
        bubbleData={[]}
        sortBy="market_cap"
        sortDir="desc"
        onSort={vi.fn()}
        page={1}
        totalPages={1}
        startRow={1}
        endRow={2}
        onPageChange={vi.fn()}
        running={false}
      />
    );

    const table = container.querySelector("table");
    expect(table).toHaveClass("text-xs");

    const ths = container.querySelectorAll("thead th");
    ths.forEach((th) => {
      expect(th).toHaveClass("py-2");
      expect(th).toHaveClass("px-3");
    });
  });

  it("calls onSort when column sort button is clicked", () => {
    const onSortMock = vi.fn();
    render(
      <ScreenerResults
        result={mockResult}
        viewMode="table"
        activeColumns={mockActiveColumns}
        bubbleData={[]}
        sortBy="market_cap"
        sortDir="desc"
        onSort={onSortMock}
        page={1}
        totalPages={1}
        startRow={1}
        endRow={2}
        onPageChange={vi.fn()}
        running={false}
      />
    );

    const peSortBtn = screen.getByRole("button", { name: /Sort by P\/E/i });
    fireEvent.click(peSortBtn);

    expect(onSortMock).toHaveBeenCalledWith("pe");
  });

  it("renders empty state message when no results matched", () => {
    const emptyResult: ScreenerRunResult = {
      total_matched: 0,
      returned: 0,
      snapshot_refreshed_at: "2026-08-25T10:00:00Z",
      disclaimer: "Informational only.",
      empty_state_hint: null,
      results: [],
    };

    render(
      <ScreenerResults
        result={emptyResult}
        viewMode="table"
        activeColumns={mockActiveColumns}
        bubbleData={[]}
        sortBy={null}
        sortDir="desc"
        onSort={vi.fn()}
        page={1}
        totalPages={0}
        startRow={0}
        endRow={0}
        onPageChange={vi.fn()}
        running={false}
      />
    );

    expect(screen.getByText(/No company matches those rules/i)).toBeInTheDocument();
  });
});
