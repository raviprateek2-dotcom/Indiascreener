"use client";

import React from "react";
import { GLOBAL_SUMMARY_METRICS } from "@/lib/globalMarketsData";

export const BuffettSpectrumBar: React.FC = () => {
  const zones = [
    { label: "Undervalued (<75%)", range: "<75%", countries: ["China (56%)", "Brazil (40%)", "Germany (60%)"], color: "bg-gain" },
    { label: "Fair Value (75-100%)", range: "75-100%", countries: ["UK (104%)", "France (108%)", "Australia (108%)"], color: "bg-accent" },
    { label: "Modestly Overvalued (100-120%)", range: "100-120%", countries: ["South Korea (115%)", "Netherlands (131%)"], color: "bg-warning" },
    { label: "Significantly Overvalued (>120%)", range: ">120%", countries: ["India (128.4%)", "US (184.2%)", "Taiwan (318%)"], color: "bg-brand-primary" },
  ];

  return (
    <div className="rounded-xl border border-surface-border bg-surface-bg-card p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-surface-border/60 pb-3">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-surface-text-primary">
            Buffett Indicator Global Valuation Spectrum
          </h4>
          <p className="text-[11px] text-surface-text-muted mt-0.5">
            Total Market Cap / Nominal GDP distribution across major economies. World Average: {GLOBAL_SUMMARY_METRICS.worldBuffettIndicatorPct}%.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-brand-primary bg-brand-primary/10 px-2.5 py-1 rounded-lg border border-brand-primary/20">
            India: 128.4% (Premium Growth Valuation)
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {zones.map((zone) => (
          <div
            key={zone.label}
            className="rounded-lg border border-surface-border bg-surface-bg-subtle/40 p-3.5 space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-surface-text-primary">{zone.label}</span>
            </div>
            <div className="h-2 w-full rounded-full bg-surface-bg-card overflow-hidden">
              <div className={`h-full ${zone.color}`} style={{ width: "100%" }} />
            </div>
            <div className="text-[11px] text-surface-text-secondary pt-1">
              Sample: <strong>{zone.countries.join(", ")}</strong>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
