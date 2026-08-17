import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { PortfolioRiskMatrix } from "../PortfolioRiskMatrix";
import { MonteCarloChart } from "../MonteCarloChart";
import { DividendCalendarWidget } from "../DividendCalendarWidget";
import { ConcentrationRadar } from "../ConcentrationRadar";

const MOCK_RISK_METRICS = {
  annualized_return_pct: 18.5,
  annualized_volatility_pct: 14.2,
  sharpe_ratio: 0.82,
  sortino_ratio: 1.15,
  treynor_ratio: 11.2,
  beta: 1.05,
  jensens_alpha_pct: 3.4,
  max_drawdown_pct: 11.8,
  daily_var_95_pct: 1.65,
  daily_var_95_amount: 16500.0,
  risk_free_rate_pct: 6.8,
};

const MOCK_MONTE_CARLO = {
  initial_value: 1000000,
  horizon_days: 252,
  simulations_count: 1000,
  percentiles: {
    p5_bear: 850000,
    p25_lower: 950000,
    p50_median: 1180000,
    p75_upper: 1350000,
    p95_bull: 1620000,
  },
  sample_trajectories: [
    [1000000, 1050000, 1180000],
    [1000000, 980000, 850000],
  ],
};

const MOCK_DIVIDEND_CALENDAR = {
  projected_annual_dividend: 18500,
  portfolio_dividend_yield_pct: 1.85,
  events: [
    {
      symbol: "RELIANCE",
      ex_date: "2026-08-15",
      amount_per_share: 10.0,
      quantity: 500,
      estimated_payout: 5000,
    },
    {
      symbol: "TCS",
      ex_date: "2026-09-20",
      amount_per_share: 28.0,
      quantity: 200,
      estimated_payout: 5600,
    },
  ],
};

const MOCK_CONCENTRATION = {
  top3_weight_pct: 45.0,
  top5_weight_pct: 65.0,
  sector_weights: [
    { sector: "Information Technology", weight_pct: 35.0, value_cr: 3.5 },
    { sector: "Energy", weight_pct: 25.0, value_cr: 2.5 },
  ],
  cap_tier_weights: [
    { cap_tier: "Large Cap", weight_pct: 80.0 },
    { cap_tier: "Mid Cap", weight_pct: 20.0 },
  ],
  alerts: [],
};

describe("Portfolio Risk & Analytics Components", () => {
  it("renders PortfolioRiskMatrix with Beta, Sharpe, Sortino, and VaR", () => {
    render(<PortfolioRiskMatrix metrics={MOCK_RISK_METRICS} totalMarketValue={1000000} />);
    expect(screen.getByTestId("portfolio-risk-matrix")).toBeInTheDocument();
    expect(screen.getByText("Portfolio Beta (β)")).toBeInTheDocument();
    expect(screen.getByText("Sharpe Ratio")).toBeInTheDocument();
    expect(screen.getByText("Sortino Ratio")).toBeInTheDocument();
    expect(screen.getByText("1.05")).toBeInTheDocument();
    expect(screen.getByText("0.82")).toBeInTheDocument();
  });

  it("renders MonteCarloChart with simulation percentiles", () => {
    render(<MonteCarloChart data={MOCK_MONTE_CARLO} />);
    expect(screen.getByTestId("monte-carlo-chart")).toBeInTheDocument();
    expect(screen.getByText(/Monte Carlo Portfolio Simulation/)).toBeInTheDocument();
    expect(screen.getByText(/Worst 5%/)).toBeInTheDocument();
    expect(screen.getByText(/Best 5%/)).toBeInTheDocument();
  });

  it("renders DividendCalendarWidget with projected dividend events", () => {
    render(<DividendCalendarWidget data={MOCK_DIVIDEND_CALENDAR} totalMarketValue={1000000} />);
    expect(screen.getByTestId("dividend-calendar-widget")).toBeInTheDocument();
    expect(screen.getByText("1.85%")).toBeInTheDocument();
    expect(screen.getByText("RELIANCE")).toBeInTheDocument();
    expect(screen.getByText("TCS")).toBeInTheDocument();
  });

  it("renders ConcentrationRadar with sector and cap-tier exposure", () => {
    render(<ConcentrationRadar data={MOCK_CONCENTRATION} />);
    expect(screen.getByTestId("concentration-radar")).toBeInTheDocument();
    expect(screen.getByText("Information Technology")).toBeInTheDocument();
    expect(screen.getByText("Energy")).toBeInTheDocument();
    expect(screen.getByText("Large Cap:")).toBeInTheDocument();
  });
});
