import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { TechnicalScannersPanel } from "../TechnicalScannersPanel";
import { SessionProvider } from "../SessionProvider";
import * as session from "@/lib/session";
import type { TechnicalScanner, TechnicalScannerRunResponse } from "@/lib/types";

const mockScanners: TechnicalScanner[] = [
  {
    slug: "golden-cross",
    name: "Golden Cross (50 EMA > 200 EMA)",
    description: "50-day EMA crosses above the 200-day EMA indicating bullish medium-term trend reversal.",
    category: "Crossover",
  },
  {
    slug: "rsi-oversold",
    name: "RSI Oversold (RSI 14 < 30)",
    description: "RSI 14-day momentum oscillator drops below 30 indicating deeply oversold territory.",
    category: "Momentum",
  },
  {
    slug: "volume-spike",
    name: "Volume Surge (Volume > 2.5x 20D Avg)",
    description: "Daily trading volume spikes over 2.5 times the 20-day average volume.",
    category: "Volume",
  },
];

const mockRunResponse: TechnicalScannerRunResponse = {
  scanner: mockScanners[0],
  results: [
    {
      symbol: "TCS",
      name: "Tata Consultancy Services Ltd",
      sector: "Information Technology",
      close: 4250.0,
      day_change_pct: 1.85,
      rsi_14: 62.4,
      sma_50: 4120.0,
      sma_200: 3890.0,
      volume: 2450000,
    },
    {
      symbol: "INFY",
      name: "Infosys Ltd",
      sector: "Information Technology",
      close: 1820.0,
      day_change_pct: -0.45,
      rsi_14: 54.1,
      sma_50: 1780.0,
      sma_200: 1650.0,
      volume: 4890000,
    },
  ],
  total_matched: 2,
  returned: 2,
  snapshot_refreshed_at: "2026-08-21T10:00:00Z",
  disclaimer: "Informational only.",
};

describe("TechnicalScannersPanel Component", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(session, "fetchCurrentUser").mockResolvedValue(null);
    vi.spyOn(session, "fetchTechnicalScanners").mockResolvedValue(mockScanners);
    vi.spyOn(session, "runTechnicalScanner").mockResolvedValue(mockRunResponse);
  });

  it("renders header, categories, and scanner presets", async () => {
    render(
      <SessionProvider>
        <TechnicalScannersPanel />
      </SessionProvider>
    );

    expect(screen.getByTestId("technical-scanners-panel")).toBeInTheDocument();
    expect(screen.getByText("Institutional Technical Scanners")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/Golden Cross/i)).toBeInTheDocument();
      expect(screen.getByText(/RSI Oversold/i)).toBeInTheDocument();
      expect(screen.getByText(/Volume Surge/i)).toBeInTheDocument();
    });
  });

  it("executes scanner and displays matched stock results", async () => {
    render(
      <SessionProvider>
        <TechnicalScannersPanel />
      </SessionProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("Tata Consultancy Services Ltd")).toBeInTheDocument();
      expect(screen.getByText("TCS")).toBeInTheDocument();
      expect(screen.getByText("Infosys Ltd")).toBeInTheDocument();
      expect(screen.getByText("INFY")).toBeInTheDocument();
      expect(screen.getByText("2 Stocks Matched")).toBeInTheDocument();
    });
  });

  it("filters matched stocks using the search input", async () => {
    render(
      <SessionProvider>
        <TechnicalScannersPanel />
      </SessionProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("TCS")).toBeInTheDocument();
      expect(screen.getByText("INFY")).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(/Search matched stocks.../i);
    fireEvent.change(searchInput, { target: { value: "TCS" } });

    expect(screen.getByText("TCS")).toBeInTheDocument();
    expect(screen.queryByText("Infosys Ltd")).not.toBeInTheDocument();
  });
});
