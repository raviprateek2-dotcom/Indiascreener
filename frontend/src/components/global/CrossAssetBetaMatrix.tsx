"use client";

import React, { useState } from "react";
import { CROSS_ASSET_CORRELATIONS } from "@/lib/globalMarketsData";
import { GitCommit } from "lucide-react";
import { CrossAssetHeatmapMatrix } from "./CrossAssetHeatmapMatrix";

export const CrossAssetBetaMatrix: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");

  const categories = ["ALL", "Global Equities", "Commodities", "Bonds", "Currencies"];

  const filtered = CROSS_ASSET_CORRELATIONS.filter((item) => {
    return selectedCategory === "ALL" || item.category === selectedCategory;
  });

  return (
    <div className="space-y-6">
      {/* Correlation Intensity Heatmap */}
      <CrossAssetHeatmapMatrix />

      <div className="rounded-2xl border border-surface-border/80 bg-surface-bg-card p-6 md:p-8 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-surface-border/60 pb-5">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-primary mb-1">
              <GitCommit className="h-3.5 w-3.5" />
              <span>Pillar 4 • Cross-Asset Beta & Decoupling Matrix</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-surface-text-primary">
              Nifty 50 Rolling Global Transmission & Correlation
            </h2>
            <p className="text-sm text-surface-text-secondary mt-1">
              Tracking rolling correlation coefficients, empirical beta to Nifty, and decoupling signals across equities, oil, yields, and currencies.
            </p>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                  selectedCategory === cat
                    ? "bg-brand-primary text-white"
                    : "bg-surface-bg-subtle text-surface-text-secondary hover:text-surface-text-primary"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-surface-border bg-surface-bg-subtle/50 text-[11px] font-bold text-surface-text-muted uppercase tracking-wider">
                <th className="py-3 px-4">Global Asset / Index</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-3 text-center">30D Corr</th>
                <th className="py-3 px-3 text-center">90D Corr</th>
                <th className="py-3 px-3 text-center">1Y Corr</th>
                <th className="py-3 px-3 text-center">Beta to Nifty</th>
                <th className="py-3 px-4">Decoupling Signal</th>
                <th className="py-3 px-4 min-w-[280px]">Transmission Insight for India</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border/50">
              {filtered.map((item) => {
                const isPositive = item.betaToNifty > 0;

                return (
                  <tr
                    key={item.assetName}
                    className="hover:bg-surface-bg-subtle/40 transition-colors group"
                  >
                    <td className="py-3.5 px-4 font-bold text-surface-text-primary">
                      {item.assetName}
                    </td>
                    <td className="py-3.5 px-4 text-surface-text-secondary">
                      <span className="px-2 py-0.5 rounded bg-surface-bg-subtle text-[11px] border border-surface-border/60">
                        {item.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-center font-semibold text-surface-text-primary">
                      {item.correlation30D > 0 ? `+${item.correlation30D.toFixed(2)}` : item.correlation30D.toFixed(2)}
                    </td>
                    <td className="py-3.5 px-3 text-center font-semibold text-surface-text-primary">
                      {item.correlation90D > 0 ? `+${item.correlation90D.toFixed(2)}` : item.correlation90D.toFixed(2)}
                    </td>
                    <td className="py-3.5 px-3 text-center font-semibold text-surface-text-primary">
                      {item.correlation1Y > 0 ? `+${item.correlation1Y.toFixed(2)}` : item.correlation1Y.toFixed(2)}
                    </td>
                    <td className="py-3.5 px-3 text-center font-bold">
                      <span
                        className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded ${
                          isPositive
                            ? "bg-gain/10 text-gain"
                            : "bg-loss/10 text-loss"
                        }`}
                      >
                        {item.betaToNifty > 0 ? `+${item.betaToNifty.toFixed(2)}` : item.betaToNifty.toFixed(2)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                          item.decouplingSignal.includes("DECOUPLED")
                            ? "bg-accent/10 text-accent border border-accent/20"
                            : item.decouplingSignal.includes("HIGH")
                            ? "bg-brand-primary/10 text-brand-primary border border-brand-primary/20"
                            : "bg-warning/10 text-warning border border-warning/20"
                        }`}
                      >
                        {item.decouplingSignal}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-surface-text-secondary leading-relaxed">
                      {item.transmissionInsight}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
