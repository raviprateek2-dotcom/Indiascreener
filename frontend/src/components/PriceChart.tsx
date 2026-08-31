/* eslint-disable no-restricted-syntax, @typescript-eslint/no-explicit-any -- Canvas Lightweight-Charts tokens */
"use client";

/**
 * Price chart — Next-Gen High-Retention Institutional Chart Engine.
 *
 * Capabilities:
 * - TradingView Lightweight Charts v5 Canvas Engine.
 * - Multi-Style Rendering: True Candlesticks (OHLC) & Smooth Gradient Area Line.
 * - Logarithmic Scale ($Log$) & Linear Scale Toggle for multi-bagger histories.
 * - Live Crosshair HUD & Dynamic Legend showing O, H, L, C, Volume, % Change, and active SMAs/EMAs.
 * - Period Performance Return Pill (e.g. ▲ +142.5% (₹+612.40)).
 * - Interactive Timeline Event Markers ('D' Dividends, 'S' Splits, 'E' Results).
 * - NIFTY 50 / Benchmark Outperformance Overlay.
 * - Fullscreen Institutional Analysis Mode (expanded 80vh layout).
 * - One-Click Social PNG Snapshot Export & CSV Dataset Download.
 * - WCAG 2.1 AA accessible summary for screen readers.
 */

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Camera, Download, TrendingUp, BarChart2, FileText } from "lucide-react";
import {
  AreaSeries,
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  LineSeries,
  PriceScaleMode,
  createChart,
  createSeriesMarkers,
  type IChartApi,
  type IRange,
  type Time,
} from "lightweight-charts";

import { useTheme } from "@/components/ThemeProvider";
import { MACDChart } from "@/components/MACDChart";
import { RSIChart } from "@/components/RSIChart";
import { VolumeChart } from "@/components/VolumeChart";
import { EM_DASH, formatCurrency, formatDate, formatPercent } from "@/lib/format";
import { tokenColor } from "@/lib/theme";
import type { IndicatorPoint, PriceRange, PriceSeries } from "@/lib/types";
import {
  calculateSMA,
  calculateEMA,
  calculateBollingerBands,
  calculateRSI,
  calculateMACD,
  calculateVolumeMA,
} from "@/lib/technicals";

type IndicatorVisibility = {
  sma: boolean;
  ema: boolean;
  rsi: boolean;
  macd: boolean;
  bollinger: boolean;
};

type ChartType = "candles" | "area";

type HoverHudData = {
  date: string;
  open: number | null;
  high: number | null;
  low: number | null;
  close: number | null;
  volume: number | null;
  changeAbs: number | null;
  changePct: number | null;
  sma50: number | null;
  sma200: number | null;
  ema20: number | null;
};

const RANGES: { key: PriceRange; label: string }[] = [
  { key: "1w", label: "1W" },
  { key: "1m", label: "1M" },
  { key: "3m", label: "3M" },
  { key: "6m", label: "6M" },
  { key: "1y", label: "1Y" },
  { key: "3y", label: "3Y" },
  { key: "5y", label: "5Y" },
  { key: "max", label: "Max" },
];

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function chartColors() {
  return {
    background: tokenColor("--color-base"),
    text: tokenColor("--color-text-secondary"),
    grid: tokenColor("--color-elevated"),
    border: tokenColor("--color-border"),
    up: tokenColor("--color-gain-strong"),
    down: tokenColor("--color-loss-strong"),
    closeLine: tokenColor("--color-accent"),
    areaTop: tokenColor("--color-accent"),
    areaBottom: tokenColor("--color-base"),
    marker: tokenColor("--color-accent"),
    sma50: tokenColor("--color-series-3"),
    sma200: tokenColor("--color-series-4"),
    ema20: tokenColor("--color-series-1"),
    ema50: tokenColor("--color-series-2"),
    ema200: tokenColor("--color-series-5"),
    bollinger: tokenColor("--color-accent"),
    benchmark: "#6366F1", // Indigo
  };
}

