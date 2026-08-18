import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { PortfolioRiskMatrix } from "../PortfolioRiskMatrix";
import { MonteCarloChart } from "../MonteCarloChart";
import { DividendCalendarWidget } from "../DividendCalendarWidget";
import { ConcentrationRadar } from "../ConcentrationRadar";
import type {
  PortfolioRiskMetrics,
  MonteCarloSimulation,
  DividendCalendar,
  PortfolioConcentration,
} from "@/lib/types";

// ---------------------------------------------------------------------------
// Shared fixtures
// ---------------------------------------------------------------------------

const RISK_METRICS: PortfolioRiskMetrics = {
  annualized_return_pct: 18.5,
  annualized_volatility_pct: 14.2,
  sharpe_ratio: 0.82,
  sortino_ratio: 1.15,
  treynor_ratio: 11.2,
  beta: 1.05,
  jensens_alpha_pct: 3.4,
  max_drawdown_pct: 11.8,
  daily_var_95_pct: 1.65,
  daily_var_95_amount: 16500,
  risk_free_rate_pct: 6.8,
};

const MONTE_CARLO: MonteCarloSimulation = {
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
    [1000000, 1020000, 1100000],
  ],
};

const DIVIDEND_CALENDAR: DividendCalendar = {
  projected_annual_dividend: 18500,
  portfolio_dividend_yield_pct: 1.85,
  events: [
    { symbol: "RELIANCE", ex_date: "2026-08-15", amount_per_share: 10.0, quantity: 500, estimated_payout: 5000 },
    { symbol: "TCS", ex_date: "2026-09-20", amount_per_share: 28.0, quantity: 200, estimated_payout: 5600 },
  ],
};

const CONCENTRATION: PortfolioConcentration = {
  top3_weight_pct: 45.0,
  top5_weight_pct: 65.0,
  sector_weights: [
    { sector: "Information Technology", weight_pct: 35.0, value_cr: 3.5 },
    { sector: "Energy", weight_pct: 25.0, value_cr: 2.5 },
    { sector: "Financials", weight_pct: 20.0, value_cr: 2.0 },
  ],
  cap_tier_weights: [
    { cap_tier: "Large Cap", weight_pct: 70.0 },
    { cap_tier: "Mid Cap", weight_pct: 20.0 },
    { cap_tier: "Small Cap", weight_pct: 10.0 },
  ],
  alerts: [],
};

// ---------------------------------------------------------------------------
// PortfolioRiskMatrix
// ---------------------------------------------------------------------------

