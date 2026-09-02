import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { MetricCard } from "@/components/ui/MetricCard";
import { MetricExplainer } from "@/components/ui/MetricExplainer";
import { DataFreshness } from "@/components/ui/DataFreshness";
import { InlineError } from "@/components/ui/InlineError";
import { LoadingState } from "@/components/ui/LoadingState";
import { getMetricDefinition } from "@/lib/metric-definitions";

describe("Design System Phase 1 Primitives", () => {
  describe("Button component enhancements", () => {
    it("renders with xs size", () => {
      render(<Button size="xs">Quick Add</Button>);
      const btn = screen.getByRole("button", { name: "Quick Add" });
      expect(btn).toBeInTheDocument();
      expect(btn.className).toContain("text-label");
    });

    it("renders loading state with spinner", () => {
      render(<Button loading>Submit</Button>);
      const btn = screen.getByRole("button");
      expect(btn).toBeDisabled();
      expect(btn).toHaveAttribute("aria-busy", "true");
    });
  });

  describe("Card component enhancements", () => {
    it("renders metric variant with proper styling", () => {
      const { container } = render(<Card variant="metric">Metric Content</Card>);
      expect(container.firstChild).toHaveClass("bg-surface");
    });
  });

  describe("MetricCard component", () => {
    it("renders label, formatted value, and delta", () => {
      render(
        <MetricCard
          label="Return on Equity"
          value="24.5%"
          delta={2.1}
          deltaPeriod="vs 5Y avg"
        />,
      );

      expect(screen.getByText("Return on Equity")).toBeInTheDocument();
      expect(screen.getByText("24.5%")).toBeInTheDocument();
      expect(screen.getByText("up 2.10 percent")).toBeInTheDocument();
      expect(screen.getByText("vs 5Y avg")).toBeInTheDocument();
    });

    it("renders em-dash fallback for null value", () => {
      render(<MetricCard label="P/E Ratio" value={null} />);
      expect(screen.getByText("P/E Ratio")).toBeInTheDocument();
      expect(screen.getByText("—")).toBeInTheDocument();
    });
  });

  describe("MetricExplainer component", () => {
    it("resolves metric definition from dictionary", () => {
      const def = getMetricDefinition("roe");
      expect(def).toBeDefined();
      expect(def?.name).toBe("Return on Equity (ROE)");
      expect(def?.formula).toContain("Net Profit");
    });

    it("renders explainer button with accessible label", () => {
      render(<MetricExplainer metricKey="roce" label="ROCE" />);
      expect(screen.getByText("ROCE")).toBeInTheDocument();
      const trigger = screen.getByRole("button", { name: /Financial definition and formula for ROCE/i });
      expect(trigger).toBeInTheDocument();
    });
  });

  describe("DataFreshness component", () => {
    it("renders timestamp and source", () => {
      render(
        <DataFreshness
          updatedAt="25 Aug 2026"
          source="NSE Official Filings"
          period="FY2026"
        />,
      );

      expect(screen.getByText("Updated: 25 Aug 2026")).toBeInTheDocument();
      expect(screen.getByText("Source: NSE Official Filings")).toBeInTheDocument();
      expect(screen.getByText("Period: FY2026")).toBeInTheDocument();
    });

    it("renders compact mode", () => {
      render(<DataFreshness compact updatedAt="25 Aug 2026" isLive />);
      expect(screen.getByText("25 Aug 2026")).toBeInTheDocument();
    });
  });

  describe("InlineError component", () => {
    it("renders error message and triggers retry on click", () => {
      const handleRetry = vi.fn();
      render(
        <InlineError
          title="Data Connection Failed"
          message="Could not reach the server."
          onRetry={handleRetry}
        />,
      );

      expect(screen.getByText("Data Connection Failed")).toBeInTheDocument();
      expect(screen.getByText("Could not reach the server.")).toBeInTheDocument();

      const retryBtn = screen.getByRole("button", { name: /Try Again/i });
      fireEvent.click(retryBtn);
      expect(handleRetry).toHaveBeenCalledTimes(1);
    });
  });

  describe("LoadingState component", () => {
    it("renders metrics skeleton variant with accessible role", () => {
      render(<LoadingState variant="metrics" count={4} label="Loading key metrics..." />);
      const status = screen.getByRole("status", { name: "Loading key metrics..." });
      expect(status).toBeInTheDocument();
    });

    it("renders table skeleton variant", () => {
      render(<LoadingState variant="table" rows={3} columns={4} />);
      const status = screen.getByRole("status");
      expect(status).toBeInTheDocument();
    });
  });
});
