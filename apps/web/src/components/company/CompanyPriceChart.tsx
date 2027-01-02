"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createChart, CrosshairMode } from "lightweight-charts";
import { useAppSettings } from "@/components/Providers";
import { ChartFrame } from "@/components/Primitives";
import { formatNumber } from "@/lib/format";

interface Bar {
  date: string;
  open?: number | string | null;
  high?: number | string | null;
  low?: number | string | null;
  close?: number | string | null;
  volume?: number | string | null;
  delivery_percentage?: number | string | null;
}

interface CorpAction {
  action_type?: string;
  ex_date?: string;
  description?: string;
}

type RangeKey = "1D" | "1M" | "3M" | "6M" | "1Y" | "5Y" | "MAX";
type ChartMode = "area" | "candles";

const RANGE_DAYS: Record<RangeKey, number | null> = {
  "1D": 1,
  "1M": 22,
  "3M": 65,
  "6M": 126,
  "1Y": 252,
  "5Y": 1260,
  MAX: null,
};

function computeRollingSma(
  bars: Array<{ time: string; close: number }>,
  period: number,
): Array<{ time: string; value: number }> {
  if (bars.length < period) return [];
  const out: Array<{ time: string; value: number }> = [];
  let sum = 0;
  for (let i = 0; i < bars.length; i++) {
    sum += bars[i]!.close;
    if (i >= period) sum -= bars[i - period]!.close;
    if (i >= period - 1) {
      out.push({
        time: bars[i]!.time,
        value: Math.round((sum / period) * 100) / 100,
      });
    }
  }
  return out;
}

function computeRollingRsi(
  bars: Array<{ time: string; close: number }>,
  period = 14,
): Array<{ time: string; value: number }> {
  if (bars.length <= period) return [];
  const out: Array<{ time: string; value: number }> = [];
  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const diff = bars[i]!.close - bars[i - 1]!.close;
    if (diff >= 0) avgGain += diff;
    else avgLoss -= diff;
  }
  avgGain /= period;
  avgLoss /= period;
  const firstRsi = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  out.push({
    time: bars[period]!.time,
    value: Math.round(firstRsi * 100) / 100,
  });
  for (let i = period + 1; i < bars.length; i++) {
    const diff = bars[i]!.close - bars[i - 1]!.close;
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    const rsi = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    out.push({ time: bars[i]!.time, value: Math.round(rsi * 100) / 100 });
  }
  return out;
}

