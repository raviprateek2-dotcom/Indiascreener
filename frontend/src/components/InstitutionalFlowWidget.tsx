"use client";

import React from "react";
import type { InstitutionalFlowResponse } from "@/lib/types";

interface InstitutionalFlowWidgetProps {
  data: InstitutionalFlowResponse;
}

export function InstitutionalFlowWidget({ data }: InstitutionalFlowWidgetProps) {
  const { timeline, fii_net_drift_1y, dii_net_drift_1y } = data;

  if (!timeline || timeline.length === 0) return null;

  const latest = timeline[timeline.length - 1];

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
      data-testid="institutional-flow-widget"
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
        <div>
          <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "var(--color-text)" }}>
            Institutional Ownership & Smart-Money Flows
          </h3>
          <p style={{ margin: "0.2rem 0 0", fontSize: "0.78rem", color: "var(--color-muted)" }}>
            Quarterly aggregate FII, DII, and Promoter holding dynamics across the Nifty 500
          </p>
        </div>

        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <span
            style={{
              fontSize: "0.75rem",
              fontWeight: 700,
              padding: "0.25rem 0.6rem",
              borderRadius: "999px",
              background: fii_net_drift_1y >= 0 ? "var(--color-gain-subtle, rgba(34, 197, 94, 0.15))" : "var(--color-loss-subtle, rgba(239, 68, 68, 0.15))",
              color: fii_net_drift_1y >= 0 ? "var(--color-gain)" : "var(--color-loss)",
            }}
          >
            FII 1Y Drift: {fii_net_drift_1y >= 0 ? `+${fii_net_drift_1y}%` : `${fii_net_drift_1y}%`}
          </span>
          <span
            style={{
              fontSize: "0.75rem",
              fontWeight: 700,
              padding: "0.25rem 0.6rem",
              borderRadius: "999px",
              background: dii_net_drift_1y >= 0 ? "var(--color-gain-subtle, rgba(34, 197, 94, 0.15))" : "var(--color-loss-subtle, rgba(239, 68, 68, 0.15))",
              color: dii_net_drift_1y >= 0 ? "var(--color-gain)" : "var(--color-loss)",
            }}
          >
            DII 1Y Drift: {dii_net_drift_1y >= 0 ? `+${dii_net_drift_1y}%` : `${dii_net_drift_1y}%`}
          </span>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
          gap: "0.75rem",
        }}
      >
        <div style={{ padding: "0.75rem", borderRadius: "6px", background: "var(--color-bg)", border: "1px solid var(--color-border)" }}>
          <span style={{ fontSize: "0.72rem", color: "var(--color-muted)" }}>Foreign Inst. (FII)</span>
          <div style={{ fontSize: "1.2rem", fontWeight: 800, color: "var(--color-accent)" }}>
            {latest.avg_fii_pct.toFixed(1)}%
          </div>
          <span style={{ fontSize: "0.68rem", color: "var(--color-muted)" }}>Average portfolio stake</span>
        </div>

        <div style={{ padding: "0.75rem", borderRadius: "6px", background: "var(--color-bg)", border: "1px solid var(--color-border)" }}>
          <span style={{ fontSize: "0.72rem", color: "var(--color-muted)" }}>Domestic Inst. (DII)</span>
          <div style={{ fontSize: "1.2rem", fontWeight: 800, color: "var(--color-gain)" }}>
            {latest.avg_dii_pct.toFixed(1)}%
          </div>
          <span style={{ fontSize: "0.68rem", color: "var(--color-muted)" }}>Mutual funds & insurers</span>
        </div>

        <div style={{ padding: "0.75rem", borderRadius: "6px", background: "var(--color-bg)", border: "1px solid var(--color-border)" }}>
          <span style={{ fontSize: "0.72rem", color: "var(--color-muted)" }}>Promoter Holding</span>
          <div style={{ fontSize: "1.2rem", fontWeight: 800, color: "var(--color-text)" }}>
            {latest.avg_promoter_pct.toFixed(1)}%
          </div>
          <span style={{ fontSize: "0.68rem", color: "var(--color-muted)" }}>Insider ownership</span>
        </div>

        <div style={{ padding: "0.75rem", borderRadius: "6px", background: "var(--color-bg)", border: "1px solid var(--color-border)" }}>
          <span style={{ fontSize: "0.72rem", color: "var(--color-muted)" }}>Promoter Pledge</span>
          <div style={{ fontSize: "1.2rem", fontWeight: 800, color: latest.avg_promoter_pledge_pct > 3 ? "var(--color-loss)" : "var(--color-gain)" }}>
            {latest.avg_promoter_pledge_pct.toFixed(2)}%
          </div>
          <span style={{ fontSize: "0.68rem", color: "var(--color-muted)" }}>Low encumbered risk</span>
        </div>
      </div>
    </div>
  );
}