function summarise(series: PriceSeries) {
  const withClose = series.prices.filter((p) => p.close !== null);
  if (withClose.length === 0) return null;

  const closes = withClose.map((p) => p.close as number);
  const highs = series.prices.map((p) => p.high ?? p.close).filter((v): v is number => v !== null);
  const lows = series.prices.map((p) => p.low ?? p.close).filter((v): v is number => v !== null);

  const firstClose = closes[0];
  const latestClose = closes[closes.length - 1];
  const returnAbs = latestClose - firstClose;
  const returnPct = firstClose !== 0 ? (returnAbs / firstClose) * 100 : 0;

  return {
    from: withClose[0].date,
    to: withClose[withClose.length - 1].date,
    latestClose,
    high: Math.max(...highs),
    low: Math.min(...lows),
    returnAbs,
    returnPct,
  };
}

function PriceChartComponent({
  symbol,
  initialSeries,
}: {
  symbol: string;
  initialSeries: PriceSeries | null;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const cacheRef = useRef<Record<string, PriceSeries>>(
    initialSeries ? { "1y": initialSeries } : {},
  );
  const { resolved } = useTheme();

  const [range, setRange] = useState<PriceRange>("1y");
  const [chartType, setChartType] = useState<ChartType>("area");
  const [isLogScale, setIsLogScale] = useState<boolean>(false);
  const [showBenchmark, setShowBenchmark] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const [indicators, setIndicators] = useState<IndicatorVisibility>({
    sma: true,
    ema: false,
    rsi: false,
    macd: false,
    bollinger: false,
  });

  const [syncRange, setSyncRange] = useState<IRange<number> | null>(null);
  const [hoverData, setHoverData] = useState<HoverHudData | null>(null);

  const handleLogicalRangeChange = useCallback(
    (r: IRange<number> | null) => setSyncRange(r),
    [],
  );

  const [settled, setSettled] = useState<{
    symbol: string;
    range: PriceRange;
    series: PriceSeries | null;
    failed: boolean;
  }>({ symbol, range: "1y", series: initialSeries, failed: false });

  const series = settled.series;
  const failed = settled.failed;
  const loading = settled.symbol !== symbol || settled.range !== range;

  // Range changes fetch through the proxy, reusing cached ranges when available
  useEffect(() => {
    if (!loading) return;

    if (cacheRef.current[range] && settled.symbol === symbol) {
      setSettled({ symbol, range, series: cacheRef.current[range], failed: false });
      return;
    }

    let cancelled = false;
    fetch(`/api/companies/${encodeURIComponent(symbol)}/prices?range=${range}&interval=auto`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: PriceSeries) => {
        if (!cancelled) {
          cacheRef.current[range] = data;
          setSettled({ symbol, range, series: data, failed: false });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSettled((prev) => ({ symbol, range, series: prev.series, failed: true }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [symbol, range, loading, settled.symbol]);

  const summary = useMemo(() => (series ? summarise(series) : null), [series]);

  // Lookup map for indicators & price change
  const priceMap = useMemo(() => {
    if (!series) return new Map();
    return new Map(series.prices.map((p, idx) => {
      const prevClose = idx > 0 ? series.prices[idx - 1].close : p.close;
      const c = p.close ?? 0;
      const prev = prevClose ?? c;
      const changeAbs = c - prev;
      const changePct = prev !== 0 ? (changeAbs / prev) * 100 : 0;
      return [p.date, { ...p, changeAbs, changePct }];
    }));
  }, [series]);

  // Dynamic Mathematical Indicator Engine across active timeframe
  const computedTechnicals = useMemo(() => {
    if (!series || !series.prices.length) return null;
    const closes = series.prices.map((p) => p.close);
    const volumes = series.prices.map((p) => p.volume);

    const sma50 = calculateSMA(closes, 50);
    const sma200 = calculateSMA(closes, 200);
    const ema20 = calculateEMA(closes, 20);
    const ema50 = calculateEMA(closes, 50);
    const ema200 = calculateEMA(closes, 200);
    const bollinger = calculateBollingerBands(closes, 20, 2);
    const rsi14 = calculateRSI(closes, 14);
    const macd = calculateMACD(closes, 12, 26, 9);
    const volumeMA = calculateVolumeMA(volumes, 20);

    const fullIndicatorPoints: IndicatorPoint[] = series.prices.map((p, idx) => ({
      date: p.date,
      sma_50: sma50[idx],
      sma_200: sma200[idx],
      ema_20: ema20[idx],
      ema_50: ema50[idx],
      ema_200: ema200[idx],
      bollinger_pct_b: bollinger.pctB[idx],
      rsi_14: rsi14[idx],
      macd: macd.macd[idx],
      macd_signal: macd.signal[idx],
      obv: null,
      volatility_20d: null,
      volume_ratio: null,
    }));

    return {
      sma50,
      sma200,
      ema20,
      ema50,
      ema200,
      bollinger,
      rsi14,
      macd,
      volumeMA,
      indicatorPoints: fullIndicatorPoints,
    };
  }, [series]);

  const indMap = useMemo(() => {
    if (!computedTechnicals) return new Map();
    return new Map(computedTechnicals.indicatorPoints.map((ind) => [ind.date, ind]));
  }, [computedTechnicals]);

  const handleDownloadCsv = useCallback(() => {
    if (!series || !series.prices.length) return;
    const lines = [
      "Date,Open,High,Low,Close,Volume,SMA_50,SMA_200,EMA_20,EMA_50,EMA_200,RSI_14,MACD",
    ];
    for (const p of series.prices) {
      const ind = indMap.get(p.date);
      const row = [
        p.date,
        p.open ?? "",
        p.high ?? "",
        p.low ?? "",
        p.close ?? "",
        p.volume ?? "",
        ind?.sma_50 ?? "",
        ind?.sma_200 ?? "",
        ind?.ema_20 ?? "",
        ind?.ema_50 ?? "",
        ind?.ema_200 ?? "",
        ind?.rsi_14 ?? "",
        ind?.macd ?? "",
      ];
      lines.push(row.join(","));
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${symbol}_prices_${range}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }, [series, symbol, range, indMap]);

  const handleDownloadSnapshot = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const canvas = container.querySelector("canvas");
    if (!canvas) return;
    try {
      const imgUrl = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = imgUrl;
      link.download = `${symbol}_chart_${range}_thescreener.png`;
      link.click();
    } catch {
      // Best effort fallback
    }
  }, [symbol, range]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !series) return;

    const COLORS = chartColors();

    const chart = createChart(container, {
      layout: {
        background: { type: ColorType.Solid, color: COLORS.background },
        textColor: COLORS.text,
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: COLORS.grid },
        horzLines: { color: COLORS.grid },
      },
      rightPriceScale: {
        borderColor: COLORS.border,
        mode: isLogScale ? (PriceScaleMode?.Logarithmic ?? 1) : (PriceScaleMode?.Normal ?? 0),
      },
      timeScale: {
        borderColor: COLORS.border,
        timeVisible: false,
        tickMarkFormatter: (time: Time) => {
          if (typeof time === "string") {
            const parts = time.split("-");
            if (parts.length === 3) {
              const [y, m, d] = parts;
              const monthName = MONTH_NAMES[parseInt(m, 10) - 1] || m;
              if (range === "1w" || range === "1m") {
                return `${parseInt(d, 10)} ${monthName}`;
              }
              if (range === "3m" || range === "6m" || range === "1y") {
                return `${monthName} '${y.slice(2)}`;
              }
              return y;
            }
          }
          return String(time);
        },
      },
      crosshair: { mode: CrosshairMode.Normal },
      autoSize: true,
      handleScroll: {
        mouseWheel: false, // Do NOT trap page mouse wheel scrolling
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: false,
      },
      handleScale: {
        axisPressedMouseMove: true,
        mouseWheel: false, // Prevents dead-scroll when hovering over chart
        pinch: true,
      },
    });
    chartRef.current = chart;

    // Crosshair hover listener for HUD
    chart.subscribeCrosshairMove((param) => {
      if (!param.time || !param.point) {
        setHoverData(null);
        return;
      }
      const dateStr = String(param.time);
      const p = priceMap.get(dateStr);
      const ind = indMap.get(dateStr);
      if (p) {
        setHoverData({
          date: dateStr,
          open: p.open ?? null,
          high: p.high ?? null,
          low: p.low ?? null,
          close: p.close ?? null,
          volume: p.volume ?? null,
          changeAbs: p.changeAbs ?? null,
          changePct: p.changePct ?? null,
          sma50: ind?.sma_50 ?? null,
          sma200: ind?.sma_200 ?? null,
          ema20: ind?.ema_20 ?? null,
        });
      }
    });

    const candles = series.prices
      .filter((p) => p.has_ohlc)
      .map((p) => ({
        time: p.date as Time,
        open: p.open as number,
        high: p.high as number,
        low: p.low as number,
        close: p.close as number,
      }));

    const closeOnly = series.prices
      .filter((p) => !p.has_ohlc && p.close !== null)
      .map((p) => ({ time: p.date as Time, value: p.close as number }));

    const fullCloseSeries = series.prices
      .filter((p) => p.close !== null)
      .map((p) => ({ time: p.date as Time, value: p.close as number }));

    // Primary Series Rendering (Candlestick vs Area Line)
    let primarySeriesRef: any = null;

    if (chartType === "area") {
      const areaSeries = chart.addSeries(AreaSeries, {
        topColor: "rgba(16, 185, 129, 0.28)",
        bottomColor: "rgba(16, 185, 129, 0.00)",
        lineColor: COLORS.up,
        lineWidth: 2,
        priceLineVisible: true,
        lastValueVisible: true,
      });
      areaSeries.setData(fullCloseSeries);
      primarySeriesRef = areaSeries;
    } else {
      // Candlestick Mode with Line Handover for Close-only History
      if (closeOnly.length > 0) {
        const lineSeries = chart.addSeries(LineSeries, {
          color: COLORS.closeLine,
          lineWidth: 2,
          priceLineVisible: false,
          lastValueVisible: candles.length === 0,
        });
        lineSeries.setData(closeOnly);
        primarySeriesRef = lineSeries;
      }

      if (candles.length > 0) {
        const candleSeries = chart.addSeries(CandlestickSeries, {
          upColor: COLORS.up,
          downColor: COLORS.down,
          wickUpColor: COLORS.up,
          wickDownColor: COLORS.down,
          borderVisible: false,
        });
        candleSeries.setData(candles);
        primarySeriesRef = candleSeries;
      }
    }

    // Timeline Event Markers ('D' Dividends, 'S' Splits, 'E' Results)
    const eventMarkers: any[] = [];
    if (series.events && series.events.length > 0) {
      for (const ev of series.events) {
        eventMarkers.push({
          time: ev.date as Time,
          position: "belowBar",
          color: ev.color || COLORS.marker,
          shape: "circle",
          text: ev.badge || ev.type[0],
        });
      }
    } else if (series.corporate_actions && series.corporate_actions.length > 0) {
      for (const action of series.corporate_actions) {
        eventMarkers.push({
          time: action.action_date as Time,
          position: "belowBar",
          color: COLORS.marker,
          shape: "arrowUp",
          text: action.type,
        });
      }
    }

    if (primarySeriesRef && eventMarkers.length > 0) {
      createSeriesMarkers(primarySeriesRef, eventMarkers);
    }

    // NIFTY 50 Benchmark Overlay
    if (showBenchmark && series.benchmark && series.benchmark.points.length > 0) {
      const benchData = series.benchmark.points
        .filter((b) => b.close !== null)
        .map((b) => ({ time: b.date as Time, value: b.close as number }));

      if (benchData.length > 0) {
        const benchSeries = chart.addSeries(LineSeries, {
          color: COLORS.benchmark,
          lineWidth: 1,
          lineStyle: 2, // Dashed
          priceLineVisible: false,
          lastValueVisible: true,
          title: "NIFTY 50",
          priceScaleId: "benchmark",
        });
        benchSeries.setData(benchData);
        chart.priceScale("benchmark").applyOptions({
          scaleMargins: { top: 0.1, bottom: 0.1 },
        });
      }
    }

    // SMA Overlays (Dynamic Rolling Calculations)
    if (indicators.sma && computedTechnicals) {
      const sma50Data = series.prices
        .map((p, idx) => ({ time: p.date as Time, value: computedTechnicals.sma50[idx] }))
        .filter((d): d is { time: Time; value: number } => d.value !== null && !isNaN(d.value));

      const sma200Data = series.prices
        .map((p, idx) => ({ time: p.date as Time, value: computedTechnicals.sma200[idx] }))
        .filter((d): d is { time: Time; value: number } => d.value !== null && !isNaN(d.value));

      if (sma50Data.length > 0) {
        const sma50Series = chart.addSeries(LineSeries, {
          color: COLORS.sma50,
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
          title: "SMA 50",
        });
        sma50Series.setData(sma50Data);
      }

      if (sma200Data.length > 0) {
        const sma200Series = chart.addSeries(LineSeries, {
          color: COLORS.sma200,
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
          title: "SMA 200",
        });
        sma200Series.setData(sma200Data);
      }
    }

    // EMA Overlays (Dynamic Rolling Calculations)
    if (indicators.ema && computedTechnicals) {
      const emaConfigs = [
        { data: computedTechnicals.ema20, color: COLORS.ema20, title: "EMA 20" },
        { data: computedTechnicals.ema50, color: COLORS.ema50, title: "EMA 50" },
        { data: computedTechnicals.ema200, color: COLORS.ema200, title: "EMA 200" },
      ];
      for (const cfg of emaConfigs) {
        const data = series.prices
          .map((p, idx) => ({ time: p.date as Time, value: cfg.data[idx] }))
          .filter((d): d is { time: Time; value: number } => d.value !== null && !isNaN(d.value));
        if (data.length > 0) {
          const s = chart.addSeries(LineSeries, {
            color: cfg.color,
            lineWidth: 1,
            priceLineVisible: false,
            lastValueVisible: false,
            title: cfg.title,
          });
          s.setData(data);
        }
      }
    }

    // Bollinger Bands Overlays (Upper, Mid, Lower Channels)
    if (indicators.bollinger && computedTechnicals) {
      const upperData = series.prices
        .map((p, idx) => ({ time: p.date as Time, value: computedTechnicals.bollinger.upper[idx] }))
        .filter((d): d is { time: Time; value: number } => d.value !== null && !isNaN(d.value));

      const lowerData = series.prices
        .map((p, idx) => ({ time: p.date as Time, value: computedTechnicals.bollinger.lower[idx] }))
        .filter((d): d is { time: Time; value: number } => d.value !== null && !isNaN(d.value));

      const middleData = series.prices
        .map((p, idx) => ({ time: p.date as Time, value: computedTechnicals.bollinger.middle[idx] }))
        .filter((d): d is { time: Time; value: number } => d.value !== null && !isNaN(d.value));

      if (upperData.length > 0) {
        const uSeries = chart.addSeries(LineSeries, {
          color: "rgba(240, 180, 41, 0.6)",
          lineWidth: 1,
          lineStyle: 2,
          priceLineVisible: false,
          lastValueVisible: false,
          title: "BB Upper",
        });
        uSeries.setData(upperData);
      }
      if (middleData.length > 0) {
        const mSeries = chart.addSeries(LineSeries, {
          color: "rgba(240, 180, 41, 0.8)",
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
          title: "BB Mid (20)",
        });
        mSeries.setData(middleData);
      }
      if (lowerData.length > 0) {
        const lSeries = chart.addSeries(LineSeries, {
          color: "rgba(240, 180, 41, 0.6)",
          lineWidth: 1,
          lineStyle: 2,
          priceLineVisible: false,
          lastValueVisible: false,
          title: "BB Lower",
        });
        lSeries.setData(lowerData);
      }
    }

    chart.timeScale().fitContent();
    chart.timeScale().subscribeVisibleLogicalRangeChange(handleLogicalRangeChange);

    return () => {
      chart.remove();
      chartRef.current = null;
    };
  }, [
    series,
    resolved,
    chartType,
    isLogScale,
    showBenchmark,
    indicators.sma,
    indicators.ema,
    indicators.bollinger,
    range,
    handleLogicalRangeChange,
    priceMap,
    indMap,
    computedTechnicals,
  ]);

  const isPositiveReturn = (summary?.returnPct ?? 0) >= 0;

  return (
    <section
      className={`flex flex-col gap-4 pt-0 transition-all ${
        isFullscreen
          ? "fixed inset-0 z-50 bg-base p-6 sm:p-10 overflow-y-auto"
          : "min-h-[420px]"
      }`}
      aria-labelledby="price-chart-heading"
    >
      {/* Chart Top Header & Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2
            id="price-chart-heading"
            className="font-display text-section-heading text-text-primary"
          >
            Price Analysis
          </h2>

          {/* Period Performance Return Pill */}
          {summary && (
            <div
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums border ${
                isPositiveReturn
                  ? "bg-gain/10 text-gain-strong border-gain/20"
                  : "bg-loss/10 text-loss-strong border-loss/20"
              }`}
            >
              <span>{isPositiveReturn ? "▲ +" : "▼ "}</span>
              <span>{formatPercent(Math.abs(summary.returnPct))}</span>
              <span className="text-text-secondary/70 font-normal">
                ({formatCurrency(summary.returnAbs)})
              </span>
            </div>
          )}
        </div>

        {/* Right Action Controls: Range Selector + Mode Switchers */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Timeframe Selector Tabs */}
          <div role="tablist" aria-label="Chart period" className="flex flex-wrap gap-1 bg-surface border border-border/60 p-0.5 rounded-md">
            {RANGES.map((option) => {
              const selected = option.key === range;
              return (
                <button
                  key={option.key}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  onClick={() => setRange(option.key)}
                  className={[
                    "rounded px-2.5 py-1 text-label uppercase transition-colors press-scale",
                    selected
                      ? "bg-elevated text-text-primary font-semibold shadow-xs"
                      : "text-text-secondary hover:text-text-primary hover:bg-elevated/40",
                  ].join(" ")}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          {/* Display Mode: Candle vs Area */}
          <div className="inline-flex rounded-md border border-border bg-surface p-0.5">
            <button
              type="button"
              onClick={() => setChartType("candles")}
              aria-label="Candlestick mode"
              className={`inline-flex items-center justify-center rounded px-2 py-1 text-xs transition-colors ${
                chartType === "candles"
                  ? "bg-elevated text-text-primary font-medium shadow-xs"
                  : "text-text-secondary hover:text-text-primary"
              }`}
              title="Candlestick Chart"
            >
              <BarChart2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setChartType("area")}
              aria-label="Area mode"
              className={`inline-flex items-center justify-center rounded px-2 py-1 text-xs transition-colors ${
                chartType === "area"
                  ? "bg-elevated text-text-primary font-medium shadow-xs"
                  : "text-text-secondary hover:text-text-primary"
              }`}
              title="Area Line Chart"
            >
              <TrendingUp className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Log Scale Toggle */}
          <button
            type="button"
            onClick={() => setIsLogScale((v) => !v)}
            aria-pressed={isLogScale}
            className={`rounded border px-2.5 py-1 text-xs font-medium transition-colors press-scale ${
              isLogScale
                ? "border-accent bg-accent/15 text-accent font-semibold shadow-xs"
                : "border-border bg-surface text-text-secondary hover:text-text-primary hover:bg-elevated"
            }`}
            title="Toggle Logarithmic Price Scale"
          >
            Log
          </button>

          {/* Benchmark Outperformance Overlay Toggle */}
          <button
            type="button"
            onClick={() => setShowBenchmark((v) => !v)}
            aria-pressed={showBenchmark}
            className={`hidden sm:inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium transition-colors press-scale ${
              showBenchmark
                ? "border-indigo-500 bg-indigo-500/15 text-indigo-400 font-semibold"
                : "border-border bg-surface text-text-secondary hover:text-text-primary hover:bg-elevated"
            }`}
            title="Overlay NIFTY 50 Benchmark"
          >
            ⚖️ NIFTY 50
          </button>

          {/* Fullscreen Expand / Dismiss */}
          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            className="rounded border border-border bg-surface px-2.5 py-1 text-xs text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors press-scale"
            title={isFullscreen ? "Exit Fullscreen" : "Expand Fullscreen Mode"}
          >
            {isFullscreen ? "✕ Close" : "⛶ Fullscreen"}
          </button>
        </div>
      </div>

      {series === null || series.points === 0 ? (
        <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
          No price history has been ingested for this company yet.
        </p>
      ) : (
        <>
          {/* Real-Time Interactive Crosshair HUD Bar */}
          <div
            role="group"
            aria-label="Price summary for the selected period"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/80 bg-surface/70 px-4 py-2.5 shadow-xs backdrop-blur-xs"
          >
            {hoverData ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-mono">
                <span className="font-semibold text-text-primary">
                  📅 {formatDate(hoverData.date)}
                </span>
                {hoverData.open !== null && (
                  <span className="text-text-secondary">
                    O: <span className="text-text-primary">{formatCurrency(hoverData.open)}</span>
                  </span>
                )}
                {hoverData.high !== null && (
                  <span className="text-text-secondary">
                    H: <span className="text-text-primary">{formatCurrency(hoverData.high)}</span>
                  </span>
                )}
                {hoverData.low !== null && (
                  <span className="text-text-secondary">
                    L: <span className="text-text-primary">{formatCurrency(hoverData.low)}</span>
                  </span>
                )}
                {hoverData.close !== null && (
                  <span className="text-text-secondary">
                    C: <span className="font-semibold text-text-primary">{formatCurrency(hoverData.close)}</span>
                  </span>
                )}
                {hoverData.changePct !== null && (
                  <span
                    className={`font-semibold ${
                      hoverData.changePct >= 0 ? "text-gain-strong" : "text-loss-strong"
                    }`}
                  >
                    {hoverData.changePct >= 0 ? "+" : ""}
                    {formatPercent(hoverData.changePct)}
                  </span>
                )}
                {hoverData.volume !== null && (
                  <span className="text-text-secondary">
                    Vol: <span className="text-text-primary">{(hoverData.volume / 1000000).toFixed(2)}M</span>
                  </span>
                )}
                {hoverData.sma50 !== null && indicators.sma && (
                  <span className="text-amber-500">
                    SMA50: {formatCurrency(hoverData.sma50)}
                  </span>
                )}
                {hoverData.sma200 !== null && indicators.sma && (
                  <span className="text-purple-500">
                    SMA200: {formatCurrency(hoverData.sma200)}
                  </span>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 text-xs text-text-secondary">
                <span>
                  Latest Close:{" "}
                  <span className="font-bold text-text-primary font-mono">
                    {formatCurrency(summary?.latestClose ?? null)}
                  </span>
                </span>
                <span>
                  Period High:{" "}
                  <span className="font-mono text-text-primary">
                    {formatCurrency(summary?.high ?? null)}
                  </span>
                </span>
                <span>
                  Period Low:{" "}
                  <span className="font-mono text-text-primary">
                    {formatCurrency(summary?.low ?? null)}
                  </span>
                </span>
                {(range === "max" || range === "5y") && (series.history_start_date || summary?.from) && (
                  <span className="border-l border-border pl-4">
                    Inception:{" "}
                    <span className="font-medium text-text-primary">
                      {formatDate(series.history_start_date ?? summary?.from)}
                    </span>
                  </span>
                )}
              </div>
            )}

            {/* Hover Indicator Hint */}
            <span className="text-[11px] text-text-secondary/60 italic hidden md:inline">
              Hover cursor over chart for intraday metrics
            </span>
          </div>

          {/* Technical Indicator Controls & Export Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {series.indicators.length > 0 ? (
              <div
                role="group"
                aria-label="Technical indicator toggles"
                className="flex flex-wrap gap-1.5"
              >
                {(
                  [
                    { key: "sma", label: "SMA" },
                    { key: "ema", label: "EMA" },
                    { key: "bollinger", label: "Bollinger" },
                    { key: "rsi", label: "RSI" },
                    { key: "macd", label: "MACD" },
                  ] as const
                ).map(({ key, label }) => {
                  const active = indicators[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setIndicators((prev) => ({ ...prev, [key]: !prev[key] }))
                      }
                      className={[
                        "rounded border px-2.5 py-1 text-xs transition-colors press-scale",
                        active
                          ? "border-accent bg-accent/15 text-accent font-semibold shadow-xs"
                          : "border-border bg-surface text-text-secondary hover:text-text-primary hover:bg-elevated",
                      ].join(" ")}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            ) : <div />}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadSnapshot}
                className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-2.5 py-1 text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors press-scale"
                title="Download High-Res PNG Chart Image"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Snapshot</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-2.5 py-1 text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors press-scale"
                title={`Download ${range.toUpperCase()} OHLCV & Technicals (.csv)`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV ({range.toUpperCase()})</span>
              </button>
              <a
                href={`/api/backend/companies/${encodeURIComponent(symbol)}/prices/export?range=max`}
                download
                className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-2.5 py-1 text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors press-scale"
                title="Download Full 10-Year Historical Daily OHLCV (.csv)"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>10Y History</span>
              </a>
            </div>
          </div>

          {/* Main Chart Canvas Container */}
          <div className="relative">
            <div
              ref={containerRef}
              className={`w-full transition-all ${isFullscreen ? "h-[560px]" : "h-[420px]"}`}
              aria-hidden="true"
              data-testid="price-chart-canvas"
            />
            {loading ? (
              <div className="absolute inset-0 flex items-center justify-center rounded bg-base/50 backdrop-blur-xs transition-opacity">
                <div className="flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-1.5 shadow-sm">
                  <span className="h-3 w-3 animate-spin rounded-full border-2 border-accent border-t-transparent" />
                  <span className="text-label font-medium uppercase text-text-primary">
                    Loading {range.toUpperCase()} data…
                  </span>
                </div>
              </div>
            ) : null}
          </div>

          {/* Synchronized Volume Sub-Pane */}
          <VolumeChart
            prices={series.prices}
            onLogicalRangeChange={handleLogicalRangeChange}
            logicalRange={syncRange}
          />

          {/* Synchronized RSI (14) Sub-Pane */}
          {indicators.rsi ? (
            <RSIChart
              indicators={computedTechnicals?.indicatorPoints ?? series.indicators}
              onLogicalRangeChange={handleLogicalRangeChange}
              logicalRange={syncRange}
            />
          ) : null}

          {/* Synchronized MACD Sub-Pane */}
          {indicators.macd ? (
            <MACDChart
              indicators={computedTechnicals?.indicatorPoints ?? series.indicators}
              onLogicalRangeChange={handleLogicalRangeChange}
              logicalRange={syncRange}
            />
          ) : null}

          {failed ? (
            <p className="rounded-md border-l-4 border-warning bg-surface px-4 py-3 text-body text-text-secondary">
              That period couldn&apos;t be loaded. The chart still shows the last
              period that did.
            </p>
          ) : null}

          {!series.ohlc_complete ? (
            <p className="text-body text-text-secondary text-xs">
              {series.ohlc_points === 0
                ? "Shown as a closing-price line: daily open, high and low aren't available for this period."
                : `Daily open, high and low are available from ${formatDate(
                    series.ohlc_from,
                  )}; earlier dates are shown as a closing-price line. Candles aren't drawn where those values don't exist.`}
            </p>
          ) : null}

          <p className="sr-only">
            {summary
              ? `Price series for ${symbol} from ${formatDate(summary.from)} to ${formatDate(
                  summary.to,
                )}. ${series.points} trading days. Period high ${formatCurrency(
                  summary.high,
                )}, period low ${formatCurrency(summary.low)}, latest close ${formatCurrency(
                  summary.latestClose,
                )}. ${series.ohlc_points} of ${series.points} days have full open, high and low data.`
              : EM_DASH}
          </p>
        </>
      )}
    </section>
  );
}

export const PriceChart = memo(PriceChartComponent);
