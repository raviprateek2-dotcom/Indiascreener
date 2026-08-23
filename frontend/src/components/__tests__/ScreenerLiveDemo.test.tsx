import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { ScreenerLiveDemo } from "../ScreenerLiveDemo";
import { ThemeProvider } from "../ThemeProvider";
import type { ScreenerRunResult } from "@/lib/types";

// useThemeColors -> useTheme throws outside a ThemeProvider (see
// ThemeProvider's docstring for why), same reasoning as
// ShareholdingTrend.test.tsx and ValuationHistory.test.tsx's own
// renderChart helpers.
function renderDemo() {
  return render(
    <ThemeProvider>
      <ScreenerLiveDemo />
    </ThemeProvider>,
  );
}

const mocks = vi.hoisted(() => ({
  fetchScreenerMetrics: vi.fn(),
  runScreen: vi.fn(),
}));

vi.mock("@/lib/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session")>();
  return { ...actual, ...mocks };
});

const REGISTRY = {
  metrics: [
    { name: "roe", display_name: "ROE", unit: "%", category: "fundamental" },
    { name: "pe", display_name: "P/E", unit: "x", category: "valuation" },
  ],
  operators: ["gte", "lt"],
};

function runResult(values: number[]): ScreenerRunResult {
  return {
    results: values.map((v, i) => ({ symbol: `Z${i}`, roe: v, pe: v })),
    total_matched: values.length,
    returned: values.length,
    snapshot_refreshed_at: "2026-08-07T13:30:00Z",
    disclaimer: "Informational only.",
    empty_state_hint: null,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchScreenerMetrics.mockResolvedValue(REGISTRY);
  mocks.runScreen.mockResolvedValue(runResult([5, 10, 15, 20, 25, 30]));
});

describe("ScreenerLiveDemo", () => {
  it("fetches every value for the default metric with a permissive threshold, not a filtered subset", async () => {
    renderDemo();
    await waitFor(() =>
      expect(mocks.runScreen).toHaveBeenCalledWith({
        query: { type: "condition", metric: "roe", operator: "gte", value: -1e15 },
      }),
    );
  });

  it("reports how many of the fetched companies match the seeded threshold", async () => {
    renderDemo();
    await screen.findByText(/of 6 companies with this figure match/);
  });

  it("updates the match count when the threshold changes", async () => {
    renderDemo();
    await screen.findByText(/of 6 companies with this figure match/);

    fireEvent.change(screen.getByLabelText(/at least/i), { target: { value: "26" } });

    await screen.findByText("1 of 6 companies with this figure match.");
  });

  it("refetches when the metric changes", async () => {
    renderDemo();
    await screen.findByText(/of 6 companies with this figure match/);
    mocks.runScreen.mockClear();

    fireEvent.change(screen.getByLabelText(/^metric$/i), { target: { value: "pe" } });

    await waitFor(() =>
      expect(mocks.runScreen).toHaveBeenCalledWith({
        query: { type: "condition", metric: "pe", operator: "gte", value: -1e15 },
      }),
    );
  });

  it("provides a text alternative to the chart", async () => {
    renderDemo();
    await screen.findByText(/of 6 companies with this figure match/);
    expect(
      screen.getByText(/Distribution of ROE across listed companies/),
    ).toBeInTheDocument();
  });

  it("shows an error state rather than hanging silently when the fetch fails", async () => {
    mocks.runScreen.mockRejectedValue(new Error("boom"));
    renderDemo();
    await screen.findByText(/couldn't be loaded right now/i);
  });
});
