"use client";

import React from "react";
import { GLOBAL_COUNTRIES } from "@/lib/globalMarketsData";
import { Scale } from "lucide-react";
import { GlobalYieldSpreadVisualizer } from "./GlobalYieldSpreadVisualizer";

export const GlobalSovereignYieldsRadar: React.FC = () => {
  const topYields = [...GLOBAL_COUNTRIES]
    .filter((c) => c.sovereign10YYieldPct > 0)
    .sort((a, b) => b.sovereign10YYieldPct - a.sovereign10YYieldPct);

  const us10Y = 4.25;

  return (
    <div className="space-y-6">
      {/* Sovereign Yield Curve & Inversion Radar */}
      <GlobalYieldSpreadVisualizer />

      <div className="rounded-2xl border border-surface-border/80 bg-surface-bg-card p-6 md:p-8 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-surface-border/60 pb-5">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-primary mb-1">
              <Scale className="h-3.5 w-3.5" />
              <span>Sovereign Debt & Fixed Income Benchmarks</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-surface-text-primary">
              Global 10-Year Benchmark Sovereign Bond Yields
            </h2>
            <p className="text-sm text-surface-text-secondary mt-1">
              Tracking sovereign risk premiums, debt service loads, and spread differentials against the US 10-Year Treasury (4.25%).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {topYields.slice(0, 12).map((c) => {
            const spread = c.sovereign10YYieldPct - us10Y;
            const isIndia = c.iso2 === "IN";

            return (
              <div
                key={c.iso2}
                className={`rounded-xl border p-3 flex flex-col justify-between ${
                  isIndia
                    ? "border-brand-primary bg-brand-primary/[0.04] ring-1 ring-brand-primary/30"
                    : "border-surface-border/80 bg-surface-bg-subtle/40"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span>{c.flagEmoji}</span>
                      <span className="text-xs font-bold text-surface-text-primary truncate">{c.name}</span>
                    </div>
                    {isIndia && (
                      <span className="text-[9px] font-extrabold px-1 rounded bg-brand-primary text-white">
                        IND
                      </span>
                    )}
                  </div>

                  <div className="mt-3 text-lg font-extrabold text-surface-text-primary">
                    {c.sovereign10YYieldPct.toFixed(2)}%
                  </div>
                </div>

                <div className="mt-2 pt-2 border-t border-surface-border/50 flex items-center justify-between text-[11px]">
                  <span className="text-surface-text-muted">vs US 10Y:</span>
                  <span
                    className={`font-semibold ${
                      spread > 0 ? "text-warning" : "text-accent"
                    }`}
                  >
                    {spread > 0 ? `+${spread.toFixed(2)}%` : `${spread.toFixed(2)}%`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
