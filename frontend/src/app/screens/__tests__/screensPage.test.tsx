import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import ScreenPresetPage, { generateMetadata } from "../[slug]/page";
import type { Heatmap } from "@/lib/types";

const mockHeatmap: Heatmap = {
  tiles: [
    {
      symbol: "RELIANCE",
      name: "Reliance Industries",
      sector: "Energy",
      close: 2950.0,
      pe: 27.5,
      day_change_pct: 1.25,
      market_cap: 19800000000000,
    },
    {
      symbol: "TCS",
      name: "Tata Consultancy Services",
      sector: "Information Technology",
      close: 3850.0,
      pe: 30.2,
      day_change_pct: -0.45,
      market_cap: 14000000000000,
    },
  ],
  count: 2,
  priced: 2,
  snapshot_refreshed_at: "2026-03-31",
  disclaimer: "SEBI Registered Disclaimer",
};

vi.mock("@/lib/api", () => ({
  fetchHeatmap: vi.fn(async () => mockHeatmap),
}));

describe("Public Screener Preset Page (/screens/[slug])", () => {
  it("generates rich metadata for debt-free-compounders preset", async () => {
    const meta = await generateMetadata({ params: Promise.resolve({ slug: "debt-free-compounders" }) });
    expect(meta.title).toContain("Debt-Free High ROCE Compounders");
    expect(meta.description).toContain("zero debt");
  });

  it("renders screen header, active rules ribbon, and qualifying stocks table", async () => {
    const Page = await ScreenPresetPage({ params: Promise.resolve({ slug: "debt-free-compounders" }) });
    render(Page);

    expect(screen.getByRole("heading", { name: "Debt-Free High ROCE Compounders" })).toBeInTheDocument();
    expect(screen.getByText("Quality Compounders")).toBeInTheDocument();
    expect(screen.getByText("⚡ Clone & Edit in Screener")).toBeInTheDocument();
    expect(screen.getByText("✓ Debt to Equity < 0.10")).toBeInTheDocument();
    expect(screen.getByText("✓ ROCE > 20.0%")).toBeInTheDocument();
    expect(screen.getByText("Reliance Industries")).toBeInTheDocument();
    expect(screen.getByText("Tata Consultancy Services")).toBeInTheDocument();
  });
});
