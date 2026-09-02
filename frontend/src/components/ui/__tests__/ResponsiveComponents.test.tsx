import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ResponsiveTable } from "@/components/ui/ResponsiveTable";
import { MobileFilterDrawer } from "@/components/ui/MobileFilterDrawer";

describe("Phase 3 & 4 Responsive Primitives", () => {
  describe("ResponsiveTable component", () => {
    const mockData = [
      { id: 1, name: "Reliance Industries", symbol: "RELIANCE", pe: 24.5, roe: 16.2 },
      { id: 2, name: "Tata Consultancy Services", symbol: "TCS", pe: 28.1, roe: 38.4 },
    ];

    const mockColumns = [
      { key: "name", header: "Company" },
      { key: "symbol", header: "Symbol" },
      { key: "pe", header: "P/E", align: "right" as const },
      { key: "roe", header: "ROE", align: "right" as const },
    ];

    it("renders table with data in scroll mode", () => {
      render(
        <ResponsiveTable
          columns={mockColumns}
          data={mockData}
          keyExtractor={(r) => r.id}
        />,
      );

      expect(screen.getByText("Reliance Industries")).toBeInTheDocument();
      expect(screen.getByText("TCS")).toBeInTheDocument();
    });

    it("renders card stack mode with title and priority columns", () => {
      render(
        <ResponsiveTable
          columns={mockColumns}
          data={mockData}
          keyExtractor={(r) => r.id}
          mobileMode="card-stack"
          rowTitleKey="name"
          rowSubtitleKey="symbol"
          priorityColumnKeys={["pe"]}
        />,
      );

      expect(screen.getAllByText("Reliance Industries").length).toBeGreaterThan(0);
      expect(screen.getAllByText("Tata Consultancy Services").length).toBeGreaterThan(0);
    });
  });

  describe("MobileFilterDrawer component", () => {
    it("renders drawer with active filter count and triggers callbacks", () => {
      const handleApply = vi.fn();
      const handleReset = vi.fn();
      const handleClose = vi.fn();

      render(
        <MobileFilterDrawer
          isOpen={true}
          onClose={handleClose}
          activeCount={3}
          onApply={handleApply}
          onReset={handleReset}
        >
          <div>Filter options here</div>
        </MobileFilterDrawer>,
      );

      expect(screen.getByText("3 active")).toBeInTheDocument();
      expect(screen.getByText("Filter options here")).toBeInTheDocument();

      const applyBtn = screen.getByRole("button", { name: /Apply Filters \(3\)/i });
      fireEvent.click(applyBtn);
      expect(handleApply).toHaveBeenCalledTimes(1);
      expect(handleClose).toHaveBeenCalledTimes(1);

      const resetBtn = screen.getByRole("button", { name: /Reset All/i });
      fireEvent.click(resetBtn);
      expect(handleReset).toHaveBeenCalledTimes(1);
    });

    it("does not render when isOpen is false", () => {
      const { container } = render(
        <MobileFilterDrawer isOpen={false} onClose={() => {}}>
          <div>Hidden content</div>
        </MobileFilterDrawer>,
      );

      expect(container.firstChild).toBeNull();
    });
  });
});