export function CompanyPriceChart({
  symbol,
  priceHistory,
  corporateActions = [],
  source,
  asOf,
  liveQuote,
}: {
  symbol: string;
  priceHistory: Bar[];
  corporateActions?: CorpAction[];
  source: string;
  asOf: string;
  liveQuote?: {
    price?: number | null;
    marketOpen?: boolean;
    updatedAt?: string;
    source?: string;
    intradayBars?: Array<{ time: number; close: number; volume: number }>;
  } | null;
}) {
  const { theme, grouping } = useAppSettings();
  const containerRef = useRef<HTMLDivElement>(null);
  const [range, setRange] = useState<RangeKey>("1Y");
  const [mode, setMode] = useState<ChartMode>("area");
  const [showSma50, setShowSma50] = useState(false);
  const [showSma200, setShowSma200] = useState(false);
  const [showRsi14, setShowRsi14] = useState(false);
  const [showMarkers, setShowMarkers] = useState(true);

  const allBars = useMemo(() => {
    const byDate = new Map<
      string,
      {
        time: string;
        open: number;
        high: number;
        low: number;
        close: number;
        volume: number;
        deliveryPct: number | null;
      }
    >();
    for (const p of priceHistory || []) {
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
      const dp =
        p.delivery_percentage !== null && p.delivery_percentage !== undefined
          ? Number(p.delivery_percentage)
          : null;
      byDate.set(time, {
        time,
        open,
        high,
        low,
        close,
        volume: Math.max(0, Number(p.volume) || 0),
        deliveryPct: dp !== null && Number.isFinite(dp) && dp > 0 ? dp : null,
      });
    }
    // Only timestamped historical OHLC belongs in the daily candle series.
    // A latest quote (especially an EOD fallback) is not an exchange OHLC bar.
    return Array.from(byDate.values()).sort((a, b) =>
      a.time.localeCompare(b.time),
    );
  }, [priceHistory]);

  const intradayBars = useMemo(() => {
    const raw = liveQuote?.intradayBars || [];
    const byTs = new Map<
      number,
      {
        time: any;
        open: number;
        high: number;
        low: number;
        close: number;
        volume: number;
        deliveryPct: number | null;
      }
    >();
    for (const b of raw) {
      if (!Number.isFinite(b.time) || !Number.isFinite(b.close) || b.close <= 0)
        continue;
      const istTs = Math.floor(b.time) + 19800; // display IST wall-clock time on Lightweight Charts axis
      byTs.set(istTs, {
        time: istTs as any,
        open: b.close,
        high: b.close,
        low: b.close,
        close: b.close,
        volume: Math.max(0, Number(b.volume) || 0),
        deliveryPct: null,
      });
    }
    return Array.from(byTs.values()).sort(
      (a, b) => Number(a.time) - Number(b.time),
    );
  }, [liveQuote]);

  const bars = useMemo(() => {
    if (range === "1D") return intradayBars;
    if (allBars.length === 0) return allBars;
    const calDays: Record<RangeKey, number | null> = {
      "1D": 1,
      "1M": 31,
      "3M": 92,
      "6M": 183,
      "1Y": 366,
      "5Y": 1826,
      MAX: null,
    };
    const days = calDays[range];
    if (!days) return allBars;
    const latestMs = Date.parse(allBars[allBars.length - 1]!.time);
    if (!Number.isFinite(latestMs)) return allBars;
    const cutoffIso = new Date(latestMs - days * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const filtered = allBars.filter((b) => b.time >= cutoffIso);
    return filtered.length >= 2
      ? filtered
      : allBars.slice(
          -Math.min(allBars.length, RANGE_DAYS[range] || allBars.length),
        );
  }, [allBars, intradayBars, range]);

  const stats = useMemo(() => {
    if (bars.length === 0) return null;
    const first = bars[0]!;
    const last = bars[bars.length - 1]!;
    const diff = last.close - first.close;
    const pct = first.close > 0 ? (diff / first.close) * 100 : 0;
    const delVals = bars
      .map((b) => b.deliveryPct)
      .filter((v): v is number => v !== null);
    const avgDelivery =
      delVals.length > 0
        ? delVals.reduce((a, b) => a + b, 0) / delVals.length
        : null;
    const latestDelivery =
      last.deliveryPct ??
      (delVals.length > 0 ? delVals[delVals.length - 1]! : null);
    const endDate =
      range === "1D" && typeof last.time === "number"
        ? `${new Date((last.time - 19800) * 1000).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false })} IST`
        : String(last.time);
    return {
      startPrice: first.close,
      endPrice: last.close,
      endDate,
      diff,
      pct,
      avgDelivery,
      latestDelivery,
    };
  }, [bars, range]);

  const takeaway = useMemo(() => {
    if (!stats)
      return range === "1D"
        ? "No provider observations available."
        : "End-of-day OHLCV price history.";
    const sign = stats.diff >= 0 ? "▲ +" : "▼ ";
    return `${range} move: ${sign}₹${Math.abs(stats.diff).toFixed(2)} (${stats.pct >= 0 ? "+" : ""}${stats.pct.toFixed(2)}%) · Start ₹${formatNumber(stats.startPrice, grouping, 2)} → Close ₹${formatNumber(stats.endPrice, grouping, 2)} (${stats.endDate})`;
  }, [stats, range, grouping]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || bars.length === 0) return;

    const isDark = theme === "dark";
    const chart = createChart(el, {
      width: el.clientWidth || 880,
      height: 340,
      layout: {
        background: { color: isDark ? "#111A2E" : "#FFFFFF" },
        textColor: isDark ? "#CBD5E1" : "#334155",
      },
      grid: {
        vertLines: {
          color: isDark ? "rgba(51, 65, 85, 0.35)" : "rgba(226, 232, 240, 0.7)",
        },
        horzLines: {
          color: isDark ? "rgba(51, 65, 85, 0.35)" : "rgba(226, 232, 240, 0.7)",
        },
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderVisible: false },
      timeScale: {
        borderVisible: false,
        timeVisible: range === "1D",
        secondsVisible: false,
      },
    });

    // The provider response contains only closes, not real OHLC candles.
    const closeOnly = range === "1D" || mode === "area";
    const mainSeries = closeOnly
      ? chart.addBaselineSeries({
          baseValue: { type: "price", price: bars[0]!.close },
          topLineColor: isDark ? "#4ADE80" : "#0F766E",
          topFillColor1: isDark
            ? "rgba(74, 222, 128, 0.28)"
            : "rgba(15, 118, 110, 0.22)",
          topFillColor2: isDark
            ? "rgba(74, 222, 128, 0.02)"
            : "rgba(15, 118, 110, 0.02)",
          bottomLineColor: isDark ? "#F87171" : "#B91C1C",
          bottomFillColor1: isDark
            ? "rgba(248, 113, 113, 0.02)"
            : "rgba(185, 28, 28, 0.02)",
          bottomFillColor2: isDark
            ? "rgba(248, 113, 113, 0.25)"
            : "rgba(185, 28, 28, 0.20)",
          lineWidth: 2,
        })
      : chart.addCandlestickSeries({
          upColor: "#15803D",
          downColor: "#B91C1C",
          borderVisible: false,
          wickUpColor: "#15803D",
          wickDownColor: "#B91C1C",
        });

    if (closeOnly) {
      mainSeries.setData(bars.map((b) => ({ time: b.time, value: b.close })));
    } else {
      mainSeries.setData(
        bars.map(({ time, open, high, low, close }) => ({
          time,
          open,
          high,
          low,
          close,
        })),
      );
    }

    if (range !== "1D" && showMarkers && corporateActions.length > 0) {
      const barDates = new Set(bars.map((b) => b.time));
      const minDate = bars[0]!.time;
      const maxDate = bars[bars.length - 1]!.time;
      const markers = corporateActions
        .map((ca) => {
          const dt = String(ca.ex_date || "").slice(0, 10);
          if (!dt || dt < minDate || dt > maxDate) return null;
          const snapped = barDates.has(dt)
            ? dt
            : bars.find((b) => b.time >= dt)?.time;
          if (!snapped) return null;
          const type = String(ca.action_type || "").toUpperCase();
          const code =
            type === "BONUS"
              ? "B"
              : type === "SPLIT"
                ? "S"
                : type === "RIGHTS"
                  ? "R"
                  : "D";
          return {
            time: snapped as any,
            position: "aboveBar" as const,
            color: code === "B" || code === "S" ? "#E69F00" : "#0072B2",
            shape: "circle" as const,
            text: code,
          };
        })
        .filter((m): m is NonNullable<typeof m> => m !== null)
        .sort((a, b) => String(a.time).localeCompare(String(b.time)));
      if (markers.length > 0) {
        mainSeries.setMarkers(markers);
      }
    }

    const visibleStart = bars[0]!.time;
    if (range !== "1D" && showSma50) {
      const sma50 = computeRollingSma(allBars, 50).filter(
        (p) => p.time >= visibleStart,
      );
      if (sma50.length > 0) {
        const s50 = chart.addLineSeries({
          color: "#0072B2",
          lineWidth: 2,
          title: "SMA 50",
        });
        s50.setData(sma50);
      }
    }
    if (range !== "1D" && showSma200) {
      const sma200 = computeRollingSma(allBars, 200).filter(
        (p) => p.time >= visibleStart,
      );
      if (sma200.length > 0) {
        const s200 = chart.addLineSeries({
          color: "#E69F00",
          lineWidth: 2,
          title: "SMA 200",
        });
        s200.setData(sma200);
      }
    }
    if (range !== "1D" && showRsi14) {
      const rsi14 = computeRollingRsi(allBars, 14).filter(
        (p) => p.time >= visibleStart,
      );
      if (rsi14.length > 0) {
        const rsiSeries = chart.addLineSeries({
          color: "#A855F7",
          lineWidth: 2,
          title: "RSI 14",
          priceScaleId: "rsi",
        });
        rsiSeries.priceScale().applyOptions({
          scaleMargins: { top: 0.72, bottom: 0.04 },
          borderVisible: false,
        });
        rsiSeries.setData(rsi14);
      }
    }

    if (bars.some((b) => b.volume > 0)) {
      const vol = chart.addHistogramSeries({
        priceFormat: { type: "volume" },
        priceScaleId: "",
      });
      vol.priceScale().applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
      vol.setData(
        bars.map((b) => ({
          time: b.time,
          value: b.volume,
          color:
            b.close >= b.open
              ? "rgba(21, 128, 61, 0.30)"
              : "rgba(185, 28, 28, 0.30)",
        })),
      );
    }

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
  }, [
    bars,
    allBars,
    corporateActions,
    theme,
    mode,
    range,
    showSma50,
    showSma200,
    showRsi14,
    showMarkers,
  ]);

  return (
    <ChartFrame
      title={`${symbol} ${range === "1D" ? "Intraday Provider Close" : "EOD Price"} & Volume`}
      takeaway={takeaway}
      source={
        range === "1D"
          ? liveQuote?.source || "Provider close observations"
          : source
      }
      asOf={
        range === "1D"
          ? intradayBars.length > 0
            ? new Date(
                (Number(intradayBars[intradayBars.length - 1]!.time) - 19800) *
                  1000,
              ).toISOString()
            : "Unavailable"
          : asOf
      }
      csvFilename={`${symbol}_${range === "1D" ? "provider_close" : "eod"}_${range}.csv`}
      headers={
        range === "1D"
          ? ["Observation time (UTC)", "Close", "Volume"]
          : ["Date", "Open", "High", "Low", "Close", "Volume", "Delivery %"]
      }
      rows={[...bars]
        .reverse()
        .map((b) =>
          range === "1D"
            ? [
                new Date((Number(b.time) - 19800) * 1000).toISOString(),
                b.close,
                b.volume,
              ]
            : [
                b.time,
                b.open,
                b.high,
                b.low,
                b.close,
                b.volume,
                b.deliveryPct ?? "",
              ],
        )}
    >
      <div className="company-chart-toolbar">
        <div
          style={{
            display: "flex",
            gap: 10,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", gap: 4 }}>
            {(Object.keys(RANGE_DAYS) as RangeKey[])
              .filter((r) => r !== "1D" || intradayBars.length > 0)
              .map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`btn-chip ${range === r ? "active" : ""}`}
                  onClick={() => setRange(r)}
                >
                  {r === "1D" ? "1D Provider" : r}
                </button>
              ))}
          </div>
          <div style={{ display: "flex", gap: 4 }}>
            <button
              type="button"
              className={`btn-chip ${range === "1D" || mode === "area" ? "active" : ""}`}
              onClick={() => setMode("area")}
            >
              Area
            </button>
            <button
              type="button"
              className={`btn-chip ${range !== "1D" && mode === "candles" ? "active" : ""}`}
              disabled={range === "1D"}
              title={
                range === "1D"
                  ? "Provider supplies closes, not OHLC candles"
                  : undefined
              }
              onClick={() => setMode("candles")}
            >
              Candles
            </button>
          </div>
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              fontSize: 12,
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={showSma50}
              onChange={(e) => setShowSma50(e.target.checked)}
            />
            SMA 50
          </label>
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              fontSize: 12,
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={showSma200}
              onChange={(e) => setShowSma200(e.target.checked)}
            />
            SMA 200
          </label>
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              fontSize: 12,
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={showRsi14}
              onChange={(e) => setShowRsi14(e.target.checked)}
            />
            RSI 14
          </label>
          {corporateActions.length > 0 && (
            <label
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={showMarkers}
                onChange={(e) => setShowMarkers(e.target.checked)}
              />
              Events
            </label>
          )}
        </div>

        {stats && (
          <div
            className="mono num"
            style={{
              fontSize: 12,
              display: "flex",
              gap: 10,
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <span style={{ color: "var(--muted)" }}>Close {stats.endDate}</span>
            <strong>₹{formatNumber(stats.endPrice, grouping, 2)}</strong>
            <span
              style={{
                color: stats.diff >= 0 ? "var(--positive)" : "var(--negative)",
                fontWeight: 700,
              }}
            >
              {range} {stats.diff >= 0 ? "+" : ""}
              {stats.diff.toFixed(2)} ({stats.pct >= 0 ? "+" : ""}
              {stats.pct.toFixed(2)}%)
            </span>
            {stats.latestDelivery !== null && (
              <span style={{ color: "var(--muted)" }}>
                Del {stats.latestDelivery.toFixed(0)}%
                {stats.avgDelivery !== null
                  ? ` (Avg ${stats.avgDelivery.toFixed(0)}%)`
                  : ""}
              </span>
            )}
          </div>
        )}
      </div>
      {bars.length === 0 ? (
        <div className="state-box">
          No EOD price bars available for {symbol}.
        </div>
      ) : (
        <div
          ref={containerRef}
          style={{ width: "100%", height: 340 }}
          aria-label={`Interactive EOD price chart for ${symbol}`}
        />
      )}
    </ChartFrame>
  );
}
