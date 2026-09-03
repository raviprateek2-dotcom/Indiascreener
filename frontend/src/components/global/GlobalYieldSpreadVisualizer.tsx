"use client";

import React from "react";

export const GlobalYieldSpreadVisualizer: React.FC = () => {
  // Benchmark sovereign yield curve profiles (3M, 2Y, 5Y, 10Y, 30Y)
  const yieldCurves = [
    { country: "India (G-Sec)", iso2: "IN", flag: "🇮🇳", y3m: 6.45, y2y: 6.62, y5y: 6.71, y10y: 6.78, y30y: 7.05, inversion: false, spread10y2y: 0.16 },
    { country: "United States (Treasury)", iso2: "US", flag: "🇺🇸", y3m: 4.45, y2y: 4.18, y5y: 4.12, y10y: 4.25, y30y: 4.52, inversion: false, spread10y2y: 0.07 },
    { country: "Germany (Bund)", iso2: "DE", flag: "🇩🇪", y3m: 2.85, y2y: 2.15, y5y: 2.22, y10y: 2.38, y30y: 2.65, inversion: false, spread10y2y: 0.23 },
    { country: "Japan (JGB)", iso2: "JP", flag: "🇯🇵", y3m: 0.15, y2y: 0.55, y5y: 0.72, y10y: 1.05, y30y: 2.15, inversion: false, spread10y2y: 0.50 },
  ];

  return (
    <div className="rounded-xl border border-surface-border bg-surface-bg-card p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-surface-border/60 pb-3">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-surface-text-primary">
            Sovereign Yield Curve Slopes & Inversion Tracker
          </h4>
          <p className="text-[11px] text-surface-text-muted mt-0.5">
            Full term structure from 3-Month Bills to 30-Year Sovereign Bonds across core economies.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-brand-primary bg-brand-primary/10 px-2.5 py-1 rounded-lg border border-brand-primary/20">
            India 10Y-2Y Spread: +16 bps (Healthy Slope)
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {yieldCurves.map((curve) => (
          <div
            key={curve.iso2}
            className="rounded-lg border border-surface-border bg-surface-bg-subtle/40 p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span>{curve.flag}</span>
                <span className="text-xs font-bold text-surface-text-primary">{curve.country}</span>
              </div>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-gain/10 text-gain">
                +{curve.spread10y2y.toFixed(2)}%
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1 text-center">
              <div className="rounded bg-surface-bg-card p-1 border border-surface-border">
                <div className="text-[9px] text-surface-text-muted font-bold">3M</div>
                <div className="text-xs font-extrabold text-surface-text-primary mt-0.5">{curve.y3m}%</div>
              </div>
              <div className="rounded bg-surface-bg-card p-1 border border-surface-border">
                <div className="text-[9px] text-surface-text-muted font-bold">2Y</div>
                <div className="text-xs font-extrabold text-surface-text-primary mt-0.5">{curve.y2y}%</div>
              </div>
              <div className="rounded bg-surface-bg-card p-1 border border-surface-border">
                <div className="text-[9px] text-surface-text-muted font-bold">5Y</div>
                <div className="text-xs font-extrabold text-surface-text-primary mt-0.5">{curve.y5y}%</div>
              </div>
              <div className="rounded bg-surface-bg-card p-1 border border-surface-border">
                <div className="text-[9px] text-brand-primary font-bold">10Y</div>
                <div className="text-xs font-extrabold text-brand-primary mt-0.5">{curve.y10y}%</div>
              </div>
              <div className="rounded bg-surface-bg-card p-1 border border-surface-border">
                <div className="text-[9px] text-surface-text-muted font-bold">30Y</div>
                <div className="text-xs font-extrabold text-surface-text-primary mt-0.5">{curve.y30y}%</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
