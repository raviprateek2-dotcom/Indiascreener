"use client";

import React from "react";
import type { PortfolioConcentration } from "@/lib/types";

interface ConcentrationAdvisorProps {
  concentration: PortfolioConcentration;
  totalMarketValue: number;
}

export function ConcentrationAdvisor({ concentration, totalMarketValue: _totalMarketValue }: ConcentrationAdvisorProps) {
  const { top3_weight_pct, top5_weight_pct, sector_weights, cap_tier_weights, alerts } = concentration;

  // Colors for Cap Tiers
  const capTierColors: Record<string, string> = {
    "Large Cap": "bg-indigo-500",
    "Mid Cap": "bg-teal-500",
    "Small Cap": "bg-amber-500",
  };

  return (
    <div
      className="rounded-xl border border-border bg-surface p-5 flex flex-col gap-5 shadow-sm"
      data-testid="concentration-advisor"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-3">
        <div>
          <h3 className="text-sm font-bold text-text-primary tracking-tight">
            Asset Allocation &amp; Concentration Risk Advisor
          </h3>
          <p className="text-xs text-text-secondary mt-0.5">
            SEBI prudential norms, single-stock exposure limits, and market-cap breakdown
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-text-secondary">Top 3 Holdings:</span>
          <span className={`font-mono font-bold ${top3_weight_pct > 50 ? "text-rose-400" : "text-text-primary"}`}>
            {top3_weight_pct}%
          </span>
          <span className="text-text-secondary">| Top 5:</span>
          <span className={`font-mono font-bold ${top5_weight_pct > 70 ? "text-rose-400" : "text-text-primary"}`}>
            {top5_weight_pct}%
          </span>
        </div>
      </div>

      {/* Alerts / Rebalancing Advice */}
      {alerts && alerts.length > 0 && (
        <div className="flex flex-col gap-2">
          {alerts.map((alert) => (
            <div
              key={alert}
              className="flex items-start gap-2.5 p-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-xs text-text-primary"
            >
              <span className="text-amber-400 font-bold text-sm leading-none">⚠️</span>
              <div className="flex flex-col">
                <span className="font-semibold text-amber-300">Concentration Risk Warning</span>
                <span className="text-text-secondary mt-0.5">{alert}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Market Cap Tier Distribution Bar */}
      <div className="flex flex-col gap-2">
        <div className="flex justify-between items-center text-xs">
          <span className="font-bold text-text-primary uppercase tracking-wider text-[11px]">
            Market Cap Diversification
          </span>
          <div className="flex gap-3 text-[11px]">
            {cap_tier_weights.map((ct) => (
              <div key={ct.cap_tier} className="flex items-center gap-1">
                <span className={`w-2 h-2 rounded-full ${capTierColors[ct.cap_tier] || "bg-accent"}`} />
                <span className="text-text-secondary">{ct.cap_tier}:</span>
                <span className="font-mono font-bold text-text-primary">{ct.weight_pct}%</span>
              </div>
            ))}
          </div>
        </div>

        <div className="h-3 w-full rounded-full bg-surface-muted/40 overflow-hidden flex">
          {cap_tier_weights.map((ct) => (
            <div
              key={ct.cap_tier}
              style={{ width: `${ct.weight_pct}%` }}
              className={`h-full ${capTierColors[ct.cap_tier] || "bg-accent"} transition-all duration-300`}
              title={`${ct.cap_tier}: ${ct.weight_pct}%`}
            />
          ))}
        </div>
      </div>

      {/* Sector Breakdown Grid */}
      <div className="flex flex-col gap-2.5 pt-2 border-t border-border/40">
        <span className="font-bold text-text-primary uppercase tracking-wider text-[11px]">
          Sector Exposure vs SEBI Threshold (Max 25%)
        </span>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {sector_weights.map((sw) => {
            const isOverweight = sw.weight_pct > 25.0;
            return (
              <div
                key={sw.sector}
                className={`p-3 rounded-lg border flex flex-col gap-1.5 transition-all ${
                  isOverweight
                    ? "border-rose-500/40 bg-rose-500/5"
                    : "border-border bg-surface-muted/20"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-xs text-text-primary truncate max-w-[150px]">
                    {sw.sector}
                  </span>
                  <span
                    className={`font-mono font-bold text-xs ${
                      isOverweight ? "text-rose-400" : "text-text-primary"
                    }`}
                  >
                    {sw.weight_pct}%
                  </span>
                </div>

                <div className="h-1.5 w-full rounded-full bg-surface-muted/40 overflow-hidden">
                  <div
                    style={{ width: `${Math.min(100, (sw.weight_pct / 25.0) * 100)}%` }}
                    className={`h-full rounded-full ${
                      isOverweight ? "bg-rose-500" : "bg-accent"
                    }`}
                  />
                </div>

                {isOverweight && (
                  <span className="text-[10px] text-rose-400 font-semibold">
                    Exceeds 25% single-sector prudential guideline
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