describe("PortfolioRiskMatrix", () => {
  it("renders all six risk metric cards", () => {
    render(<PortfolioRiskMatrix metrics={RISK_METRICS} totalMarketValue={1000000} />);
    expect(screen.getByText("Portfolio Beta (β)")).toBeInTheDocument();
    expect(screen.getByText("Jensen's Alpha (α)")).toBeInTheDocument();
    expect(screen.getByText("Sharpe Ratio")).toBeInTheDocument();
    expect(screen.getByText("Sortino Ratio")).toBeInTheDocument();
    expect(screen.getByText(/Value-at-Risk/)).toBeInTheDocument();
    expect(screen.getByText(/Maximum Drawdown/)).toBeInTheDocument();
  });

  it("displays correct numeric values from props", () => {
    render(<PortfolioRiskMatrix metrics={RISK_METRICS} totalMarketValue={1000000} />);
    expect(screen.getByText("1.05")).toBeInTheDocument();
    expect(screen.getByText("0.82")).toBeInTheDocument();
    expect(screen.getByText("1.15")).toBeInTheDocument();
    expect(screen.getByText("+3.40%")).toBeInTheDocument();
    expect(screen.getByText("-11.80%")).toBeInTheDocument();
  });

  it("shows risk-free rate benchmark badge", () => {
    render(<PortfolioRiskMatrix metrics={RISK_METRICS} totalMarketValue={1000000} />);
    expect(screen.getByText(/6\.8%.*10Y G-Sec/)).toBeInTheDocument();
  });

  it("labels excess outperformance for positive alpha", () => {
    render(<PortfolioRiskMatrix metrics={RISK_METRICS} totalMarketValue={1000000} />);
    expect(screen.getByText("Excess Outperformance")).toBeInTheDocument();
  });

  it("labels underperformance for negative alpha", () => {
    const negAlpha = { ...RISK_METRICS, jensens_alpha_pct: -2.0 };
    render(<PortfolioRiskMatrix metrics={negAlpha} totalMarketValue={1000000} />);
    expect(screen.getByText("Underperforming Benchmark")).toBeInTheDocument();
  });

  it("labels high beta correctly", () => {
    const highBeta = { ...RISK_METRICS, beta: 1.5 };
    render(<PortfolioRiskMatrix metrics={highBeta} totalMarketValue={1000000} />);
    expect(screen.getByText("High Volatility vs Nifty")).toBeInTheDocument();
  });

  it("labels defensive beta correctly", () => {
    const lowBeta = { ...RISK_METRICS, beta: 0.6 };
    render(<PortfolioRiskMatrix metrics={lowBeta} totalMarketValue={1000000} />);
    expect(screen.getByText("Defensive Stance")).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// MonteCarloChart
// ---------------------------------------------------------------------------

describe("MonteCarloChart", () => {
  it("renders the chart container and title", () => {
    render(<MonteCarloChart data={MONTE_CARLO} />);
    expect(screen.getByTestId("monte-carlo-chart")).toBeInTheDocument();
    expect(screen.getByText(/Monte Carlo Portfolio Simulation/)).toBeInTheDocument();
  });

  it("displays simulation count in subtitle", () => {
    render(<MonteCarloChart data={MONTE_CARLO} />);
    expect(screen.getByText(/1,000 stochastic/)).toBeInTheDocument();
  });

  it("shows all five percentile labels", () => {
    render(<MonteCarloChart data={MONTE_CARLO} />);
    expect(screen.getByText(/Worst 5%/)).toBeInTheDocument();
    expect(screen.getByText(/25th Pctl/)).toBeInTheDocument();
    expect(screen.getByText(/50th Pctl \(Expected\)/)).toBeInTheDocument();
    const pctl75 = screen.getAllByText(/75th Pctl/);
    expect(pctl75.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Best 5%/)).toBeInTheDocument();
  });

  it("renders SVG with trajectory paths", () => {
    const { container } = render(<MonteCarloChart data={MONTE_CARLO} />);
    const paths = container.querySelectorAll("svg path");
    expect(paths.length).toBe(MONTE_CARLO.sample_trajectories.length);
  });

  it("renders X axis tick labels", () => {
    render(<MonteCarloChart data={MONTE_CARLO} />);
    expect(screen.getByText("Today")).toBeInTheDocument();
    expect(screen.getByText("1Y (252D)")).toBeInTheDocument();
  });

  it("handles single-point trajectories without crashing", () => {
    const minimal: MonteCarloSimulation = {
      ...MONTE_CARLO,
      sample_trajectories: [[1000000]],
    };
    expect(() => render(<MonteCarloChart data={minimal} />)).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// DividendCalendarWidget
// ---------------------------------------------------------------------------

describe("DividendCalendarWidget", () => {
  it("renders projected annual dividend and yield", () => {
    render(<DividendCalendarWidget data={DIVIDEND_CALENDAR} totalMarketValue={1000000} />);
    expect(screen.getByTestId("dividend-calendar-widget")).toBeInTheDocument();
    expect(screen.getByText("1.85%")).toBeInTheDocument();
  });

  it("renders dividend event rows with correct columns", () => {
    render(<DividendCalendarWidget data={DIVIDEND_CALENDAR} totalMarketValue={1000000} />);
    expect(screen.getByText("RELIANCE")).toBeInTheDocument();
    expect(screen.getByText("TCS")).toBeInTheDocument();
    expect(screen.getByText("₹10.00")).toBeInTheDocument();
    expect(screen.getByText("₹28.00")).toBeInTheDocument();
  });

  it("shows empty state when no dividend events exist", () => {
    const empty: DividendCalendar = {
      projected_annual_dividend: 0,
      portfolio_dividend_yield_pct: 0,
      events: [],
    };
    render(<DividendCalendarWidget data={empty} totalMarketValue={1000000} />);
    expect(screen.getByText(/No corporate dividend distributions/)).toBeInTheDocument();
  });

  it("renders table headers", () => {
    render(<DividendCalendarWidget data={DIVIDEND_CALENDAR} totalMarketValue={1000000} />);
    expect(screen.getByText("Company")).toBeInTheDocument();
    expect(screen.getByText("Ex-Date")).toBeInTheDocument();
    expect(screen.getByText("Per Share")).toBeInTheDocument();
    expect(screen.getByText("Quantity")).toBeInTheDocument();
    expect(screen.getByText("Estimated Payout")).toBeInTheDocument();
  });

  it("handles null ex_date with em dash", () => {
    const nullDate: DividendCalendar = {
      ...DIVIDEND_CALENDAR,
      events: [{ symbol: "HDFC", ex_date: null, amount_per_share: 5.0, quantity: 100, estimated_payout: 500 }],
    };
    render(<DividendCalendarWidget data={nullDate} totalMarketValue={1000000} />);
    expect(screen.getByText("—")).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// ConcentrationRadar
// ---------------------------------------------------------------------------

describe("ConcentrationRadar", () => {
  it("renders sector weights and cap tier distribution", () => {
    render(<ConcentrationRadar data={CONCENTRATION} />);
    expect(screen.getByTestId("concentration-radar")).toBeInTheDocument();
    expect(screen.getByText("Information Technology")).toBeInTheDocument();
    expect(screen.getByText("Energy")).toBeInTheDocument();
    expect(screen.getByText("Financials")).toBeInTheDocument();
    expect(screen.getByText("Large Cap:")).toBeInTheDocument();
    expect(screen.getByText("Mid Cap:")).toBeInTheDocument();
    expect(screen.getByText("Small Cap:")).toBeInTheDocument();
  });

  it("displays top 3 and top 5 badges", () => {
    render(<ConcentrationRadar data={CONCENTRATION} />);
    expect(screen.getByText("Top 3: 45.0%")).toBeInTheDocument();
    expect(screen.getByText("Top 5: 65.0%")).toBeInTheDocument();
  });

  it("does not render alerts section when alerts array is empty", () => {
    const { container } = render(<ConcentrationRadar data={CONCENTRATION} />);
    expect(container.textContent).not.toContain("⚠️");
  });

  it("renders concentration alerts when present", () => {
    const withAlerts: PortfolioConcentration = {
      ...CONCENTRATION,
      alerts: [
        "Single stock RELIANCE exceeds 25% portfolio weight.",
        "Sector IT exceeds 35% concentration threshold.",
      ],
    };
    render(<ConcentrationRadar data={withAlerts} />);
    expect(screen.getByText(/Single stock RELIANCE exceeds 25%/)).toBeInTheDocument();
    expect(screen.getByText(/Sector IT exceeds 35%/)).toBeInTheDocument();
  });

  it("shows correct cap tier percentages", () => {
    render(<ConcentrationRadar data={CONCENTRATION} />);
    expect(screen.getByText("70.0%")).toBeInTheDocument();
    expect(screen.getAllByText("20.0%").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("10.0%")).toBeInTheDocument();
  });
});
