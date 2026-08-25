import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

import { LandingPage } from "../home/LandingPage";
import { LandingScreenerPreview } from "../home/LandingScreenerPreview";
import { PersonalizedDashboard } from "../home/PersonalizedDashboard";
import { MethodologyDisclosure } from "../MethodologyDisclosure";
import { MobileBottomNav } from "../MobileBottomNav";
import type { MarketIndicesResponse, Movers, ScreenerPreset } from "@/lib/types";

// LandingPage and LandingScreenerPreview fetch real preset/screener data
// (see home/__tests__/LandingScreenerPreview.test.tsx for full coverage of
// that behavior) — mocked here too so this file's assertions don't depend
// on network timing or stale hardcoded content.
const sessionMocks = vi.hoisted(() => ({
  fetchScreenerPresets: vi.fn(),
  runScreen: vi.fn(),
}));

vi.mock("@/lib/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session")>();
  return { ...actual, ...sessionMocks };
});

const QUALITY_COMPOUNDERS_PRESET: ScreenerPreset = {
  slug: "quality-compounders",
  name: "Quality Compounders",
  description: "High, capital-efficient returns with conservative leverage: ROE >= 15%, ROCE >= 15%, Debt/Equity < 0.5.",
  type: "fundamental",
  query: { type: "group", logic: "AND", conditions: [] },
};

sessionMocks.fetchScreenerPresets.mockResolvedValue([QUALITY_COMPOUNDERS_PRESET]);
sessionMocks.runScreen.mockResolvedValue({
  results: [{ symbol: "ZOMATO", name: "Zomato Ltd", sector: "Consumer Services", close: 210.5, roe: 18.2, pe: 45.1 }],
  total_matched: 1,
  returned: 1,
  snapshot_refreshed_at: "2026-08-25T06:00:00Z",
  disclaimer: "Informational only.",
  empty_state_hint: null,
});

const mockIndices: MarketIndicesResponse = {
  benchmarks: [
    {
      index_name: "NIFTY 50",
      display_name: "Nifty 50",
      level: 24800.5,
      change: 210.0,
      pct_change: 0.85,
      high: 24850.0,
      low: 24600.0,
      sparkline: [24600, 24650, 24700, 24750, 24800.5],
      advances: 35,
      declines: 15,
      unchanged: 0,
      constituent_count: 50,
      rs_vs_nifty500: 0.1,
      is_outperforming: true,
    },
  ],
  sectorals: [],
  nifty500_ret: 0.75,
  snapshot_refreshed_at: "2026-08-24T10:00:00Z",
  disclaimer: "Informational only",
};

const mockMovers: Movers = {
  gainers: [],
  losers: [],
  ranked_from: 500,
  total: 500,
  snapshot_refreshed_at: "2026-08-24T10:00:00Z",
  disclaimer: "Informational only",
};

describe("Phase 4 & 5 Experience and Signature Components", () => {
  describe("LandingPage & LandingScreenerPreview", () => {
    it("renders hero value proposition, competitor comparison, and CTA", () => {
      render(<LandingPage />);
      expect(screen.getByRole("heading", { level: 1, name: /Research Indian equities/i })).toBeInTheDocument();
      expect(screen.getByText(/Zero Sponsored Tips/i)).toBeInTheDocument();
      expect(screen.getByText(/Institutional Forensic Audits/i)).toBeInTheDocument();
      expect(screen.getByText(/Engineered for Serious Indian Investors/i)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /Launch Screener/i })).toHaveAttribute("href", "/screener");
    });

    it("renders live screener compounders preview with DataTable", async () => {
      render(<LandingScreenerPreview />);
      expect(await screen.findByText(/Quality Compounders/i)).toBeInTheDocument();
      expect(await screen.findByText("ZOMATO")).toBeInTheDocument();
    });
  });

  describe("PersonalizedDashboard", () => {
    it("renders command strip, benchmarks, and quick screens", () => {
      render(
        <PersonalizedDashboard
          indices={mockIndices}
          movers={mockMovers}
          quickScreens={[{ slug: "high-roe", name: "High ROE", description: "Desc", match_count: 42 }]}
        />
      );
      expect(screen.getByRole("heading", { level: 1, name: "Market Dashboard" })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /My Watchlist/i })).toHaveAttribute("href", "/watchlist");
      expect(screen.getByRole("link", { name: /My Portfolio/i })).toHaveAttribute("href", "/portfolio");
    });
  });

  describe("MethodologyDisclosure Component", () => {
    it("toggles calculation breakdown, formula, and data source", () => {
      render(
        <MethodologyDisclosure
          title="Altman Z-Score"
          formula="Z = 1.2*X1 + 1.4*X2 + 3.3*X3 + 0.6*X4 + 0.999*X5"
          source="BSE Annual Filings"
          threshold="Z > 2.9 (Safe Zone)"
          interpretation="Measures probability of corporate insolvency."
        />
      );

      const toggleButton = screen.getByRole("button", { name: /How it's calculated/i });
      expect(screen.queryByText("Altman Z-Score")).not.toBeInTheDocument();

      fireEvent.click(toggleButton);
      expect(screen.getByText("Altman Z-Score")).toBeInTheDocument();
      expect(screen.getByText(/Z = 1.2\*X1/)).toBeInTheDocument();
      expect(screen.getByText("BSE Annual Filings")).toBeInTheDocument();
      expect(screen.getByText("Z > 2.9 (Safe Zone)")).toBeInTheDocument();
    });
  });

  describe("MobileBottomNav Component", () => {
    it("renders navigation bar with 5 primary mobile destinations", () => {
      render(<MobileBottomNav />);
      expect(screen.getByRole("navigation", { name: "Mobile navigation bar" })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Screener" })).toHaveAttribute("href", "/screener");
      expect(screen.getByRole("link", { name: "Sectors" })).toHaveAttribute("href", "/market");
      expect(screen.getByRole("link", { name: "Watchlist" })).toHaveAttribute("href", "/watchlist");
      expect(screen.getByRole("link", { name: "Portfolio" })).toHaveAttribute("href", "/portfolio");
      expect(screen.getByRole("link", { name: "Community" })).toHaveAttribute("href", "/discover");
    });
  });
});
