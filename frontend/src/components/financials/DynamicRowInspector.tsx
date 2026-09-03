"use client";

import React from "react";
import { BarChart3, Scale } from "lucide-react";

export interface RowInspectorData {
  label: string;
  category: "INCOME" | "BALANCE_SHEET" | "CASH_FLOW" | "RATIOS";
  unit: string;
  years: string[];
  values: number[];
  peerAverage?: number;
  cagr3Yr?: number;
  cagr5Yr?: number;
  cagr10Yr?: number;
  insightSummary?: string;
}

export const DEFAULT_INSPECTOR_DATA: RowInspectorData = {
  label: "Sales / Revenue",
  category: "INCOME",
  unit: "₹ Cr",
  years: ["FY16", "FY17", "FY18", "FY19", "FY20", "FY21", "FY22", "FY23", "FY24", "FY25"],
  values: [108646, 117966, 123104, 146463, 156949, 164177, 191754, 225458, 240893, 255200],
  peerAverage: 84500,
  cagr3Yr: 10.2,
  cagr5Yr: 10.8,
  cagr10Yr: 11.4,
  insightSummary: "Consistent double-digit compounder driven by global BFSI and cloud migration deals.",
};

export function DynamicRowInspector({
  data = DEFAULT_INSPECTOR_DATA,
}: {
  data?: RowInspectorData;
}) {
  const values = data.values || [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const lastVal = values[values.length - 1] ?? 0;

  return (
    <div className="w-full flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 shadow-xs sticky top-20">
      {/* Header */}
      <div className="flex items-start justify-between border-b border-border/70 pb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-accent/10 border border-accent/20 text-accent">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-display font-bold text-sm text-text-primary">{data.label}</h4>
            <span className="text-[10px] font-mono text-text-muted uppercase">10-Year Deep-Dive Inspector</span>
          </div>
        </div>
        <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-surface-muted border border-border/60 text-text-secondary">
          {data.unit}
        </span>
      </div>

      {/* 10-Year Historical Bar Graphic */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-[11px] text-text-muted">
          <span>{data.years[0]}</span>
          <span className="font-semibold text-text-primary">
            {lastVal.toLocaleString("en-IN")} {data.unit} (Latest)
          </span>
          <span>{data.years[data.years.length - 1]}</span>
        </div>

        <div className="flex items-end gap-1.5 h-28 pt-2 pb-1 px-2 rounded-lg bg-base border border-border/60">
          {values.map((val, idx) => {
            const heightPct = Math.max(12, ((val - min * 0.8) / (max - min * 0.8 || 1)) * 100);
            const isLatest = idx === values.length - 1;
            return (
              <div key={idx} className="flex-1 flex flex-col items-center gap-1 group relative h-full justify-end">
                {/* Tooltip on hover */}
                <div className="absolute -top-7 opacity-0 group-hover:opacity-100 transition-opacity bg-surface-elevated text-text-primary text-[9px] font-mono font-bold px-1.5 py-0.5 rounded shadow-sm border border-border pointer-events-none whitespace-nowrap z-10">
                  {val.toLocaleString("en-IN")}
                </div>
                <div
                  style={{ height: `${heightPct}%` }}
                  className={`w-full rounded-t transition-all ${
                    isLatest
                      ? "bg-accent shadow-xs"
                      : "bg-accent/40 group-hover:bg-accent/70"
                  }`}
                />
                <span className="text-[8px] font-mono text-text-muted hidden sm:inline-block">
                  {data.years[idx]?.replace("FY", "'")}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Compounded Growth CAGR Multi-Tier Scorecard */}
      <div className="grid grid-cols-3 gap-2 text-center text-xs tabular-nums">
        <div className="p-2 rounded-lg bg-surface-elevated border border-border/60">
          <p className="text-[9px] font-mono uppercase text-text-muted">3-Yr CAGR</p>
          <p className="font-bold text-gain mt-0.5">+{data.cagr3Yr ?? 0}%</p>
        </div>
        <div className="p-2 rounded-lg bg-surface-elevated border border-border/60">
          <p className="text-[9px] font-mono uppercase text-text-muted">5-Yr CAGR</p>
          <p className="font-bold text-gain mt-0.5">+{data.cagr5Yr ?? 0}%</p>
        </div>
        <div className="p-2 rounded-lg bg-surface-elevated border border-border/60">
          <p className="text-[9px] font-mono uppercase text-text-muted">10-Yr CAGR</p>
          <p className="font-bold text-gain mt-0.5">+{data.cagr10Yr ?? 0}%</p>
        </div>
      </div>

      {/* Peer Benchmark & Insight */}
      <div className="p-3 rounded-lg bg-surface-muted/60 border border-border/60 flex flex-col gap-1.5 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-text-secondary flex items-center gap-1.5 text-[11px]">
            <Scale className="w-3.5 h-3.5 text-accent" />
            Peer Sector Average:
          </span>
          <span className="font-mono font-bold text-text-primary tabular-nums">
            {data.peerAverage ? `${data.peerAverage.toLocaleString("en-IN")} ${data.unit}` : "N/A"}
          </span>
        </div>

        {data.insightSummary && (
          <p className="text-[11px] text-text-secondary leading-relaxed border-t border-border/40 pt-1.5 mt-0.5">
            {data.insightSummary}
          </p>
        )}
      </div>
    </div>
  );
}
