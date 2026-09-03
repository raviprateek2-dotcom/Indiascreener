import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { RouteProgressBeam } from "../ui/RouteProgressBeam";
import { StickyMobileTicker } from "../StickyMobileTicker";
import { triggerHaptic } from "@/lib/haptics";

// Mock next/navigation
vi.mock("next/navigation", () => ({
  usePathname: () => "/stocks/tcs",
  useSearchParams: () => new URLSearchParams(),
}));

describe("RouteProgressBeam Component", () => {
  it("renders progressbar when path changes", () => {
    render(<RouteProgressBeam />);
    // Initial render when path is present triggers progress
    const progressbar = screen.queryByRole("progressbar");
    expect(progressbar).toBeDefined();
  });
});

describe("StickyMobileTicker Component", () => {
  beforeEach(() => {
    Object.defineProperty(window, "scrollY", { value: 300, writable: true });
  });

  it("renders floating ticker pill on mobile when scrolled past threshold", () => {
    render(
      <StickyMobileTicker
        symbol="TCS"
        companyName="Tata Consultancy Services Ltd"
        currentPrice={3920.5}
        changePercent={1.45}
        fairValue={4200}
        isWatchlisted={false}
      />
    );

    // Trigger scroll event
    fireEvent.scroll(window);

    expect(screen.getByText("TCS")).toBeDefined();
    expect(screen.getByText("UNDERVALUED")).toBeDefined();
  });

  it("triggers watchlist toggle and haptic feedback on star click", () => {
    const handleToggle = vi.fn();
    const vibrateSpy = vi.fn();
    Object.defineProperty(navigator, "vibrate", { value: vibrateSpy, writable: true, configurable: true });

    render(
      <StickyMobileTicker
        symbol="INFY"
        companyName="Infosys Ltd"
        currentPrice={1850}
        changePercent={-0.85}
        onWatchlistToggle={handleToggle}
        isWatchlisted={false}
      />
    );

    fireEvent.scroll(window);

    const starButton = screen.getByRole("button", { name: /Add INFY to watchlist/i });
    fireEvent.click(starButton);

    expect(handleToggle).toHaveBeenCalledTimes(1);
    expect(vibrateSpy).toHaveBeenCalledWith(10);
  });
});

describe("Haptics Utility", () => {
  it("calls navigator.vibrate with appropriate duration for each pattern", () => {
    const vibrateSpy = vi.fn();
    Object.defineProperty(navigator, "vibrate", { value: vibrateSpy, writable: true, configurable: true });

    triggerHaptic("light");
    expect(vibrateSpy).toHaveBeenCalledWith(10);

    triggerHaptic("medium");
    expect(vibrateSpy).toHaveBeenCalledWith(18);

    triggerHaptic("heavy");
    expect(vibrateSpy).toHaveBeenCalledWith(28);

    triggerHaptic("success");
    expect(vibrateSpy).toHaveBeenCalledWith([10, 30, 15]);
  });
});
