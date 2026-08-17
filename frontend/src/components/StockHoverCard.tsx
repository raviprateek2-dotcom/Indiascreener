"use client";

import type { HeatmapTile } from "@/lib/types";
import { formatCurrency, formatPercent, EM_DASH } from "@/lib/format";

type StockHoverCardProps = {
  tile: HeatmapTile;
};

export function StockHoverCard({ tile }: StockHoverCardProps) {
  const isGain = (tile.day_change_pct ?? 0) >= 0;
  const sign = isGain ? "+" : "";

  const capTierBadge =
    tile.cap_tier === "Large Cap"
      ? "bg-indigo-950/60 text-indigo-300 border-indigo-700/50"
      : tile.cap_tier === "Mid Cap"
      ? "bg-teal-950/60 text-teal-300 border-teal-700/50"
      : "bg-amber-950/60 text-amber-300 border-amber-700/50";

  return (
    <div className="p-3 bg-surface-elevated border border-border/80 rounded-xl shadow-xl w-64 text-left pointer-events-none select-none z-50">
      {/* Header */}
      <div className="flex items-start justify-between gap-1 mb-1.5">
        <div>
          <div className="font-bold text-sm text-text-primary tracking-tight">{tile.symbol}</div>
          <div className="text-[11px] text-text-secondary truncate max-w-[150px]">
            {tile.name}
          </div>
        </div>
        {tile.cap_tier && (
          <span
            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border uppercase tracking-wider ${capTierBadge}`}
          >
            {tile.cap_tier}
          </span>
        )}
      </div>

      {/* Sector */}
      {tile.sector && (
        <div className="text-[10px] font-medium text-text-muted mb-2">
          {tile.sector}
        </div>
      )}

      {/* Price & Change Row */}
      <div className="flex items-baseline justify-between py-1.5 border-y border-border/40 mb-2">
        <div>
          <span className="text-[10px] text-text-secondary">Price: </span>
          <span className="text-xs font-bold font-mono text-text-primary">
            {tile.close !== null ? formatCurrency(tile.close) : EM_DASH}
          </span>
        </div>
        <div
          className={`text-xs font-bold font-mono ${
            isGain ? "text-emerald-400" : "text-rose-400"
          }`}
        >
          {tile.day_change_pct !== null ? `${sign}${formatPercent(tile.day_change_pct, 2)}` : EM_DASH}
        </div>
      </div>

      {/* Valuation & Technicals Grid */}
      <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px]">
        <div className="flex justify-between">
          <span className="text-text-muted">M.Cap:</span>
          <span className="font-mono text-text-secondary">
            {tile.market_cap ? `₹${Math.round(tile.market_cap).toLocaleString("en-IN")}Cr` : EM_DASH}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-muted">P/E:</span>
          <span className="font-mono text-text-secondary">
            {tile.pe ? tile.pe.toFixed(1) : EM_DASH}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-muted">52W Dist:</span>
          <span
            className={`font-mono ${
              (tile.high_52wk_distance ?? 0) >= -3 ? "text-emerald-400" : "text-text-secondary"
            }`}
          >
            {tile.high_52wk_distance !== undefined && tile.high_52wk_distance !== null
              ? `${tile.high_52wk_distance.toFixed(1)}%`
              : EM_DASH}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-muted">RSI (14):</span>
          <span
            className={`font-mono ${
              (tile.rsi_14 ?? 50) > 70
                ? "text-rose-400"
                : (tile.rsi_14 ?? 50) < 30
                ? "text-emerald-400"
                : "text-text-secondary"
            }`}
          >
            {tile.rsi_14 ? tile.rsi_14.toFixed(1) : EM_DASH}
          </span>
        </div>
      </div>
    </div>
  );
}
