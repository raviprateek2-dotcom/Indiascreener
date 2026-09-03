"use client";

import React, { useState } from "react";
import { CROSS_ASSET_CORRELATIONS } from "@/lib/globalMarketsData";

export const CrossAssetHeatmapMatrix: React.FC = () => {
  const [timeframe, setTimeframe] = useState<"30D" | "90D" | "1Y">("90D");

  const getIntensityColor = (val: number) => {
    if (val > 0.6) return "bg-gain text-white font-extrabold";
    if (val > 0.3) return "bg-gain/60 text-white font-bold";
    if (val > 0.0) return "bg-gain/20 text-gain font-semibold";
    if (val > -0.3) return "bg-surface-bg-subtle text-surface-text-muted";
    if (val > -0.6) return "bg-loss/60 text-white font-bold";
    return "bg-loss text-white font-extrabold";
  };

  return (
    <div className="rounded-xl border border-surface-border bg-surface-bg-card p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-surface-border/60 pb-3">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-surface-text-primary">
            Cross-Asset Correlation Intensity Heatmap
          </h4>
          <p className="text-[11px] text-surface-text-muted mt-0.5">
            Visual correlation matrix vs Nifty 50 across rolling time windows.
          </p>
        </div>

        <div className="flex items-center gap-1">
          {(["30D", "90D", "1Y"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTimeframe(t)}
              className={`px-2.5 py-1 rounded text-xs font-bold transition-colors ${
                timeframe === t
                  ? "bg-brand-primary text-white"
                  : "bg-surface-bg-subtle text-surface-text-secondary hover:text-surface-text-primary"
              }`}
            >
              {t} Rolling
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        {CROSS_ASSET_CORRELATIONS.map((item) => {
          const val =
            timeframe === "30D"
              ? item.correlation30D
              : timeframe === "90D"
              ? item.correlation90D
              : item.correlation1Y;

          return (
            <div
              key={item.assetName}
              className="rounded-lg border border-surface-border/80 bg-surface-bg-subtle/40 p-3 flex flex-col justify-between"
            >
              <div className="text-[11px] font-bold text-surface-text-primary line-clamp-2">
                {item.assetName}
              </div>

              <div className="mt-2 flex items-center justify-between">
                <span className="text-[10px] text-surface-text-muted">{timeframe} Corr:</span>
                <span className={`text-xs px-2 py-0.5 rounded ${getIntensityColor(val)}`}>
                  {val > 0 ? `+${val.toFixed(2)}` : val.toFixed(2)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
