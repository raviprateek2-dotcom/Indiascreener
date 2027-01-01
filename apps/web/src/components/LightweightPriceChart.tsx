"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { createChart, CrosshairMode } from "lightweight-charts";
import { useAppSettings } from "./Providers";
import { ChartFrame } from "./Primitives";

interface Bar {
  date: string;
  open?: number | string | null;
  high?: number | string | null;
  low?: number | string | null;
  close?: number | string | null;
  volume?: number | string | null;
}

export function LightweightPriceChart({
  symbol,
  priceHistory,
  source,
  asOf,
}: {
  symbol: string;
  priceHistory: Bar[];
  source: string;
  asOf: string;
}) {
  const { theme } = useAppSettings();
  const containerRef = useRef<HTMLDivElement>(null);

  const bars = useMemo(() => {
    const byDate = new Map<
      string,
      {
        time: string;
        open: number;
        high: number;
        low: number;
        close: number;
        volume: number;
      }
    >();
    for (const p of priceHistory) {
      const time = String(p.date || "").slice(0, 10);
      const close = Number(p.close);
      if (!time || !Number.isFinite(close) || close <= 0) continue;
      const o = Number(p.open);
      const h = Number(p.high);
      const l = Number(p.low);
      const open = Number.isFinite(o) && o > 0 ? o : close;
      const high =
        Number.isFinite(h) && h > 0
          ? Math.max(h, open, close)
          : Math.max(open, close);
      const low =
        Number.isFinite(l) && l > 0
          ? Math.min(l, open, close)
          : Math.min(open, close);
      byDate.set(time, {
        time,
        open,
        high,
        low,
        close,
        volume: Math.max(0, Number(p.volume) || 0),
      });
    }
    return Array.from(byDate.values()).sort((a, b) =>
      a.time.localeCompare(b.time),
    );
  }, [priceHistory]);

  const takeaway = useMemo(() => {
    if (bars.length < 2) return "End-of-day OHLCV price history.";
    const first = bars[0]!.close;
    const last = bars[bars.length - 1]!.close;
    const pct = first > 0 ? ((last - first) / first) * 100 : 0;
    const arrow = pct >= 0 ? "▲ +" : "▼ ";
    return `Period move: ${arrow}${pct.toFixed(2)}% across ${bars.length} EOD sessions.`;
  }, [bars]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || bars.length === 0) return;

    const isDark = theme === "dark";
    const chart = createChart(el, {
      width: el.clientWidth || 720,
      height: 320,
      layout: {
        background: { color: isDark ? "#111A2E" : "#FFFFFF" },
        textColor: isDark ? "#CBD5E1" : "#334155",
      },
      grid: {
        vertLines: {
          color: isDark ? "rgba(51, 65, 85, 0.45)" : "rgba(226, 232, 240, 0.8)",
        },
        horzLines: {
          color: isDark ? "rgba(51, 65, 85, 0.45)" : "rgba(226, 232, 240, 0.8)",
        },
      },
      crosshair: { mode: CrosshairMode.Normal },
    });

    const candles = chart.addCandlestickSeries({
      upColor: "#15803D",
      downColor: "#B91C1C",
      borderVisible: false,
      wickUpColor: "#15803D",
      wickDownColor: "#B91C1C",
    });
    candles.setData(
      bars.map(({ time, open, high, low, close }) => ({
        time,
        open,
        high,
        low,
        close,
      })),
    );

    const vol = chart.addHistogramSeries({
      priceFormat: { type: "volume" },
      priceScaleId: "",
    });
    vol.priceScale().applyOptions({ scaleMargins: { top: 0.78, bottom: 0 } });
    vol.setData(
      bars.map((b) => ({
        time: b.time,
        value: b.volume,
        color:
          b.close >= b.open
            ? "rgba(21, 128, 61, 0.32)"
            : "rgba(185, 28, 28, 0.32)",
      })),
    );

    chart.timeScale().fitContent();
    const obs = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          chart.applyOptions({ width: Math.floor(entry.contentRect.width) });
        }
      }
    });
    obs.observe(el);

    return () => {
      obs.disconnect();
      chart.remove();
    };
  }, [bars, theme]);

  return (
    <ChartFrame
      title={`${symbol} Price History (EOD Candlesticks & Volume)`}
      takeaway={takeaway}
      source={source}
      asOf={asOf}
      csvFilename={`${symbol}-eod-ohlcv.csv`}
      headers={["Date", "Open", "High", "Low", "Close", "Volume"]}
      rows={bars.map((b) => [b.time, b.open, b.high, b.low, b.close, b.volume])}
    >
      <div ref={containerRef} style={{ width: "100%", minHeight: 320 }} />
    </ChartFrame>
  );
}
