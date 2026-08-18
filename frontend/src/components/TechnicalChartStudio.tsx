"use client";

import React, { useMemo } from "react";
import type { PriceSeries, PricePoint } from "@/lib/types";
import { formatCurrency, formatPercent, formatDate } from "@/lib/format";
import { PriceChart } from "./PriceChart";

interface TechnicalChartStudioProps {
  series: PriceSeries;
  symbol: string;
  cmp: number;
}

type CandlestickPattern = {
  date: string;
  name: string;
  type: "bullish" | "bearish" | "neutral";
  description: string;
};

export function TechnicalChartStudio({ series, symbol, cmp }: TechnicalChartStudioProps) {
  const detectedPatterns = useMemo<CandlestickPattern[]>(() => {
    const points = series.prices;
    if (!points || points.length < 5) return [];

    const patterns: CandlestickPattern[] = [];
    const validOhlc = points.filter(
      (p) => p.open !== null && p.high !== null && p.low !== null && p.close !== null
    );

    for (let i = 2; i < validOhlc.length; i++) {
      const prev2 = validOhlc[i - 2];
      const prev1 = validOhlc[i - 1];
      const curr = validOhlc[i];

      const cO = curr.open!;
      const cC = curr.close!;
      const cH = curr.high!;
      const cL = curr.low!;
      const pO = prev1.open!;
      const pC = prev1.close!;

      const bodySize = Math.abs(cC - cO);
      const upperShadow = cH - Math.max(cO, cC);
      const lowerShadow = Math.min(cO, cC) - cL;

      // 1. Hammer (Bullish Reversal)
      if (lowerShadow >= 2 * bodySize && upperShadow <= bodySize * 0.3 && cC > cO) {
        patterns.push({
          date: curr.date,
          name: "Hammer",
          type: "bullish",
          description: "Bullish reversal signal indicating strong rejection of lower price levels.",
        });
      }

      // 2. Shooting Star (Bearish Reversal)
      if (upperShadow >= 2 * bodySize && lowerShadow <= bodySize * 0.3 && cC < cO) {
        patterns.push({
          date: curr.date,
          name: "Shooting Star",
          type: "bearish",
          description: "Bearish reversal pattern signaling intense overhead selling pressure.",
        });
      }

      // 3. Bullish Engulfing
      if (pC < pO && cC > cO && cO <= pC && cC >= pO) {
        patterns.push({
          date: curr.date,
          name: "Bullish Engulfing",
          type: "bullish",
          description: "Strong multi-bar bullish reversal where buyers fully engulf previous bear candle.",
        });
      }

      // 4. Bearish Engulfing
      if (pC > pO && cC < cO && cO >= pC && cC <= pO) {
        patterns.push({
          date: curr.date,
          name: "Bearish Engulfing",
          type: "bearish",
          description: "Bearish reversal signal where seller volume engulfs prior advance.",
        });
      }

      // 5. Doji
      if (bodySize <= (cH - cL) * 0.1 && (cH - cL) > 0) {
        patterns.push({
          date: curr.date,
          name: "Doji Indecision",
          type: "neutral",
          description: "Equilibrium between buyers and sellers signaling potential trend pause.",
        });
      }
    }

    return patterns.slice(-6).reverse(); // Return last 6 detected patterns
  }, [series.prices]);

  return (
    <div
      style={{
        borderRadius: "var(--radius-lg, 12px)",
        border: "1px solid rgb(var(--color-border))",
        background: "rgb(var(--color-surface))",
        padding: "1.25rem",
        display: "flex",
        flexDirection: "column",
        gap: "1.25rem",
      }}
      data-testid="technical-chart-studio"
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
        <div>
          <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "rgb(var(--color-text-primary))" }}>
            Institutional Technical Studio & Price Action
          </h3>
          <p style={{ margin: "0.25rem 0 0", fontSize: "0.8rem", color: "rgb(var(--color-text-secondary))" }}>
            Interactive TradingView Lightweight Charts, Moving Averages (20, 50, 200), Bollinger Bands, RSI & MACD
          </p>
        </div>
      </div>

      {/* Main Interactive Price Chart */}
      <PriceChart symbol={symbol} initialSeries={series} />

      {/* Automated Candlestick Pattern Recognition */}
      {detectedPatterns.length > 0 && (
        <div
          style={{
            padding: "1rem",
            borderRadius: "var(--radius-md, 8px)",
            border: "1px solid rgb(var(--color-border))",
            background: "rgb(var(--color-base))",
            display: "flex",
            flexDirection: "column",
            gap: "0.75rem",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "rgb(var(--color-text-primary))" }}>
              Automated Candlestick Pattern Recognition
            </span>
            <span style={{ fontSize: "0.75rem", color: "rgb(var(--color-text-secondary))" }}>
              Algorithmic scanning of OHLC price action
            </span>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "0.5rem",
            }}
          >
            {detectedPatterns.map((pat, idx) => (
              <div
                key={`${pat.name}-${pat.date}-${idx}`}
                style={{
                  padding: "0.6rem 0.75rem",
                  borderRadius: "6px",
                  border: "1px solid rgb(var(--color-border))",
                  background: "rgb(var(--color-surface))",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.25rem",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontWeight: 700, fontSize: "0.8rem", color: "rgb(var(--color-text-primary))" }}>
                    {pat.name}
                  </span>
                  <span
                    style={{
                      fontSize: "0.7rem",
                      fontWeight: 700,
                      padding: "0.15rem 0.4rem",
                      borderRadius: "4px",
                      background:
                        pat.type === "bullish"
                          ? "rgb(var(--color-gain) / 0.12)"
                          : pat.type === "bearish"
                          ? "rgb(var(--color-loss) / 0.12)"
                          : "rgb(var(--color-base))",
                      color:
                        pat.type === "bullish"
                          ? "rgb(var(--color-gain))"
                          : pat.type === "bearish"
                          ? "rgb(var(--color-loss))"
                          : "rgb(var(--color-text-secondary))",
                    }}
                  >
                    {pat.type.toUpperCase()}
                  </span>
                </div>
                <div style={{ fontSize: "0.72rem", color: "rgb(var(--color-text-secondary))" }}>
                  {formatDate(pat.date)} • {pat.description}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
