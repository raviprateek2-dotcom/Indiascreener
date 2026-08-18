"use client";

import { useMemo } from "react";
import type { IndexBenchmark } from "@/lib/types";
import { formatPercent } from "@/lib/format";

type IndexBenchmarkBarProps = {
  benchmarks: IndexBenchmark[];
  sectorals?: IndexBenchmark[];
  selectedIndex?: string;
  onSelectIndex?: (indexName: string) => void;
};

export function IndexBenchmarkBar({
  benchmarks,
  sectorals = [],
  selectedIndex = "ALL",
  onSelectIndex,
}: IndexBenchmarkBarProps) {
  // Top 5 sectorals by relative strength vs Nifty 500
  const topSectorals = useMemo(() => {
    return [...sectorals]
      .sort((a, b) => b.rs_vs_nifty500 - a.rs_vs_nifty500)
      .slice(0, 6);
  }, [sectorals]);

  return (
    <div className="space-y-4" data-testid="index-benchmark-bar">
      {/* Benchmark Command Deck Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {benchmarks.map((idx) => {
          const isSelected = selectedIndex.toUpperCase() === idx.index_name.toUpperCase();
          const isGain = idx.pct_change >= 0;
          const sign = isGain ? "+" : "";

          // SVG sparkline calculation
          const min = Math.min(...idx.sparkline);
          const max = Math.max(...idx.sparkline);
          const range = max - min || 1;
          const points = idx.sparkline
            .map((val, i) => {
              const x = (i / (idx.sparkline.length - 1)) * 100;
              const y = 30 - ((val - min) / range) * 26; // 4px padding
              return `${x.toFixed(1)},${y.toFixed(1)}`;
            })
            .join(" ");

          return (
            <div
              key={idx.index_name}
              role="button"
              tabIndex={0}
              onClick={() => onSelectIndex?.(idx.index_name)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectIndex?.(idx.index_name);
                }
              }}
              className={`group relative p-3.5 rounded-xl border transition-all duration-200 cursor-pointer text-left ${
                isSelected
                  ? "bg-surface-elevated border-brand shadow-sm ring-1 ring-brand/30"
                  : "bg-surface-elevated/60 border-border/70 hover:border-border hover:bg-surface-elevated"
              }`}
            >
              {/* Header row: Index Name & Selection Dot */}
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold tracking-wider text-text-secondary uppercase">
                  {idx.display_name}
                </span>
                {isSelected && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-brand bg-brand/10 px-1.5 py-0.5 rounded-full">
                    Active
                  </span>
                )}
              </div>

              {/* Price & Day Change */}
              <div className="flex items-baseline justify-between mb-2">
                <div className="text-base font-bold tabular-nums text-text-primary tracking-tight">
                  {idx.level.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </div>
                <div
                  className={`text-xs font-semibold tabular-nums px-1.5 py-0.5 rounded ${
                    isGain
                      ? "text-emerald-400 bg-emerald-950/40"
                      : "text-rose-400 bg-rose-950/40"
                  }`}
                >
                  {sign}
                  {formatPercent(idx.pct_change, 2)}
                </div>
              </div>

              {/* 7-Day Sparkline SVG */}
              <div className="h-8 w-full my-1 relative">
                <svg
                  className="w-full h-full overflow-visible"
                  viewBox="0 0 100 30"
                  preserveAspectRatio="none"
                >
                  <polyline
                    fill="none"
                    stroke={isGain ? "rgb(var(--color-gain))" : "rgb(var(--color-loss))"}
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={points}
                  />
                </svg>
              </div>

              {/* Footer row: Advances / Declines Pill */}
              <div className="flex items-center justify-between pt-1 text-[11px] text-text-tertiary border-t border-border/40 mt-1">
                <span className="font-mono">
                  <span className="text-emerald-400 font-semibold">▲ {idx.advances}</span>
                  {"  "}
                  <span className="text-rose-400 font-semibold">▼ {idx.declines}</span>
                </span>
                <span className="text-[10px] text-text-muted">
                  {idx.constituent_count} Stocks
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Sector Relative Strength (RS) Outperformance Ribbon */}
      {topSectorals.length > 0 && (
        <div className="p-2.5 rounded-lg bg-surface-elevated/40 border border-border/50 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-text-tertiary font-medium flex items-center gap-1">
            <svg
              className="w-3.5 h-3.5 text-brand"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
              />
            </svg>
            Sector Strength (vs Nifty 500):
          </span>
          {topSectorals.map((sec) => {
            const isLeader = sec.rs_vs_nifty500 >= 0;
            const isSecSelected = selectedIndex.toUpperCase() === sec.index_name.toUpperCase();
            return (
              <button
                key={sec.index_name}
                type="button"
                onClick={() => onSelectIndex?.(sec.index_name)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                  isSecSelected
                    ? "bg-brand text-white shadow-xs"
                    : isLeader
                    ? "bg-emerald-950/30 text-emerald-300 border border-emerald-800/40 hover:bg-emerald-900/40"
                    : "bg-surface-subtle text-text-secondary border border-border/50 hover:bg-surface-elevated"
                }`}
              >
                <span>{sec.display_name.replace("Nifty ", "")}</span>
                <span className="font-mono font-semibold tabular-nums">
                  {sec.rs_vs_nifty500 >= 0 ? "+" : ""}
                  {sec.rs_vs_nifty500.toFixed(1)}%
                </span>
              </button>
            );
          })}
          {selectedIndex !== "ALL" && (
            <button
              type="button"
              onClick={() => onSelectIndex?.("ALL")}
              className="ml-auto text-[11px] text-brand hover:underline font-medium"
            >
              Clear Filter (Show All 500)
            </button>
          )}
        </div>
      )}
    </div>
  );
}
