import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { TechnicalScannersPanel } from "../TechnicalScannersPanel";
import { SessionProvider } from "../SessionProvider";
import * as session from "@/lib/session";
import type { TechnicalScanner, TechnicalScannerRunResponse } from "@/lib/types";

const mockScanners: TechnicalScanner[] = [
  {
    slug: "golden-cross",
    name: "Golden Cross (50 EMA > 200 EMA)",
    category: "Bullish Crossover",
    description: "50-day moving average crossing above 200-day moving average",
  },
  {
    slug: "rsi-oversold",
    name: "RSI Oversold (<30)",
    category: "Mean Reversion",
    description: "Relative Strength Index below 30 indicating oversold conditions",
  },
];

const mockRunResult: TechnicalScannerRunResponse = {
  scanner: mockScanners[0],
  total_matched: 2,
  returned: 2,
  snapshot_refreshed_at: "2026-08-25T10:00:00Z",
  disclaimer: "Informational only.",
  results: [
    {
      symbol: "TCS",
      name: "Tata Consultancy Services Ltd",
      sector: "Information Technology",
      close: 3900.0,
      day_change_pct: 1.5,
      rsi_14: 62.5,
      sma_50: 3850.0,
      sma_200: 3700.0,
      volume: 1500000,
    },
    {
      symbol: "INFY",
      name: "Infosys Ltd",
      sector: "Information Technology",
      close: 1650.0,
      day_change_pct: -0.8,
      rsi_14: 48.0,
      sma_50: 1620.0,
      sma_200: 1550.0,
      volume: 3200000,
    },
  ],
};

function renderPanel() {
  return render(
    <SessionProvider>
      <TechnicalScannersPanel />
    </SessionProvider>
  );
}

describe("TechnicalScannersPanel Enhanced Component", () => {
  beforeEach(() => {
    vi.spyOn(session, "fetchTechnicalScanners").mockResolvedValue(mockScanners);
    vi.spyOn(session, "runTechnicalScanner").mockResolvedValue(mockRunResult);
  });

  it("renders scanners panel and loads golden cross by default", async () => {
    renderPanel();

    expect(screen.getByTestId("technical-scanners-panel")).toBeInTheDocument();
    expect(screen.getByText("Institutional Technical Scanners")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("2 Stocks Matched")).toBeInTheDocument();
    });

    expect(screen.getByText("Tata Consultancy Services Ltd")).toBeInTheDocument();
    expect(screen.getByText("Infosys Ltd")).toBeInTheDocument();
  });

  it("links stocks using canonical slug URLs", async () => {
    renderPanel();

    await waitFor(() => {
      expect(screen.getByText("Tata Consultancy Services Ltd")).toBeInTheDocument();
    });

    const tcsLink = screen.getByRole("link", { name: /Tata Consultancy Services Ltd TCS/i });
    expect(tcsLink).toHaveAttribute("href", "/stocks/TCS-tata-consultancy-services-ltd");
  });

  it("sorts scan results when clicking sort column headers", async () => {
    renderPanel();

    await waitFor(() => {
      expect(screen.getByText("Tata Consultancy Services Ltd")).toBeInTheDocument();
    });

    const priceSortBtn = screen.getByRole("button", { name: /Price \(₹\)/i });
    fireEvent.click(priceSortBtn);

    // Initial click defaults to desc (3900 TCS first)
    const rows = screen.getAllByRole("row");
    expect(rows[1]).toHaveTextContent("TCS");

    // Second click toggles to asc (1650 INFY first)
    fireEvent.click(priceSortBtn);
    const rowsAfterToggle = screen.getAllByRole("row");
    expect(rowsAfterToggle[1]).toHaveTextContent("INFY");
  });

  it("filters matched results using search filter input", async () => {
    renderPanel();

    await waitFor(() => {
      expect(screen.getByText("Tata Consultancy Services Ltd")).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText("Search matched stocks...");
    fireEvent.change(searchInput, { target: { value: "INFY" } });

    expect(screen.getByText("Infosys Ltd")).toBeInTheDocument();
    expect(screen.queryByText("Tata Consultancy Services Ltd")).not.toBeInTheDocument();
  });

  it("renders export CSV button and triggers download", async () => {
    renderPanel();

    await waitFor(() => {
      expect(screen.getByText("Tata Consultancy Services Ltd")).toBeInTheDocument();
    });

    const exportBtn = screen.getByRole("button", { name: /Export CSV/i });
    expect(exportBtn).toBeInTheDocument();

    const appendChildSpy = vi.spyOn(document.body, "appendChild");
    fireEvent.click(exportBtn);
    expect(appendChildSpy).toHaveBeenCalled();
  });
});
