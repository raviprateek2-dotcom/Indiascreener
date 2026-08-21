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
        border: "1px solid rgb(var(--color-border))",
        background: "rgb(var(--color-surface))",
        padding: "1.25rem",
        display: "flex",
        flexDirection: "column",
        gap: "1rem",
      }}
      data-testid="institutional-flow-widget"
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
        <div>
          <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "rgb(var(--color-text-primary))" }}>
            Institutional Ownership & Smart-Money Flows
          </h3>
          <p style={{ margin: "0.2rem 0 0", fontSize: "0.78rem", color: "rgb(var(--color-text-secondary))" }}>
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
              background: fii_net_drift_1y >= 0 ? "rgb(var(--color-gain) / 0.15)" : "rgb(var(--color-loss) / 0.15)",
              color: fii_net_drift_1y >= 0 ? "rgb(var(--color-gain))" : "rgb(var(--color-loss))",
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
              background: dii_net_drift_1y >= 0 ? "rgb(var(--color-gain) / 0.15)" : "rgb(var(--color-loss) / 0.15)",
              color: dii_net_drift_1y >= 0 ? "rgb(var(--color-gain))" : "rgb(var(--color-loss))",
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
        <div style={{ padding: "0.75rem", borderRadius: "6px", background: "rgb(var(--color-base))", border: "1px solid rgb(var(--color-border))" }}>
          <span style={{ fontSize: "0.72rem", color: "rgb(var(--color-text-secondary))" }}>Foreign Inst. (FII)</span>
          <div style={{ fontSize: "1.2rem", fontWeight: 800, color: "rgb(var(--color-accent))" }}>
            {latest.avg_fii_pct.toFixed(1)}%
          </div>
          <span style={{ fontSize: "0.68rem", color: "rgb(var(--color-text-secondary))" }}>Average portfolio stake</span>
        </div>

        <div style={{ padding: "0.75rem", borderRadius: "6px", background: "rgb(var(--color-base))", border: "1px solid rgb(var(--color-border))" }}>
          <span style={{ fontSize: "0.72rem", color: "rgb(var(--color-text-secondary))" }}>Domestic Inst. (DII)</span>
          <div style={{ fontSize: "1.2rem", fontWeight: 800, color: "rgb(var(--color-gain))" }}>
            {latest.avg_dii_pct.toFixed(1)}%
          </div>
          <span style={{ fontSize: "0.68rem", color: "rgb(var(--color-text-secondary))" }}>Mutual funds & insurers</span>
        </div>

        <div style={{ padding: "0.75rem", borderRadius: "6px", background: "rgb(var(--color-base))", border: "1px solid rgb(var(--color-border))" }}>
          <span style={{ fontSize: "0.72rem", color: "rgb(var(--color-text-secondary))" }}>Promoter Holding</span>
          <div style={{ fontSize: "1.2rem", fontWeight: 800, color: "rgb(var(--color-text-primary))" }}>
            {latest.avg_promoter_pct.toFixed(1)}%
          </div>
          <span style={{ fontSize: "0.68rem", color: "rgb(var(--color-text-secondary))" }}>Insider ownership</span>
        </div>

        <div style={{ padding: "0.75rem", borderRadius: "6px", background: "rgb(var(--color-base))", border: "1px solid rgb(var(--color-border))" }}>
          <span style={{ fontSize: "0.72rem", color: "rgb(var(--color-text-secondary))" }}>Promoter Pledge</span>
          <div style={{ fontSize: "1.2rem", fontWeight: 800, color: latest.avg_promoter_pledge_pct > 3 ? "rgb(var(--color-loss))" : "rgb(var(--color-gain))" }}>
            {latest.avg_promoter_pledge_pct.toFixed(2)}%
          </div>
          <span style={{ fontSize: "0.68rem", color: "rgb(var(--color-text-secondary))" }}>Low encumbered risk</span>
        </div>
      </div>

      {/* SVG Multi-Quarter Trend Line Chart */}
      {timeline.length >= 2 && (
        <div className="flex flex-col gap-2 pt-2 border-t border-border/50">
          <div className="flex justify-between items-center text-xs">
            <span className="font-bold text-text-primary uppercase tracking-wider text-[11px]">
              Aggregate Ownership Trajectory ({timeline.length} Quarters)
            </span>
            <div className="flex gap-3 text-[11px]">
              <div className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-accent" />
                <span className="text-text-secondary">FII Flow</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                <span className="text-text-secondary">DII Flow</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-text-primary" />
                <span className="text-text-secondary">Promoter</span>
              </div>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            {(() => {
              const width = 760;
              const height = 180;
              const pad = { top: 15, right: 20, bottom: 25, left: 35 };
              const innerW = width - pad.left - pad.right;
              const innerH = height - pad.top - pad.bottom;

              const allVals = timeline.flatMap((t) => [t.avg_fii_pct, t.avg_dii_pct, t.avg_promoter_pct]);
              const minVal = Math.max(0, Math.min(...allVals) - 2);
              const maxVal = Math.max(...allVals) + 2;

              const getX = (idx: number) => pad.left + (idx / (timeline.length - 1)) * innerW;
              const getY = (val: number) => pad.top + innerH - ((val - minVal) / Math.max(1, maxVal - minVal)) * innerH;

              const fiiPath = timeline.map((t, idx) => `${idx === 0 ? "M" : "L"} ${getX(idx).toFixed(1)} ${getY(t.avg_fii_pct).toFixed(1)}`).join(" ");
              const diiPath = timeline.map((t, idx) => `${idx === 0 ? "M" : "L"} ${getX(idx).toFixed(1)} ${getY(t.avg_dii_pct).toFixed(1)}`).join(" ");
              const promPath = timeline.map((t, idx) => `${idx === 0 ? "M" : "L"} ${getX(idx).toFixed(1)} ${getY(t.avg_promoter_pct).toFixed(1)}`).join(" ");

              return (
                <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto min-w-[500px]">
                  {/* Gridlines */}
                  <line x1={pad.left} y1={pad.top} x2={width - pad.right} y2={pad.top} stroke="rgb(var(--color-border))" strokeOpacity="0.4" strokeDasharray="3 3" />
                  <line x1={pad.left} y1={pad.top + innerH / 2} x2={width - pad.right} y2={pad.top + innerH / 2} stroke="rgb(var(--color-border))" strokeOpacity="0.4" strokeDasharray="3 3" />
                  <line x1={pad.left} y1={pad.top + innerH} x2={width - pad.right} y2={pad.top + innerH} stroke="rgb(var(--color-border))" strokeOpacity="0.4" />

                  {/* Lines */}
                  <path d={promPath} fill="none" stroke="rgb(var(--color-text-primary))" strokeWidth="2" />
                  <path d={fiiPath} fill="none" stroke="rgb(var(--color-accent))" strokeWidth="2.5" />
                  <path d={diiPath} fill="none" stroke="rgb(var(--color-gain))" strokeWidth="2.5" />

                  {/* Quarter Date Labels */}
                  {timeline.map((t, idx) => (
                    <text
                      key={t.date}
                      x={getX(idx)}
                      y={height - 5}
                      fill="rgb(var(--color-text-secondary))"
                      fontSize="9"
                      textAnchor="middle"
                      fontFamily="monospace"
                    >
                      {t.date.substring(0, 7)}
                    </text>
                  ))}
                </svg>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
