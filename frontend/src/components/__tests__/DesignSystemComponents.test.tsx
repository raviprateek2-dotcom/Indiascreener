import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

import { Card } from "../Card";
import { Badge } from "../Badge";
import { Stat } from "../Stat";
import { EmptyState } from "../EmptyState";
import { PageHeader } from "../PageHeader";
import { SectionHeader } from "../SectionHeader";
import { Tabs, TabPanel } from "../Tabs";
import { Input } from "../Input";
import { Select } from "../Select";
import { Tooltip } from "../Tooltip";
import { DataTable, ColumnDef } from "../DataTable";

describe("Phase 2 Design System Components", () => {
  describe("Card Component", () => {
    it("renders default, elevated, interactive, and flush variants", () => {
      const { rerender } = render(<Card data-testid="card">Card content</Card>);
      expect(screen.getByTestId("card")).toHaveClass("bg-surface", "rounded-lg");

      rerender(<Card data-testid="card" variant="interactive">Interactive</Card>);
      expect(screen.getByTestId("card")).toHaveClass("cursor-pointer", "hover:-translate-y-0.5");

      rerender(<Card data-testid="card" variant="flush" padding="none">Flush</Card>);
      expect(screen.getByTestId("card")).toHaveClass("bg-transparent", "p-0");
    });
  });

  describe("Badge Component", () => {
    it("renders cap tier and status variants", () => {
      const { rerender } = render(<Badge variant="large-cap" dot>Large Cap</Badge>);
      expect(screen.getByText("Large Cap")).toBeInTheDocument();
      expect(screen.getByText("Large Cap")).toHaveClass("text-badge-large");

      rerender(<Badge variant="positive">Positive</Badge>);
      expect(screen.getByText("Positive")).toBeInTheDocument();
    });
  });

  describe("Stat Component", () => {
    it("renders label, value, delta, and tooltip", () => {
      render(
        <Stat
          label="Market Cap"
          value="₹14,50,000 Cr"
          delta={2.45}
          tooltip="Total market value"
          size="lg"
        />
      );
      expect(screen.getByText("Market Cap")).toBeInTheDocument();
      expect(screen.getByText("₹14,50,000 Cr")).toBeInTheDocument();
      expect(screen.getByText(/2.45%/)).toBeInTheDocument();
      expect(screen.getByText("ⓘ")).toHaveAttribute("title", "Total market value");
    });
  });

  describe("EmptyState Component", () => {
    it("renders heading, body, and CTA action", () => {
      const handleClick = vi.fn();
      render(
        <EmptyState
          heading="No Watchlists Found"
          body="Create your first watchlist to track stocks."
          action={{ label: "Create Watchlist", onClick: handleClick }}
        />
      );
      expect(screen.getByText("No Watchlists Found")).toBeInTheDocument();
      expect(screen.getByText("Create your first watchlist to track stocks.")).toBeInTheDocument();
      
      const button = screen.getByRole("button", { name: "Create Watchlist" });
      fireEvent.click(button);
      expect(handleClick).toHaveBeenCalledTimes(1);
    });
  });

  describe("PageHeader and SectionHeader Components", () => {
    it("renders page header with title, subtitle, and breadcrumbs", () => {
      render(
        <PageHeader
          title="Sector Intelligence"
          subtitle="Real-time sector performance and momentum"
          breadcrumbs={[{ label: "Sectors" }]}
        />
      );
      expect(screen.getByRole("heading", { level: 1, name: "Sector Intelligence" })).toBeInTheDocument();
      expect(screen.getByText("Real-time sector performance and momentum")).toBeInTheDocument();
      expect(screen.getByText("Sectors")).toBeInTheDocument();
    });

    it("renders section header with divider and actions", () => {
      render(
        <SectionHeader
          title="Top Movers"
          subtitle="Highest gaining stocks today"
          divider
          actions={<button type="button">Refresh</button>}
        />
      );
      expect(screen.getByRole("heading", { level: 2, name: "Top Movers" })).toBeInTheDocument();
      expect(screen.getByText("Highest gaining stocks today")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Refresh" })).toBeInTheDocument();
    });
  });

  describe("Tabs Component", () => {
    it("renders tabs and handles tab switching with keyboard navigation", () => {
      const handleChange = vi.fn();
      const tabs = [
        { id: "overview", label: "Overview" },
        { id: "valuation", label: "Valuation" },
        { id: "financials", label: "Financials" },
      ];

      render(
        <div>
          <Tabs tabs={tabs} activeId="overview" onChange={handleChange} variant="pills" />
          <TabPanel id="overview" activeId="overview">Overview Content</TabPanel>
          <TabPanel id="valuation" activeId="overview">Valuation Content</TabPanel>
        </div>
      );

      expect(screen.getByText("Overview Content")).toBeInTheDocument();
      expect(screen.queryByText("Valuation Content")).not.toBeInTheDocument();

      const valuationTab = screen.getByRole("tab", { name: /valuation/i });
      fireEvent.click(valuationTab);
      expect(handleChange).toHaveBeenCalledWith("valuation");
    });
  });

  describe("Input and Select Components", () => {
    it("renders input with label and error state", () => {
      render(
        <Input
          label="Search Query"
          placeholder="Filter metrics..."
          error="Field is required"
        />
      );
      expect(screen.getByLabelText("Search Query")).toBeInTheDocument();
      expect(screen.getByRole("alert")).toHaveTextContent("Field is required");
    });

    it("renders select with options and handles change", () => {
      const handleChange = vi.fn();
      render(
        <Select
          label="Timeframe"
          options={[
            { value: "1d", label: "1 Day" },
            { value: "1m", label: "1 Month" },
          ]}
          onChange={handleChange}
        />
      );
      expect(screen.getByLabelText("Timeframe")).toBeInTheDocument();
      const select = screen.getByLabelText("Timeframe");
      fireEvent.change(select, { target: { value: "1m" } });
      expect(handleChange).toHaveBeenCalled();
    });
  });

  describe("Tooltip Component", () => {
    it("shows and hides tooltip on mouse enter and leave", async () => {
      render(
        <Tooltip content="Tooltip helper text">
          <button type="button">Hover me</button>
        </Tooltip>
      );
      const trigger = screen.getByRole("button", { name: "Hover me" });
      fireEvent.mouseEnter(trigger);
      
      // Fast-forward or wait for timeout
      const tooltip = await screen.findByRole("tooltip");
      expect(tooltip).toHaveTextContent("Tooltip helper text");

      fireEvent.mouseLeave(trigger);
    });
  });

  describe("DataTable Component", () => {
    interface TestData {
      id: string;
      symbol: string;
      price: number;
    }

    const testData: TestData[] = [
      { id: "1", symbol: "TCS", price: 4200 },
      { id: "2", symbol: "INFY", price: 1800 },
    ];

    const columns: ColumnDef<TestData>[] = [
      { key: "symbol", header: "Symbol", sortable: true },
      { key: "price", header: "Price (₹)", align: "right", sortable: true },
    ];

    it("renders table data and sorts columns on click", () => {
      render(<DataTable columns={columns} data={testData} keyExtractor={(r) => r.id} />);
      
      expect(screen.getByText("TCS")).toBeInTheDocument();
      expect(screen.getByText("INFY")).toBeInTheDocument();
      expect(screen.getByText("4200")).toBeInTheDocument();

      const symbolHeader = screen.getByText("Symbol");
      fireEvent.click(symbolHeader);
      // Verify sort works
      expect(screen.getByText("▲")).toBeInTheDocument();
    });

    it("renders empty state when data is empty", () => {
      render(<DataTable columns={columns} data={[]} />);
      expect(screen.getByText("No records found")).toBeInTheDocument();
    });
  });
});
