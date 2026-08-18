"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { TechnicalSignalsResponse } from "@/lib/types";
import { createStockSlug } from "@/lib/slugify";

interface TechnicalSignalsDeckProps {
  data: TechnicalSignalsResponse;
}

export function TechnicalSignalsDeck({ data }: TechnicalSignalsDeckProps) {
  const [activeTab, setActiveTab] = useState<keyof typeof data.signals>("golden_cross");
  const { signals } = data;

  const tabs: { key: keyof typeof data.signals; label: string; count: number }[] = [
    { key: "golden_cross", label: "Golden Cross (50>200 SMA)", count: signals.golden_cross.count },
    { key: "high_52w_breakout", label: "52W High Breakouts", count: signals.high_52w_breakout.count },
    { key: "bollinger_squeeze", label: "Volatility Squeeze", count: signals.bollinger_squeeze.count },
    { key: "rsi_oversold", label: "RSI Oversold (<33)", count: signals.rsi_oversold.count },
    { key: "rsi_overbought", label: "RSI Overbought (>68)", count: signals.rsi_overbought.count },
    { key: "macd_bullish", label: "MACD Momentum", count: signals.macd_bullish.count },
    { key: "death_cross", label: "Death Cross (50<200 SMA)", count: signals.death_cross.count },
  ];

  const currentGroup = signals[activeTab];

  return (
    <div
      style={{
        borderRadius: "var(--radius-lg, 12px)",
        border: "1px solid rgb(var(--color-border))",
        background: "rgb(var(--color-surface))",
        padding: "1.25rem",
        display: "flex",
        flexDirection: "column",
        gap: "1rem",
      }}
      data-testid="technical-signals-deck"
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
        <div>
          <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "rgb(var(--color-text-primary))" }}>
            Quantitative Technical Breakout Signals
          </h3>
          <p style={{ margin: "0.2rem 0 0", fontSize: "0.78rem", color: "rgb(var(--color-text-secondary))" }}>
            Real-time daily indicator scans across all 500 Nifty constituents
          </p>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          gap: "0.4rem",
          overflowX: "auto",
          paddingBottom: "0.25rem",
        }}
      >
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            style={{
              padding: "0.35rem 0.75rem",
              borderRadius: "6px",
              border: activeTab === tab.key ? "1px solid rgb(var(--color-accent))" : "1px solid rgb(var(--color-border))",
              background: activeTab === tab.key ? "rgb(var(--color-accent) / 0.12)" : "rgb(var(--color-base))",
              color: activeTab === tab.key ? "rgb(var(--color-accent))" : "rgb(var(--color-text-secondary))",
              fontSize: "0.75rem",
              fontWeight: activeTab === tab.key ? 700 : 500,
              cursor: "pointer",
              whiteSpace: "nowrap",
              display: "flex",
              alignItems: "center",
              gap: "0.4rem",
              transition: "all 0.15s ease",
            }}
          >
            <span>{tab.label}</span>
            <span
              style={{
                fontSize: "0.68rem",
                fontWeight: 700,
                padding: "0.1rem 0.35rem",
                borderRadius: "999px",
                background: "rgb(var(--color-surface))",
                border: "1px solid rgb(var(--color-border))",
              }}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {currentGroup.stocks.length > 0 ? (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
            gap: "0.75rem",
          }}
        >
          {currentGroup.stocks.map((s) => (
            <Link
              key={s.symbol}
              href={`/stocks/${createStockSlug(s.symbol)}`}
              style={{
                padding: "0.75rem",
                borderRadius: "8px",
                border: "1px solid rgb(var(--color-border))",
                background: "rgb(var(--color-base))",
                textDecoration: "none",
                display: "flex",
                flexDirection: "column",
                gap: "0.4rem",
                transition: "border-color 0.15s ease",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontWeight: 700, fontSize: "0.85rem", color: "rgb(var(--color-text-primary))" }}>
                  {s.symbol}
                </span>
                <span
                  style={{
                    fontSize: "0.75rem",
                    fontWeight: 700,
                    color: s.day_change_pct >= 0 ? "rgb(var(--color-gain))" : "rgb(var(--color-loss))",
                  }}
                >
                  {s.day_change_pct >= 0 ? `+${s.day_change_pct.toFixed(2)}%` : `${s.day_change_pct.toFixed(2)}%`}
                </span>
              </div>
              <div style={{ fontSize: "0.72rem", color: "rgb(var(--color-text-secondary))", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {s.name}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.72rem", color: "rgb(var(--color-text-secondary))" }}>
                <span>CMP: ₹{s.cmp.toLocaleString()}</span>
                <span>RSI: {s.rsi_14.toFixed(0)}</span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div
          style={{
            padding: "2rem",
            textAlign: "center",
            borderRadius: "8px",
            border: "1px dashed rgb(var(--color-border))",
            color: "rgb(var(--color-text-secondary))",
            fontSize: "0.82rem",
          }}
        >
          No stocks currently trigger this specific breakout criteria in today&apos;s session.
        </div>
      )}
    </div>
  );
}
