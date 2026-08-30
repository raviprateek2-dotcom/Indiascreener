import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

import { LandingScreenerPreview } from "../LandingScreenerPreview";
import type { ScreenerPreset, ScreenerRunResult } from "@/lib/types";

const mocks = vi.hoisted(() => ({
  fetchScreenerPresets: vi.fn(),
  runScreen: vi.fn(),
}));

vi.mock("@/lib/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session")>();
  return { ...actual, ...mocks };
});

const QUALITY_COMPOUNDERS_QUERY = {
  type: "group",
  logic: "AND",
  conditions: [
    { type: "condition", metric: "roe", operator: "gte", value: 15 },
    { type: "condition", metric: "roce", operator: "gte", value: 15 },
    { type: "condition", metric: "debt_to_equity", operator: "lt", value: 0.5 },
  ],
};

const PRESETS: ScreenerPreset[] = [
  {
    slug: "quality-compounders",
    name: "Quality Compounders",
    description:
      "High, capital-efficient returns with conservative leverage: ROE >= 15%, ROCE >= 15%, Debt/Equity < 0.5.",
    type: "fundamental",
    query: QUALITY_COMPOUNDERS_QUERY,
  },
  {
    slug: "value-picks",
    name: "Value Picks",
    description: "Cheap relative to earnings and book value: PE < 15, Price/Book < 3.",
    type: "fundamental",
    query: {},
  },
];

function runResult(overrides: Partial<ScreenerRunResult> = {}): ScreenerRunResult {
  return {
    results: [
      { symbol: "ZOMATO", name: "Zomato Ltd", sector: "Consumer Services", close: 210.5, roe: 18.2, pe: 45.1 },
      { symbol: "COALINDIA", name: "Coal India Ltd", sector: "Energy", close: 410.2, roe: 45.3, pe: 8.2 },
    ],
    total_matched: 2,
    returned: 2,
    snapshot_refreshed_at: "2026-08-25T06:00:00Z",
    disclaimer: "Informational only.",
    empty_state_hint: null,
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchScreenerPresets.mockResolvedValue(PRESETS);
  mocks.runScreen.mockResolvedValue(runResult());
});

describe("LandingScreenerPreview", () => {
  it("runs the real quality-compounders preset query, not a hardcoded array", async () => {
    render(<LandingScreenerPreview />);
    await waitFor(() =>
      expect(mocks.runScreen).toHaveBeenCalledWith(
        expect.objectContaining({ query: QUALITY_COMPOUNDERS_QUERY }),
      ),
    );
  });

  it("renders real fetched rows, not the old static sample companies", async () => {
    render(<LandingScreenerPreview />);
    expect(await screen.findByText("ZOMATO")).toBeInTheDocument();
    expect(screen.getByText("COALINDIA")).toBeInTheDocument();
    expect(screen.queryByText("TCS")).not.toBeInTheDocument();
  });

  it("shows the preset's real name and description, not hand-typed copy", async () => {
    render(<LandingScreenerPreview />);
    expect(await screen.findByText(/Quality Compounders/)).toBeInTheDocument();
    expect(
      screen.getByText(/ROE >= 15%, ROCE >= 15%, Debt\/Equity < 0.5/),
    ).toBeInTheDocument();
  });

  it("shows an error message rather than hanging when the fetch fails", async () => {
    mocks.runScreen.mockRejectedValue(new Error("boom"));
    render(<LandingScreenerPreview />);
    await screen.findByText(/couldn't be loaded right now/i);
  });

  it("does not render a 1D change column", async () => {
    render(<LandingScreenerPreview />);
    await screen.findByText("ZOMATO");
    expect(screen.queryByText(/1D Change/)).not.toBeInTheDocument();
  });

  it("flags stale data when the snapshot is old", async () => {
    mocks.runScreen.mockResolvedValue(runResult({ snapshot_refreshed_at: "2020-01-01T00:00:00Z" }));
    render(<LandingScreenerPreview />);
    await screen.findByText(/last refreshed/i);
  });

  it("shows 'updating' (not 'no records') when the snapshot cache is cold", async () => {
    // Cold cache right after a restart: 0 rows AND a null refresh timestamp.
    mocks.runScreen.mockResolvedValue(
      runResult({ results: [], total_matched: 0, returned: 0, snapshot_refreshed_at: null }),
    );
    render(<LandingScreenerPreview />);
    expect(await screen.findByText(/figures are updating/i)).toBeInTheDocument();
    expect(screen.queryByText(/no records found/i)).not.toBeInTheDocument();
  });

  it("shows the genuine empty state when a warm snapshot truly matches nothing", async () => {
    // 0 rows but a REAL refresh timestamp -> the filter genuinely matched
    // nothing, so the table's own empty state is correct here.
    mocks.runScreen.mockResolvedValue(
      runResult({ results: [], total_matched: 0, returned: 0, snapshot_refreshed_at: "2026-08-28T06:00:00Z" }),
    );
    render(<LandingScreenerPreview />);
    expect(await screen.findByText(/no records found/i)).toBeInTheDocument();
    expect(screen.queryByText(/figures are updating/i)).not.toBeInTheDocument();
  });
});
