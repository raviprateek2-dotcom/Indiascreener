"use client";

import React from "react";
import type { FinancialHealth } from "@/lib/types";

interface FinancialHealthSummaryProps {
  health: FinancialHealth;
}

export function FinancialHealthSummary({ health }: FinancialHealthSummaryProps) {
  const { pros, cons } = health;

  if (pros.length === 0 && cons.length === 0) {
    return null;
  }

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
      data-testid="financial-health-summary"
    >
      <div>
        <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "rgb(var(--color-text-primary))" }}>
          Financial Health & Key Factors
        </h3>
        <p style={{ margin: "0.2rem 0 0", fontSize: "0.78rem", color: "rgb(var(--color-text-secondary))" }}>
          Algorithmic analysis of balance sheet solvency, cash flows, and margin stability
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: "1rem",
        }}
      >
        {/* Strengths / Pros */}
        <div
          style={{
            padding: "1rem",
            borderRadius: "var(--radius-md, 8px)",
            border: "1px solid rgb(var(--color-gain) / 0.2)",
            background: "rgb(var(--color-gain) / 0.03)",
            display: "flex",
            flexDirection: "column",
            gap: "0.5rem",
          }}
        >
          <div
            style={{
              fontSize: "0.85rem",
              fontWeight: 700,
              color: "rgb(var(--color-gain))",
              display: "flex",
              alignItems: "center",
              gap: "0.4rem",
            }}
          >
            <span>✓</span> Financial Strengths & Catalysts ({pros.length})
          </div>
          {pros.length > 0 ? (
            <ul
              style={{
                margin: 0,
                paddingLeft: "1.2rem",
                display: "flex",
                flexDirection: "column",
                gap: "0.4rem",
              }}
            >
              {pros.map((item, idx) => (
                <li key={idx} style={{ fontSize: "0.8rem", color: "rgb(var(--color-text-primary))", lineHeight: 1.4 }}>
                  {item}
                </li>
              ))}
            </ul>
          ) : (
            <p style={{ margin: 0, fontSize: "0.78rem", color: "rgb(var(--color-text-secondary))" }}>
              No major financial catalysts identified in recent reporting periods.
            </p>
          )}
        </div>

        {/* Risks / Cons */}
        <div
          style={{
            padding: "1rem",
            borderRadius: "var(--radius-md, 8px)",
            border: "1px solid rgb(var(--color-loss) / 0.2)",
            background: "rgb(var(--color-loss) / 0.03)",
            display: "flex",
            flexDirection: "column",
            gap: "0.5rem",
          }}
        >
          <div
            style={{
              fontSize: "0.85rem",
              fontWeight: 700,
              color: "rgb(var(--color-loss))",
              display: "flex",
              alignItems: "center",
              gap: "0.4rem",
            }}
          >
            <span>⚠</span> Risk Factors & Watchouts ({cons.length})
          </div>
          {cons.length > 0 ? (
            <ul
              style={{
                margin: 0,
                paddingLeft: "1.2rem",
                display: "flex",
                flexDirection: "column",
                gap: "0.4rem",
              }}
            >
              {cons.map((item, idx) => (
                <li key={idx} style={{ fontSize: "0.8rem", color: "rgb(var(--color-text-primary))", lineHeight: 1.4 }}>
                  {item}
                </li>
              ))}
            </ul>
          ) : (
            <p style={{ margin: 0, fontSize: "0.78rem", color: "rgb(var(--color-text-secondary))" }}>
              Clean profile: No major debt, leverage, or working capital red flags detected.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
