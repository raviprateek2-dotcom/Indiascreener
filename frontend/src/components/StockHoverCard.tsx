"use client";

import React from "react";
import type { HeatmapTile } from "@/lib/types";
import { formatCurrency, formatPercent, EM_DASH } from "@/lib/format";

type StockHoverCardProps = {
  tile: HeatmapTile;
};

export function StockHoverCard({ tile }: StockHoverCardProps) {
  const isGain = (tile.day_change_pct ?? 0) >= 0;
  const sign = isGain ? "+" : "";

  return (
    <div
      style={{
        padding: "0.75rem",
        background: "rgb(var(--color-surface))",
        border: "1px solid rgb(var(--color-border))",
        borderRadius: "var(--radius-lg, 12px)",
        boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.3), 0 8px 10px -6px rgba(0, 0, 0, 0.3)",
        width: "16rem",
        textAlign: "left",
        pointerEvents: "none",
        userSelect: "none",
        zIndex: 50,
      }}
    >
      {/* Header */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "0.25rem", marginBottom: "0.375rem" }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: "0.875rem", color: "rgb(var(--color-text-primary))", letterSpacing: "-0.01em" }}>
            {tile.symbol}
          </div>
          <div style={{ fontSize: "11px", color: "rgb(var(--color-text-secondary))", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "150px" }}>
            {tile.name}
          </div>
        </div>
        {tile.cap_tier && (
          <span
            style={{
              fontSize: "10px",
              fontWeight: 600,
              padding: "0.125rem 0.375rem",
              borderRadius: "4px",
              border: "1px solid rgb(var(--color-border))",
              background: "rgb(var(--color-base))",
              color: "rgb(var(--color-accent))",
              textTransform: "uppercase",
              letterSpacing: "0.05em",
            }}
          >
            {tile.cap_tier}
          </span>
        )}
      </div>

      {/* Sector */}
      {tile.sector && (
        <div style={{ fontSize: "10px", fontWeight: 500, color: "rgb(var(--color-text-secondary))", marginBottom: "0.5rem" }}>
          {tile.sector}
        </div>
      )}

      {/* Price & Change Row */}
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          padding: "0.375rem 0",
          borderTop: "1px solid rgb(var(--color-border))",
          borderBottom: "1px solid rgb(var(--color-border))",
          marginBottom: "0.5rem",
        }}
      >
        <div>
          <span style={{ fontSize: "10px", color: "rgb(var(--color-text-secondary))" }}>Price: </span>
          <span style={{ fontSize: "0.75rem", fontWeight: 700, fontFamily: "monospace", color: "rgb(var(--color-text-primary))" }}>
            {tile.close !== null ? formatCurrency(tile.close) : EM_DASH}
          </span>
        </div>
        <div
          style={{
            fontSize: "0.75rem",
            fontWeight: 700,
            fontFamily: "monospace",
            color: isGain ? "rgb(var(--color-gain))" : "rgb(var(--color-loss))",
          }}
        >
          {tile.day_change_pct !== null ? `${sign}${formatPercent(tile.day_change_pct, 2)}` : EM_DASH}
        </div>
      </div>

      {/* Valuation & Technicals Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: "0.5rem", rowGap: "0.25rem", fontSize: "11px" }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <span style={{ color: "rgb(var(--color-text-secondary))" }}>M.Cap:</span>
          <span style={{ fontFamily: "monospace", color: "rgb(var(--color-text-primary))" }}>
            {tile.market_cap ? `₹${Math.round(tile.market_cap).toLocaleString("en-IN")}Cr` : EM_DASH}
          </span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <span style={{ color: "rgb(var(--color-text-secondary))" }}>P/E:</span>
          <span style={{ fontFamily: "monospace", color: "rgb(var(--color-text-primary))" }}>
            {tile.pe ? tile.pe.toFixed(1) : EM_DASH}
          </span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <span style={{ color: "rgb(var(--color-text-secondary))" }}>52W Dist:</span>
          <span
            style={{
              fontFamily: "monospace",
              color: (tile.high_52wk_distance ?? 0) >= -3 ? "rgb(var(--color-gain))" : "rgb(var(--color-text-primary))",
            }}
          >
            {tile.high_52wk_distance !== undefined && tile.high_52wk_distance !== null
              ? `${tile.high_52wk_distance.toFixed(1)}%`
              : EM_DASH}
          </span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <span style={{ color: "rgb(var(--color-text-secondary))" }}>RSI (14):</span>
          <span
            style={{
              fontFamily: "monospace",
              color:
                (tile.rsi_14 ?? 50) > 70
                  ? "rgb(var(--color-loss))"
                  : (tile.rsi_14 ?? 50) < 30
                  ? "rgb(var(--color-gain))"
                  : "rgb(var(--color-text-primary))",
            }}
          >
            {tile.rsi_14 ? tile.rsi_14.toFixed(1) : EM_DASH}
          </span>
        </div>
      </div>
    </div>
  );
}
