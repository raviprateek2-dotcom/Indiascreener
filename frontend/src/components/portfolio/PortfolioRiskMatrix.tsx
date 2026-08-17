"use client";

import React from "react";
import type { PortfolioRiskMetrics } from "@/lib/types";
import { formatCurrency, formatPercent } from "@/lib/format";

interface PortfolioRiskMatrixProps {
  metrics: PortfolioRiskMetrics;
  totalMarketValue: number;
}

export function PortfolioRiskMatrix({ metrics, totalMarketValue }: PortfolioRiskMatrixProps) {
  const cards = [
    {
      label: "Portfolio Beta (β)",
      value: metrics.beta.toFixed(2),
      subtext: metrics.beta > 1.2 ? "High Volatility vs Nifty" : metrics.beta < 0.8 ? "Defensive Stance" : "Market-Aligned Risk",
      color: metrics.beta > 1.2 ? "var(--color-warning)" : "var(--color-gain)",
      tooltip: "Sensitivity of portfolio returns relative to the broad market benchmark (Nifty 500 = 1.0).",
    },
    {
      label: "Jensen's Alpha (α)",
      value: `${metrics.jensens_alpha_pct >= 0 ? "+" : ""}${metrics.jensens_alpha_pct.toFixed(2)}%`,
      subtext: metrics.jensens_alpha_pct >= 0 ? "Excess Outperformance" : "Underperforming Benchmark",
      color: metrics.jensens_alpha_pct >= 0 ? "var(--color-gain)" : "var(--color-loss)",
      tooltip: "Risk-adjusted excess return generated over the CAPM expected market return.",
    },
    {
      label: "Sharpe Ratio",
      value: metrics.sharpe_ratio.toFixed(2),
      subtext: metrics.sharpe_ratio >= 1.0 ? "Superior Risk-Return" : metrics.sharpe_ratio >= 0.5 ? "Moderate Efficiency" : "Low Risk-Adjusted Return",
      color: metrics.sharpe_ratio >= 0.8 ? "var(--color-gain)" : "var(--color-warning)",
      tooltip: "Excess return per unit of total portfolio volatility over the 6.8% risk-free rate.",
    },
    {
      label: "Sortino Ratio",
      value: metrics.sortino_ratio.toFixed(2),
      subtext: "Downside Volatility Adjusted",
      color: metrics.sortino_ratio >= 1.0 ? "var(--color-gain)" : "var(--color-accent)",
      tooltip: "Measures return against only harmful downside volatility, penalizing only negative swings.",
    },
    {
      label: "Daily 95% Value-at-Risk (VaR)",
      value: `₹${Math.round(metrics.daily_var_95_amount).toLocaleString("en-IN")}`,
      subtext: `-${metrics.daily_var_95_pct.toFixed(2)}% maximum 1-day loss (95% confidence)`,
      color: "var(--color-loss)",
      tooltip: "The maximum amount of capital expected to be lost on a single trading day under normal conditions with 95% confidence.",
    },
    {
      label: "Maximum Drawdown (1Y)",
      value: `-${metrics.max_drawdown_pct.toFixed(2)}%`,
      subtext: "Peak-to-Trough Decline",
      color: metrics.max_drawdown_pct > 20 ? "var(--color-loss)" : "var(--color-warning)",
      tooltip: "The largest observed percentage loss from a portfolio peak to trough before a new peak is attained.",
    },
  ];

  return (
    <div
      style={{
        borderRadius: "var(--radius-lg, 12px)",
        border: "1px solid var(--color-border)",
        background: "var(--color-surface)",
        padding: "1.25rem",
        display: "flex",
        flexDirection: "column",
        gap: "1rem",
      }}
      data-testid="portfolio-risk-matrix"
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
        <div>
          <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "var(--color-text)" }}>
            Institutional Risk & Factor Engine
          </h3>
          <p style={{ margin: "0.25rem 0 0", fontSize: "0.8rem", color: "var(--color-muted)" }}>
            Bloomberg PORT style factor attribution, downside risk metrics, and 1-day Value at Risk (VaR)
          </p>
        </div>
        <span
          style={{
            fontSize: "0.75rem",
            fontWeight: 600,
            padding: "0.25rem 0.6rem",
            borderRadius: "999px",
            background: "var(--color-bg)",
            border: "1px solid var(--color-border)",
            color: "var(--color-muted)",
          }}
        >
          Rf Benchmark: {metrics.risk_free_rate_pct}% (10Y G-Sec)
        </span>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "0.875rem",
        }}
      >
        {cards.map((c) => (
          <div
            key={c.label}
            style={{
              padding: "0.875rem 1rem",
              borderRadius: "var(--radius-md, 8px)",
              border: "1px solid var(--color-border)",
              background: "var(--color-bg)",
              display: "flex",
              flexDirection: "column",
              gap: "0.35rem",
            }}
            title={c.tooltip}
          >
            <div style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--color-muted)" }}>
              {c.label}
            </div>
            <div style={{ fontSize: "1.3rem", fontWeight: 800, color: c.color, fontFamily: "monospace" }}>
              {c.value}
            </div>
            <div style={{ fontSize: "0.72rem", color: "var(--color-muted)" }}>
              {c.subtext}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
