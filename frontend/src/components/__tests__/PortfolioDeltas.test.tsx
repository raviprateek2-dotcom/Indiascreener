import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { PortfolioDeltas } from "../PortfolioDeltas";
import { ThemeProvider } from "../ThemeProvider";
import type { AllocationRow, DividendFinancialYear, PortfolioMover } from "@/lib/types";

// PortfolioDeltas's Donut reads the theme via useThemeColors -> useTheme,
// which throws outside a ThemeProvider -- same requirement as
// ShareholdingTrend.test.tsx.
function renderDeltas(props: Parameters<typeof PortfolioDeltas>[0]) {
  return render(
    <ThemeProvider>
      <PortfolioDeltas {...props} />
    </ThemeProvider>,
  );
}

const industryRows: AllocationRow[] = [
  { label: "Information Technology", value: 2000, pct: 66.67 },
  { label: "Financial Services", value: 1000, pct: 33.33 },
];

const bandRows: AllocationRow[] = [{ label: "Large Cap", value: 3000, pct: 100 }];

const gainers: PortfolioMover[] = [
  { symbol: "ZQGAIN", unrealized_pnl_pct: 25.5, unrealized_pnl: 500, market_value: 1500 },
];
const losers: PortfolioMover[] = [
  { symbol: "ZQLOSS", unrealized_pnl_pct: -10.0, unrealized_pnl: -100, market_value: 900 },
];

const dividendYears: DividendFinancialYear[] = [
  { financial_year: "2024-2025", total: 200, by_symbol: [{ symbol: "TCS", amount: 200 }] },
  { financial_year: "2025-2026", total: 350, by_symbol: [{ symbol: "TCS", amount: 350 }] },
];

describe("PortfolioDeltas", () => {
  it("lists allocation by industry with value and percentage", () => {
    renderDeltas({
      allocation: { by_industry: industryRows, by_market_cap_band: bandRows, excluded_symbols: [] },
      movers: { gainers: [], losers: [], ranked_from: 0, total: 0 },
      dividends: { by_financial_year: [] },
    });
    expect(screen.getByText("Information Technology")).toBeInTheDocument();
    expect(screen.getByText(/₹2,000\.00 · 66\.7%/)).toBeInTheDocument();
  });

  it("notes holdings excluded from allocation for lacking a live price", () => {
    renderDeltas({
      allocation: { by_industry: industryRows, by_market_cap_band: bandRows, excluded_symbols: ["ZQNOPRICE"] },
      movers: { gainers: [], losers: [], ranked_from: 0, total: 0 },
      dividends: { by_financial_year: [] },
    });
    expect(screen.getByText(/excludes zqnoprice/i)).toBeInTheDocument();
  });

  it("shows a neutral empty state rather than a blank donut when nothing is priced", () => {
    renderDeltas({
      allocation: { by_industry: [], by_market_cap_band: [], excluded_symbols: ["ZQNOPRICE"] },
      movers: { gainers: [], losers: [], ranked_from: 0, total: 0 },
      dividends: { by_financial_year: [] },
    });
    expect(screen.getAllByText(/no priced holdings to allocate yet/i)).toHaveLength(2);
  });

  it("ranks gainers and losers with direction carried by Delta, not colour alone", () => {
    renderDeltas({
      allocation: { by_industry: [], by_market_cap_band: [], excluded_symbols: [] },
      movers: { gainers, losers, ranked_from: 2, total: 2 },
      dividends: { by_financial_year: [] },
    });
    expect(screen.getByRole("link", { name: "ZQGAIN" })).toHaveAttribute(
      "href",
      "/stocks/ZQGAIN",
    );
    expect(screen.getByText(/ 25\.5\d* percent/i)).toBeInTheDocument();
    expect(screen.getByText(/ 10(\.\d+)? percent/i)).toBeInTheDocument();
  });

  it("states when no holding could be ranked, rather than an empty section", () => {
    renderDeltas({
      allocation: { by_industry: [], by_market_cap_band: [], excluded_symbols: [] },
      movers: { gainers: [], losers: [], ranked_from: 0, total: 3 },
      dividends: { by_financial_year: [] },
    });
    expect(screen.getByText(/no holding has a live price to rank yet/i)).toBeInTheDocument();
  });

  it("lists dividend totals per financial year, newest first", () => {
    renderDeltas({
      allocation: { by_industry: [], by_market_cap_band: [], excluded_symbols: [] },
      movers: { gainers: [], losers: [], ranked_from: 0, total: 0 },
      dividends: { by_financial_year: dividendYears },
    });
    const rows = screen.getAllByRole("row").slice(1); // drop header row
    // rows[0] = FY 2025-2026 total, rows[1] = TCS breakdown, rows[2] = FY 2024-2025 total, rows[3] = TCS breakdown
    expect(within(rows[0]).getByText("2025-2026")).toBeInTheDocument();
    expect(within(rows[0]).getByText("₹350.00")).toBeInTheDocument();
    expect(within(rows[1]).getByText("TCS")).toBeInTheDocument();
    expect(within(rows[2]).getByText("2024-2025")).toBeInTheDocument();
  });

  it("states plainly when no dividend data applies yet", () => {
    renderDeltas({
      allocation: { by_industry: [], by_market_cap_band: [], excluded_symbols: [] },
      movers: { gainers: [], losers: [], ranked_from: 0, total: 0 },
      dividends: { by_financial_year: [] },
    });
    expect(screen.getByText(/no dividends recorded against shares held/i)).toBeInTheDocument();
  });

  it("names the market-cap band thresholds as an approximation, not the official AMFI classification", () => {
    renderDeltas({
      allocation: { by_industry: [], by_market_cap_band: [], excluded_symbols: [] },
      movers: { gainers: [], losers: [], ranked_from: 0, total: 0 },
      dividends: { by_financial_year: [] },
    });
    expect(screen.getByText(/not the official categorisation/i)).toBeInTheDocument();
  });

  it("never renders scoring, rating, or buy/sell/hold language", () => {
    renderDeltas({
      allocation: { by_industry: industryRows, by_market_cap_band: bandRows, excluded_symbols: [] },
      movers: { gainers, losers, ranked_from: 2, total: 2 },
      dividends: { by_financial_year: dividendYears },
    });
    const body = document.body.textContent ?? "";
    expect(body).not.toMatch(/\b(buy|sell|score|recommend)\b/i);
  });
});
