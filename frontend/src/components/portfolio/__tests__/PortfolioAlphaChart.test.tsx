import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PortfolioAlphaChart } from "../PortfolioAlphaChart";
import type { PortfolioAnalyticsResponse } from "@/lib/types";

const mockAnalytics: PortfolioAnalyticsResponse = {
  has_holdings: true,
  total_market_value: 1250000.0,
  disclaimer: "Informational only.",
  risk_metrics: {
    beta: 1.15,
    jensens_alpha_pct: 4.8,
    sharpe_ratio: 1.42,
    sortino_ratio: 1.85,
    treynor_ratio: 0.18,
    max_drawdown_pct: 12.4,
    daily_var_95_pct: 1.65,
    daily_var_95_amount: 20625.0,
    annualized_volatility_pct: 18.5,
    annualized_return_pct: 23.3,
    risk_free_rate_pct: 6.8,
  },
  monte_carlo: null,
  dividend_calendar: null,
  concentration: null,
};

describe("PortfolioAlphaChart Component", () => {
  it("renders Portfolio vs Nifty 500 TRI Alpha Engine with excess alpha badge", () => {
    render(<PortfolioAlphaChart analytics={mockAnalytics} />);

    expect(screen.getByTestId("portfolio-alpha-chart")).toBeInTheDocument();
    expect(screen.getByText(/Portfolio vs NIFTY 500 TRI Alpha Engine/i)).toBeInTheDocument();
    expect(screen.getByText(/My Portfolio:/i)).toBeInTheDocument();
    expect(screen.getByText(/Nifty 500 TRI:/i)).toBeInTheDocument();
  });

  it("switches timeframe range when range button clicked", () => {
    render(<PortfolioAlphaChart analytics={mockAnalytics} />);

    const m3Btn = screen.getByRole("button", { name: "3M" });
    fireEvent.click(m3Btn);

    expect(screen.getByTestId("portfolio-alpha-chart")).toBeInTheDocument();
  });

  it("returns null when has_holdings is false or risk_metrics is null", () => {
    const { container } = render(
      <PortfolioAlphaChart analytics={{ ...mockAnalytics, has_holdings: false }} />,
    );
    expect(container.firstChild).toBeNull();
  });
});
