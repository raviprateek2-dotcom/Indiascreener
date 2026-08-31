"use client";

import React from "react";
import { TrendingUp, TrendingDown, Minus, Activity } from "lucide-react";
import type { QuarterlyPeriod } from "@/lib/types";
import { formatIndianCurrencyScaled, formatPercent } from "@/lib/format";

export function QuarterlyInflectionCard({
  quarterly,
}: {
  quarterly: QuarterlyPeriod[];
}) {
  if (!quarterly || quarterly.length < 2) return null;

  // Periods are ordered chronologically (oldest -> newest)
  const latest = quarterly[quarterly.length - 1];
  const priorQuarter = quarterly[quarterly.length - 2];
  const sameQuarterLastYear =
    quarterly.length >= 5 ? quarterly[quarterly.length - 5] : null;

  // Sequential QoQ metrics
  const qoqRevGrowth =
    latest.revenue !== null &&
    priorQuarter.revenue !== null &&
    priorQuarter.revenue > 0
      ? ((latest.revenue - priorQuarter.revenue) / priorQuarter.revenue) * 100
      : null;

  const qoqPatGrowth =
    latest.net_profit !== null &&
    priorQuarter.net_profit !== null &&
    priorQuarter.net_profit !== 0
      ? ((latest.net_profit - priorQuarter.net_profit) /
          Math.abs(priorQuarter.net_profit)) *
        100
      : null;

  // YoY metrics (vs 4 quarters ago)
  const yoyRevGrowth =
    sameQuarterLastYear &&
    latest.revenue !== null &&
    sameQuarterLastYear.revenue !== null &&
    sameQuarterLastYear.revenue > 0
      ? ((latest.revenue - sameQuarterLastYear.revenue) /
          sameQuarterLastYear.revenue) *
        100
      : null;

  const yoyPatGrowth =
    sameQuarterLastYear &&
    latest.net_profit !== null &&
    sameQuarterLastYear.net_profit !== null &&
    sameQuarterLastYear.net_profit !== 0
      ? ((latest.net_profit - sameQuarterLastYear.net_profit) /
          Math.abs(sameQuarterLastYear.net_profit)) *
        100
      : null;

  // OPM Delta (bps)
  const opmBpsDelta =
    latest.opm_pct !== null && priorQuarter.opm_pct !== null
      ? (latest.opm_pct - priorQuarter.opm_pct) * 100
      : null;

  return (
    <div
      data-testid="quarterly-inflection-card"
      className="rounded-xl border border-border/80 bg-surface p-4 sm:p-5 flex flex-col gap-4 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-3">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-accent" />
          <h3 className="font-display text-sm font-bold uppercase tracking-wider text-text-primary">
            Quarterly Trajectory &amp; Sequential Inflection ({latest.quarter})
          </h3>
        </div>
        <span className="text-[11px] text-text-secondary">
          Sequential QoQ vs {priorQuarter.quarter}
          {sameQuarterLastYear ? ` · YoY vs ${sameQuarterLastYear.quarter}` : ""}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Metric 1: Revenue Momentum */}
        <div className="p-3.5 rounded-lg border border-border/60 bg-elevated/40 flex flex-col justify-between gap-1.5">
          <span className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider">
            Quarterly Revenue
          </span>
          <div className="text-xl font-bold font-mono text-text-primary">
            {formatIndianCurrencyScaled(latest.revenue)}
          </div>
          <div className="flex items-center gap-2 text-xs">
            {qoqRevGrowth !== null && (
              <span
                className={`font-mono font-semibold flex items-center gap-0.5 ${
                  qoqRevGrowth >= 0 ? "text-gain" : "text-loss"
                }`}
                title="Sequential QoQ Growth"
              >
                {qoqRevGrowth >= 0 ? (
                  <TrendingUp className="w-3 h-3" />
                ) : (
                  <TrendingDown className="w-3 h-3" />
                )}
                {qoqRevGrowth >= 0 ? "+" : ""}
                {qoqRevGrowth.toFixed(1)}% QoQ
              </span>
            )}
            {yoyRevGrowth !== null && (
              <span className="text-text-secondary font-mono">
                ({yoyRevGrowth >= 0 ? "+" : ""}
                {yoyRevGrowth.toFixed(1)}% YoY)
              </span>
            )}
          </div>
        </div>

        {/* Metric 2: Net Profit Momentum */}
        <div className="p-3.5 rounded-lg border border-border/60 bg-elevated/40 flex flex-col justify-between gap-1.5">
          <span className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider">
            Quarterly Net Profit
          </span>
          <div className="text-xl font-bold font-mono text-text-primary">
            {formatIndianCurrencyScaled(latest.net_profit)}
          </div>
          <div className="flex items-center gap-2 text-xs">
            {qoqPatGrowth !== null && (
              <span
                className={`font-mono font-semibold flex items-center gap-0.5 ${
                  qoqPatGrowth >= 0 ? "text-gain" : "text-loss"
                }`}
                title="Sequential QoQ PAT Growth"
              >
                {qoqPatGrowth >= 0 ? (
                  <TrendingUp className="w-3 h-3" />
                ) : (
                  <TrendingDown className="w-3 h-3" />
                )}
                {qoqPatGrowth >= 0 ? "+" : ""}
                {qoqPatGrowth.toFixed(1)}% QoQ
              </span>
            )}
            {yoyPatGrowth !== null && (
              <span className="text-text-secondary font-mono">
                ({yoyPatGrowth >= 0 ? "+" : ""}
                {yoyPatGrowth.toFixed(1)}% YoY)
              </span>
            )}
          </div>
        </div>

        {/* Metric 3: OPM Margin Delta */}
        <div className="p-3.5 rounded-lg border border-border/60 bg-elevated/40 flex flex-col justify-between gap-1.5">
          <span className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider">
            Operating Margin (OPM)
          </span>
          <div className="text-xl font-bold font-mono text-text-primary">
            {formatPercent(latest.opm_pct)}
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            {opmBpsDelta !== null ? (
              <span
                className={`font-mono font-semibold flex items-center gap-0.5 ${
                  opmBpsDelta >= 0 ? "text-gain" : "text-loss"
                }`}
              >
                {opmBpsDelta >= 0 ? "+" : ""}
                {opmBpsDelta.toFixed(0)} bps QoQ
              </span>
            ) : (
              <span className="text-text-secondary font-mono flex items-center gap-0.5">
                <Minus className="w-3 h-3" /> Steady
              </span>
            )}
          </div>
        </div>

        {/* Metric 4: Trailing Quarters Span */}
        <div className="p-3.5 rounded-lg border border-border/60 bg-elevated/40 flex flex-col justify-between gap-1.5">
          <span className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider">
            Quarterly Depth
          </span>
          <div className="text-xl font-bold font-mono text-accent">
            {quarterly.length} Quarters
          </div>
          <span className="text-xs text-text-secondary">
            {quarterly[0].quarter} → {latest.quarter}
          </span>
        </div>
      </div>
    </div>
  );
}
