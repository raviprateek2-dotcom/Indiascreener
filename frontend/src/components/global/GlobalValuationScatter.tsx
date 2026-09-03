"use client";

import React from "react";
import { GLOBAL_COUNTRIES } from "@/lib/globalMarketsData";
import { BarChart2 } from "lucide-react";

export const GlobalValuationScatter: React.FC = () => {
  const valuationData = [...GLOBAL_COUNTRIES]
    .filter((c) => c.marketCapUsdBillions > 250)
    .sort((a, b) => a.forwardPe - b.forwardPe);

  return (
    <div className="rounded-2xl border border-surface-border/80 bg-surface-bg-card p-6 md:p-8 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-surface-border/60 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-primary mb-1">
            <BarChart2 className="h-3.5 w-3.5" />
            <span>Relative Sovereign Valuations & Growth Scatter</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-surface-text-primary">
            Forward P/E vs GDP Growth Matrix
          </h2>
          <p className="text-sm text-surface-text-secondary mt-1">
            Evaluating sovereign price-to-earnings multiples against underlying real economic growth rates.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {valuationData.slice(0, 12).map((c) => {
          const isIndia = c.iso2 === "IN";

          return (
            <div
              key={c.iso2}
              className={`rounded-xl border p-3.5 flex flex-col justify-between ${
                isIndia
                  ? "border-brand-primary/60 bg-brand-primary/[0.04] ring-1 ring-brand-primary/30"
                  : "border-surface-border/80 bg-surface-bg-subtle/40"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span>{c.flagEmoji}</span>
                    <span className="text-xs font-bold text-surface-text-primary">{c.name}</span>
                  </div>
                  <span className="text-[10px] font-semibold text-surface-text-muted">
                    {c.classification === "DEVELOPED" ? "DM" : "EM"}
                  </span>
                </div>

                <div className="mt-3 flex items-baseline justify-between">
                  <div>
                    <div className="text-[10px] text-surface-text-muted uppercase font-bold">Forward P/E</div>
                    <div className="text-lg font-extrabold text-surface-text-primary">{c.forwardPe.toFixed(1)}x</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-surface-text-muted uppercase font-bold">GDP Growth</div>
                    <div className="text-sm font-bold text-gain">+{c.realGdpGrowthPct.toFixed(1)}%</div>
                  </div>
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-surface-border/50 flex items-center justify-between text-[11px]">
                <span className="text-surface-text-muted">Index Multiple (P/B):</span>
                <span className="font-semibold text-surface-text-secondary">{c.priceToBook.toFixed(2)}x</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
