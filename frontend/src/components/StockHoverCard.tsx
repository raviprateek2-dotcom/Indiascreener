"use client";

import React from "react";
import type { HeatmapTile } from "@/lib/types";
import { formatCurrency, EM_DASH } from "@/lib/format";
import { Card } from "./Card";
import { Badge } from "./Badge";
import { Delta } from "./Delta";

type StockHoverCardProps = {
  tile: HeatmapTile;
  className?: string;
};

export function StockHoverCard({ tile, className = "" }: StockHoverCardProps) {
  const getCapVariant = (tier?: string) => {
    const t = tier?.toLowerCase();
    if (t?.includes("large")) return "large-cap";
    if (t?.includes("mid")) return "mid-cap";
    if (t?.includes("small")) return "small-cap";
    return "neutral";
  };

  const getRsiColor = (rsi?: number | null) => {
    if (rsi == null) return "text-text-primary";
    if (rsi > 70) return "text-loss font-semibold";
    if (rsi < 30) return "text-gain font-semibold";
    return "text-text-primary";
  };

  return (
    <Card
      variant="elevated"
      padding="sm"
      className={`w-64 text-left pointer-events-none select-none z-50 shadow-lg ${className}`.trim()}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <div className="min-w-0">
          <div className="font-bold text-sm text-text-primary tracking-tight">
            {tile.symbol}
          </div>
          <div className="text-[11px] text-text-secondary truncate max-w-[140px]">
            {tile.name}
          </div>
        </div>
        {tile.cap_tier && (
          <Badge variant={getCapVariant(tile.cap_tier)} size="sm">
            {tile.cap_tier}
          </Badge>
        )}
      </div>

      {/* Sector */}
      {tile.sector && (
        <div className="text-[10px] font-medium text-text-secondary mb-2">
          {tile.sector}
        </div>
      )}

      {/* Price & Change Row */}
      <div className="flex items-baseline justify-between py-1.5 border-y border-border/60 mb-2">
        <div className="flex items-baseline gap-1">
          <span className="text-[10px] text-text-secondary">Price:</span>
          <span className="text-xs font-bold font-mono text-text-primary tabular-nums">
            {tile.close !== null ? formatCurrency(tile.close) : EM_DASH}
          </span>
        </div>
        <div className="text-xs font-bold font-mono">
          {tile.day_change_pct !== null && tile.day_change_pct !== undefined ? (
            <Delta value={tile.day_change_pct} format="percent" />
          ) : (
            EM_DASH
          )}
        </div>
      </div>

      {/* Valuation & Technicals Grid */}
      <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px]">
        <div className="flex justify-between">
          <span className="text-text-secondary">M.Cap:</span>
          <span className="font-mono text-text-primary">
            {tile.market_cap
              ? `₹${Math.round(tile.market_cap).toLocaleString("en-IN")}Cr`
              : EM_DASH}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-secondary">P/E:</span>
          <span className="font-mono text-text-primary">
            {tile.pe ? tile.pe.toFixed(1) : EM_DASH}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-secondary">52W Dist:</span>
          <span
            className={`font-mono ${
              (tile.high_52wk_distance ?? 0) >= -3
                ? "text-gain font-semibold"
                : "text-text-primary"
            }`}
          >
            {tile.high_52wk_distance !== undefined &&
            tile.high_52wk_distance !== null
              ? `${tile.high_52wk_distance.toFixed(1)}%`
              : EM_DASH}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-secondary">RSI (14):</span>
          <span className={`font-mono ${getRsiColor(tile.rsi_14)}`}>
            {tile.rsi_14 ? tile.rsi_14.toFixed(1) : EM_DASH}
          </span>
        </div>
      </div>
    </Card>
  );
}
