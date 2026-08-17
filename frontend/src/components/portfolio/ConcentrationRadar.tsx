"use client";

import React from "react";
import type { PortfolioConcentration } from "@/lib/types";

interface ConcentrationRadarProps {
  data: PortfolioConcentration;
}

export function ConcentrationRadar({ data }: ConcentrationRadarProps) {
  const { top3_weight_pct, top5_weight_pct, sector_weights, cap_tier_weights, alerts } = data;

  return (
    <div
      style={{
        borderRadius: "var(--radius-lg, 12px)",
        border: "1px solid var(--color-border)",
        background: "var(--color-surface)",
        padding: "1.25rem",
        display: "flex",
        flexDirection: "column",
        gap: "1.25rem",
      }}
      data-testid="concentration-radar"
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
        <div>
          <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "var(--color-text)" }}>
            Portfolio Allocation & Concentration Risk
          </h3>
          <p style={{ margin: "0.25rem 0 0", fontSize: "0.8rem", color: "var(--color-muted)" }}>
            Sector weights, market cap distribution, and single-stock exposure thresholds
          </p>
        </div>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <span
            style={{
              fontSize: "0.75rem",
              fontWeight: 600,
              padding: "0.2rem 0.5rem",
              borderRadius: "4px",
              background: top3_weight_pct > 50 ? "var(--color-warning-subtle, rgba(245,158,11,0.12))" : "var(--color-bg)",
              border: "1px solid var(--color-border)",
              color: top3_weight_pct > 50 ? "var(--color-warning)" : "var(--color-text)",
            }}
          >
            Top 3: {top3_weight_pct.toFixed(1)}%
          </span>
          <span
            style={{
              fontSize: "0.75rem",
              fontWeight: 600,
              padding: "0.2rem 0.5rem",
              borderRadius: "4px",
              background: top5_weight_pct > 70 ? "var(--color-warning-subtle, rgba(245,158,11,0.12))" : "var(--color-bg)",
              border: "1px solid var(--color-border)",
              color: top5_weight_pct > 70 ? "var(--color-warning)" : "var(--color-text)",
            }}
          >
            Top 5: {top5_weight_pct.toFixed(1)}%
          </span>
        </div>
      </div>

      {/* Alerts */}
      {alerts.length > 0 && (
        <div
          style={{
            padding: "0.75rem 1rem",
            borderRadius: "6px",
            background: "var(--color-warning-subtle, rgba(245,158,11,0.12))",
            border: "1px solid var(--color-warning)",
            color: "var(--color-warning)",
            fontSize: "0.8rem",
            fontWeight: 600,
            display: "flex",
            flexDirection: "column",
            gap: "0.25rem",
          }}
        >
          {alerts.map((a, i) => (
            <div key={i}>⚠️ {a}</div>
          ))}
        </div>
      )}

      {/* Cap Tier Distribution Bar */}
      <div>
        <div style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--color-muted)", marginBottom: "0.35rem" }}>
          Market Cap Exposure
        </div>
        <div
          style={{
            height: "12px",
            borderRadius: "6px",
            background: "var(--color-border)",
            display: "flex",
            overflow: "hidden",
          }}
        >
          {cap_tier_weights.map((ct) => (
            <div
              key={ct.cap_tier}
              style={{
                width: `${ct.weight_pct}%`,
                background:
                  ct.cap_tier === "Large Cap"
                    ? "var(--color-accent)"
                    : ct.cap_tier === "Mid Cap"
                    ? "var(--color-gain)"
                    : "var(--color-warning)",
              }}
              title={`${ct.cap_tier}: ${ct.weight_pct.toFixed(1)}%`}
            />
          ))}
        </div>
        <div style={{ display: "flex", gap: "1rem", marginTop: "0.35rem", fontSize: "0.75rem" }}>
          {cap_tier_weights.map((ct) => (
            <div key={ct.cap_tier} style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
              <span
                style={{
                  width: "8px",
                  height: "8px",
                  borderRadius: "50%",
                  background:
                    ct.cap_tier === "Large Cap"
                      ? "var(--color-accent)"
                      : ct.cap_tier === "Mid Cap"
                      ? "var(--color-gain)"
                      : "var(--color-warning)",
                }}
              />
              <span style={{ color: "var(--color-muted)" }}>{ct.cap_tier}:</span>
              <span style={{ fontWeight: 700, color: "var(--color-text)" }}>{ct.weight_pct.toFixed(1)}%</span>
            </div>
          ))}
        </div>
      </div>

      {/* Sector Weights Grid */}
      <div>
        <div style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--color-muted)", marginBottom: "0.5rem" }}>
          Sector Allocation
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "0.5rem",
          }}
        >
          {sector_weights.map((sec) => (
            <div
              key={sec.sector}
              style={{
                padding: "0.6rem 0.75rem",
                borderRadius: "6px",
                border: "1px solid var(--color-border)",
                background: "var(--color-bg)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--color-text)" }}>
                {sec.sector}
              </span>
              <span
                style={{
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  fontFamily: "monospace",
                  color: sec.weight_pct > 30 ? "var(--color-warning)" : "var(--color-accent)",
                }}
              >
                {sec.weight_pct.toFixed(1)}%
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
