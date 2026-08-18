"use client";

import React from "react";
import type { MonteCarloSimulation } from "@/lib/types";

interface MonteCarloChartProps {
  data: MonteCarloSimulation;
}

export function MonteCarloChart({ data }: MonteCarloChartProps) {
  const { initial_value, percentiles, sample_trajectories, horizon_days, simulations_count } = data;

  // Chart dimensions
  const width = 800;
  const height = 280;
  const padding = { top: 20, right: 30, bottom: 35, left: 75 };
  const innerW = width - padding.left - padding.right;
  const innerH = height - padding.top - padding.bottom;

  // Compute scale boundaries
  const allValues = [
    initial_value,
    percentiles.p5_bear,
    percentiles.p25_lower,
    percentiles.p50_median,
    percentiles.p75_upper,
    percentiles.p95_bull,
    ...sample_trajectories.flat(),
  ];
  const minVal = Math.min(...allValues) * 0.95;
  const maxVal = Math.max(...allValues) * 1.05;

  const getX = (step: number, totalSteps: number = horizon_days) =>
    padding.left + (step / totalSteps) * innerW;

  const getY = (val: number) =>
    padding.top + innerH - ((val - minVal) / (maxVal - minVal)) * innerH;

  // Construct SVG paths for sample trajectories
  const trajectoryPaths = sample_trajectories.map((traj) => {
    return traj
      .map((val, step) => `${step === 0 ? "M" : "L"} ${getX(step, traj.length - 1)} ${getY(val)}`)
      .join(" ");
  });

  return (
    <div
      style={{
        borderRadius: "var(--radius-lg, 12px)",
        border: "1px solid rgb(var(--color-border))",
        background: "rgb(var(--color-surface))",
        padding: "1.25rem",
        display: "flex",
        flexDirection: "column",
        gap: "1rem",
      }}
      data-testid="monte-carlo-chart"
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
        <div>
          <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "rgb(var(--color-text-primary))" }}>
            Monte Carlo Portfolio Simulation (1Y Horizon)
          </h3>
          <p style={{ margin: "0.25rem 0 0", fontSize: "0.8rem", color: "rgb(var(--color-text-secondary))" }}>
            {simulations_count.toLocaleString()} stochastic Geometric Brownian Motion paths across 252 trading days
          </p>
        </div>
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <span
            style={{
              fontSize: "0.75rem",
              fontWeight: 600,
              padding: "0.2rem 0.5rem",
              borderRadius: "4px",
              background: "rgb(var(--color-gain) / 0.12)",
              color: "rgb(var(--color-gain))",
            }}
          >
            95th Pctl: ₹{Math.round(percentiles.p95_bull).toLocaleString("en-IN")}
          </span>
          <span
            style={{
              fontSize: "0.75rem",
              fontWeight: 600,
              padding: "0.2rem 0.5rem",
              borderRadius: "4px",
              background: "rgb(var(--color-base))",
              border: "1px solid rgb(var(--color-border))",
              color: "rgb(var(--color-text-primary))",
            }}
          >
            Median (50th): ₹{Math.round(percentiles.p50_median).toLocaleString("en-IN")}
          </span>
          <span
            style={{
              fontSize: "0.75rem",
              fontWeight: 600,
              padding: "0.2rem 0.5rem",
              borderRadius: "4px",
              background: "rgb(var(--color-loss) / 0.12)",
              color: "rgb(var(--color-loss))",
            }}
          >
            5th Pctl: ₹{Math.round(percentiles.p5_bear).toLocaleString("en-IN")}
          </span>
        </div>
      </div>

      {/* SVG Chart Container */}
      <div style={{ width: "100%", overflowX: "auto" }}>
        <svg viewBox={`0 0 ${width} ${height}`} style={{ width: "100%", height: "auto", minWidth: "550px" }}>
          {/* Background Grid Lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((pct) => {
            const yVal = minVal + pct * (maxVal - minVal);
            const yPos = getY(yVal);
            return (
              <g key={pct}>
                <line
                  x1={padding.left}
                  y1={yPos}
                  x2={width - padding.right}
                  y2={yPos}
                  stroke="rgb(var(--color-border) / 0.6)"
                  strokeDasharray="4 4"
                />
                <text
                  x={padding.left - 8}
                  y={yPos + 4}
                  textAnchor="end"
                  fontSize="10"
                  fill="rgb(var(--color-text-secondary))"
                  fontFamily="monospace"
                >
                  ₹{(yVal / 1000).toFixed(0)}k
                </text>
              </g>
            );
          })}

          {/* Initial Value Reference Line */}
          <line
            x1={padding.left}
            y1={getY(initial_value)}
            x2={width - padding.right}
            y2={getY(initial_value)}
            stroke="rgb(var(--color-text-secondary))"
            strokeWidth="1.5"
            strokeDasharray="2 2"
          />

          {/* Sample Trajectory Lines */}
          {trajectoryPaths.map((d, idx) => (
            <path
              key={idx}
              d={d}
              fill="none"
              stroke={idx === 0 ? "rgb(var(--color-gain) / 0.7)" : idx === 1 ? "rgb(var(--color-accent) / 0.7)" : idx === 2 ? "rgb(var(--color-loss) / 0.7)" : "rgb(var(--color-border) / 0.3)"}
              strokeWidth={idx < 3 ? "1.5" : "1"}
            />
          ))}

          {/* X Axis Ticks */}
          {[0, 63, 126, 189, 252].map((day) => {
            const xPos = getX(day);
            const label = day === 0 ? "Today" : day === 63 ? "Q1 (3M)" : day === 126 ? "Q2 (6M)" : day === 189 ? "Q3 (9M)" : "1Y (252D)";
            return (
              <g key={day}>
                <line x1={xPos} y1={padding.top + innerH} x2={xPos} y2={padding.top + innerH + 5} stroke="rgb(var(--color-border))" />
                <text
                  x={xPos}
                  y={padding.top + innerH + 18}
                  textAnchor="middle"
                  fontSize="10"
                  fill="rgb(var(--color-text-secondary))"
                >
                  {label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Percentile Legend Summary */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
          gap: "0.5rem",
          fontSize: "0.75rem",
          padding: "0.75rem",
          background: "rgb(var(--color-base))",
          borderRadius: "var(--radius-md, 8px)",
          border: "1px solid rgb(var(--color-border))",
        }}
      >
        <div>
          <span style={{ color: "rgb(var(--color-loss))", fontWeight: 600 }}>5th Pctl (Worst 5%):</span>
          <div style={{ fontWeight: 700, color: "rgb(var(--color-text-primary))", fontFamily: "monospace" }}>
            ₹{Math.round(percentiles.p5_bear).toLocaleString("en-IN")}
          </div>
        </div>
        <div>
          <span style={{ color: "rgb(var(--color-accent-muted))", fontWeight: 600 }}>25th Pctl:</span>
          <div style={{ fontWeight: 700, color: "rgb(var(--color-text-primary))", fontFamily: "monospace" }}>
            ₹{Math.round(percentiles.p25_lower).toLocaleString("en-IN")}
          </div>
        </div>
        <div>
          <span style={{ color: "rgb(var(--color-text-primary))", fontWeight: 600 }}>50th Pctl (Expected):</span>
          <div style={{ fontWeight: 700, color: "rgb(var(--color-accent))", fontFamily: "monospace" }}>
            ₹{Math.round(percentiles.p50_median).toLocaleString("en-IN")}
          </div>
        </div>
        <div>
          <span style={{ color: "rgb(var(--color-gain))", fontWeight: 600 }}>75th Pctl:</span>
          <div style={{ fontWeight: 700, color: "rgb(var(--color-text-primary))", fontFamily: "monospace" }}>
            ₹{Math.round(percentiles.p75_upper).toLocaleString("en-IN")}
          </div>
        </div>
        <div>
          <span style={{ color: "rgb(var(--color-gain))", fontWeight: 600 }}>95th Pctl (Best 5%):</span>
          <div style={{ fontWeight: 700, color: "rgb(var(--color-gain))", fontFamily: "monospace" }}>
            ₹{Math.round(percentiles.p95_bull).toLocaleString("en-IN")}
          </div>
        </div>
      </div>
    </div>
  );
}
