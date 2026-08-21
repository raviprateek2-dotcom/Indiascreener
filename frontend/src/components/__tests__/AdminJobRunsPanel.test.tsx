import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { AdminJobRunsPanel } from "../AdminJobRunsPanel";
import type { JobRunsResponse } from "@/lib/types";

const mockJobRuns: JobRunsResponse = {
  rollup: [
    {
      job_type: "ingest_stock_daily",
      runs_in_window: 49,
      last_started_at: "2026-08-20T18:00:00Z",
      last_completed_at: "2026-08-20T18:05:00Z",
      last_status: "success",
      succeeded: 48,
      failed: 1,
    },
    {
      job_type: "ingest_price_technicals_daily",
      runs_in_window: 50,
      last_started_at: "2026-08-20T18:30:00Z",
      last_completed_at: "2026-08-20T18:35:00Z",
      last_status: "success",
      succeeded: 50,
      failed: 0,
    },
  ],
  runs: [],
};

describe("AdminJobRunsPanel Component", () => {
  it("renders worker telemetry stats and job rollup table", () => {
    render(
      <AdminJobRunsPanel
        data={mockJobRuns}
        loading={false}
        error={null}
        onRetrigger={vi.fn()}
      />,
    );

    expect(screen.getByTestId("admin-telemetry-bar")).toBeInTheDocument();
    expect(screen.getByText(/2 Active/i)).toBeInTheDocument();
    expect(screen.getByText(/98 Runs/i)).toBeInTheDocument();
    expect(screen.getByText(/99\.0%/)).toBeInTheDocument();
    expect(screen.getAllByText("ingest_stock_daily").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("ingest_price_technicals_daily").length).toBeGreaterThanOrEqual(1);
  });

  it("triggers onRetrigger when retrigger button clicked", async () => {
    const handleRetrigger = vi.fn().mockResolvedValue(undefined);
    render(
      <AdminJobRunsPanel
        data={mockJobRuns}
        loading={false}
        error={null}
        onRetrigger={handleRetrigger}
      />,
    );

    const retriggerBtn = screen.getByRole("button", { name: /Re-trigger/i });
    fireEvent.click(retriggerBtn);

    expect(handleRetrigger).toHaveBeenCalledWith("ingest_market_wide");
  });
});
