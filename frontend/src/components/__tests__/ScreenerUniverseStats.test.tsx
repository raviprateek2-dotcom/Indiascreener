import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ScreenerUniverseStats } from "../ScreenerUniverseStats";

describe("ScreenerUniverseStats Component", () => {
  it("renders total equities indexed, vectorized cache badge, and bhavcopy sync", () => {
    render(<ScreenerUniverseStats />);

    expect(screen.getByText(/Equities Indexed/i)).toBeInTheDocument();
    expect(screen.getByText(/Vectorized In-Memory Cache Active/i)).toBeInTheDocument();
    expect(screen.getByText(/EOD Bhavcopy Synced/i)).toBeInTheDocument();
  });

  it("displays filter match counts when active filters are present", () => {
    render(
      <ScreenerUniverseStats
        totalMatches={142}
        activeFilterCount={3}
      />,
    );

    expect(screen.getByText(/Matches:/i)).toBeInTheDocument();
    expect(screen.getByText("142")).toBeInTheDocument();
  });

  it("runs SIMD benchmark and renders execution speed in ms", async () => {
    render(<ScreenerUniverseStats />);

    const benchmarkBtn = screen.getByText("🚀 Test 100x SIMD Speed");
    fireEvent.click(benchmarkBtn);

    await waitFor(() => {
      expect(screen.getByText(/SIMD Benchmark Complete/i)).toBeInTheDocument();
      expect(screen.getByText(/ms \/ query/i)).toBeInTheDocument();
    });
  });
});
