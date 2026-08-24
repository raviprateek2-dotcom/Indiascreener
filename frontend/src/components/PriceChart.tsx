"use client";

/**
 * Price chart — BUILD_PLAN.md Prompt 5, final section.
 *
 * **The defining constraint: the series is two-part.** Historical rows
 * carry close only (IndianAPI has no OHLC source; Bhavcopy fills
 * open/high/low forward-only, because its raw prices can't be mixed with
 * IndianAPI's split-adjusted ones). So this renders *candles where true
 * OHLC exists and a close line where it doesn't*, with the handover
 * labelled.
 *
 * Synthesising candles from close (open = high = low = close) would have
 * been one line of code and would have produced a chart of flat doji
 * bars that look like real market data and are entirely fabricated —
 * the exact thing BUILD_PLAN's "don't fake it" rule forbids, and it
 * would visually corrupt Prompt 4's pattern detection too.
 *
 * lightweight-charts v5 API, verified against the shipped bundle rather
 * than assumed: series are created with `addSeries(CandlestickSeries)`
 * (v4's `addCandlestickSeries()` is gone) and markers are attached with
 * the standalone `createSeriesMarkers`, not a method on the series.
 *
 * On the accessibility rule (docs/DESIGN_SYSTEM.md): every chart needs a
 * text alternative, but a table of 1,200 daily bars is not one — nobody
 * can read it, and it would bloat the DOM for the screen-reader users
 * it's meant to serve. This provides a *summary* instead: period, range
 * high and low, latest close, and how much of the window has true
 * candles. That's the honest reading of WCAG 1.1.1 for a dense series.
 */

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  LineSeries,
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
import { EM_DASH, formatCurrency, formatDate } from "@/lib/format";
import { tokenColor } from "@/lib/theme";
import type { PriceRange, PriceSeries } from "@/lib/types";

type IndicatorVisibility = {
  sma: boolean;
  ema: boolean;
  rsi: boolean;
  macd: boolean;
  bollinger: boolean;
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
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
 * lightweight-charts draws to canvas and takes colours as JavaScript
 * strings, so it cannot consume the CSS custom properties every other
 * component uses. It resolves them at runtime instead of holding copies:
 * the six hardcoded hex values that used to live here were already
 * "keep in sync with tailwind.config.cjs" by comment only, which is the
 * kind of sync that holds right up until it doesn't.
 *
 * `gain-strong`/`loss-strong` are the saturated pair the design system
 * reserves for fills — correct for candle bodies, which are fills.
 */
function chartColors() {
  return {
    background: tokenColor("--color-base"),
    text: tokenColor("--color-text-secondary"),
    grid: tokenColor("--color-elevated"),
    border: tokenColor("--color-border"),
    up: tokenColor("--color-gain-strong"),
    down: tokenColor("--color-loss-strong"),
    closeLine: tokenColor("--color-text-secondary"),
    marker: tokenColor("--color-accent"),
    sma50: tokenColor("--color-series-3"),
    sma200: tokenColor("--color-series-4"),
    ema20: tokenColor("--color-series-1"),
    ema50: tokenColor("--color-series-2"),
    ema200: tokenColor("--color-series-5"),
    bollinger: tokenColor("--color-accent"),
  };
}

function summarise(series: PriceSeries) {
  const withClose = series.prices.filter((p) => p.close !== null);
  if (withClose.length === 0) return null;

  const closes = withClose.map((p) => p.close as number);
  const highs = series.prices.map((p) => p.high ?? p.close).filter((v): v is number => v !== null);
  const lows = series.prices.map((p) => p.low ?? p.close).filter((v): v is number => v !== null);

  return {
    from: withClose[0].date,
    to: withClose[withClose.length - 1].date,
    latestClose: closes[closes.length - 1],
    high: Math.max(...highs),
    low: Math.min(...lows),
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
  const [indicators, setIndicators] = useState<IndicatorVisibility>({
    sma: true,
    ema: false,
    rsi: false,
    macd: false,
    bollinger: false,
  });
  const [syncRange, setSyncRange] = useState<IRange<number> | null>(null);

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

  const handleDownloadCsv = useCallback(() => {
    if (!series || !series.prices.length) return;
    const lines = [
      "Date,Open,High,Low,Close,Volume,SMA_50,SMA_200,EMA_20,EMA_50,EMA_200,RSI_14,MACD",
    ];
    const indMap = new Map(series.indicators.map((ind) => [ind.date, ind]));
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
  }, [series, symbol, range]);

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
      rightPriceScale: { borderColor: COLORS.border },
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
    });
    chartRef.current = chart;

    // Two series, never one: rows without true OHLC are drawn as a line
    // so the difference in what's known is visible rather than hidden.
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

    if (closeOnly.length > 0) {
      const lineSeries = chart.addSeries(LineSeries, {
        color: COLORS.closeLine,
        lineWidth: 2,
        priceLineVisible: false,
        lastValueVisible: candles.length === 0,
      });
      lineSeries.setData(closeOnly);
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

      if (series.corporate_actions.length > 0) {
        createSeriesMarkers(
          candleSeries,
          series.corporate_actions.map((action) => ({
            time: action.action_date as Time,
            position: "belowBar" as const,
            color: COLORS.marker,
            shape: "arrowUp" as const,
            text: action.type,
          })),
        );
      }
    }

    if (indicators.sma && series.indicators.length > 0) {
      const sma50Data = series.indicators
        .filter((d) => d.sma_50 !== null)
        .map((d) => ({ time: d.date as Time, value: d.sma_50 as number }));

      const sma200Data = series.indicators
        .filter((d) => d.sma_200 !== null)
        .map((d) => ({ time: d.date as Time, value: d.sma_200 as number }));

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

    if (indicators.ema && series.indicators.length > 0) {
      const emaConfigs = [
        { field: "ema_20" as const, color: COLORS.ema20, title: "EMA 20" },
        { field: "ema_50" as const, color: COLORS.ema50, title: "EMA 50" },
        { field: "ema_200" as const, color: COLORS.ema200, title: "EMA 200" },
      ];
      for (const cfg of emaConfigs) {
        const data = series.indicators
          .filter((d) => d[cfg.field] !== null)
          .map((d) => ({ time: d.date as Time, value: d[cfg.field] as number }));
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

    if (indicators.bollinger && series.indicators.length > 0) {
      const bData = series.indicators
        .filter((d) => d.bollinger_pct_b !== null)
        .map((d) => ({ time: d.date as Time, value: d.bollinger_pct_b as number }));
      if (bData.length > 0) {
        const bSeries = chart.addSeries(LineSeries, {
          color: COLORS.bollinger,
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
          title: "%B",
          priceScaleId: "bollinger",
        });
        bSeries.setData(bData);
        chart.priceScale("bollinger").applyOptions({
          scaleMargins: { top: 0.8, bottom: 0 },
        });
      }
    }

    chart.timeScale().fitContent();
    chart.timeScale().subscribeVisibleLogicalRangeChange(handleLogicalRangeChange);

    return () => {
      chart.remove();
      chartRef.current = null;
    };
  }, [series, resolved, indicators.sma, indicators.ema, indicators.bollinger, range, handleLogicalRangeChange]);

  return (
    <section className="flex flex-col gap-4 pt-0 min-h-[420px]" aria-labelledby="price-chart-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="price-chart-heading"
          className="font-display text-section-heading text-text-primary"
        >
          Price
        </h2>
        <div role="tablist" aria-label="Chart period" className="flex flex-wrap gap-1">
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
                    ? "bg-elevated text-text-primary font-medium shadow-sm"
                    : "text-text-secondary hover:text-text-primary hover:bg-elevated/50",
                ].join(" ")}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {series === null || series.points === 0 ? (
        <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
          No price history has been ingested for this company yet.
        </p>
      ) : (
        <>
          <div
            role="group"
            aria-label="Price summary for the selected period"
            className="flex flex-wrap items-center gap-x-6 gap-y-2"
          >
            <span className="text-label uppercase text-text-secondary">
              Latest{" "}
              <span className="text-body tabular-nums text-text-primary">
                {formatCurrency(summary?.latestClose ?? null)}
              </span>
            </span>
            <span className="text-label uppercase text-text-secondary">
              Period high{" "}
              <span className="text-body tabular-nums text-text-primary">
                {formatCurrency(summary?.high ?? null)}
              </span>
            </span>
            <span className="text-label uppercase text-text-secondary">
              Period low{" "}
              <span className="text-body tabular-nums text-text-primary">
                {formatCurrency(summary?.low ?? null)}
              </span>
            </span>
            {(range === "max" || range === "5y") && (series.history_start_date || summary?.from) ? (
              <span className="text-label text-text-secondary border-l border-border pl-4">
                Since inception:{" "}
                <span className="text-text-primary font-medium">
                  {formatDate(series.history_start_date ?? summary?.from)}
                </span>
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {series.indicators.length > 0 ? (
              <div
                role="group"
                aria-label="Technical indicator toggles"
                className="flex flex-wrap gap-2"
              >
                {(
                  [
                    { key: "sma", label: "SMA 50/200" },
                    { key: "ema", label: "EMA 20/50/200" },
                    { key: "bollinger", label: "%B" },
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
                        "rounded border px-3 py-1 text-label transition-colors press-scale",
                        active
                          ? "border-accent bg-accent/10 text-accent font-medium"
                          : "border-border text-text-secondary hover:text-text-primary hover:bg-elevated/50",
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
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-2.5 py-1 text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors press-scale"
                title={`Download ${range.toUpperCase()} OHLCV & Technicals (.csv)`}
              >
                <span>📥</span> CSV ({range.toUpperCase()})
              </button>
              <a
                href={`/api/backend/companies/${encodeURIComponent(symbol)}/prices/export?range=max`}
                download
                className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-2.5 py-1 text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors press-scale"
                title="Download Full 10-Year Historical Daily OHLCV (.csv)"
              >
                <span>📊</span> 10Y History (.csv)
              </a>
            </div>
          </div>

          <div className="relative">
            <div
              ref={containerRef}
              className="h-96 w-full"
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

          <VolumeChart
            prices={series.prices}
            onLogicalRangeChange={handleLogicalRangeChange}
            logicalRange={syncRange}
          />

          {indicators.rsi ? (
            <RSIChart
              indicators={series.indicators}
              onLogicalRangeChange={handleLogicalRangeChange}
              logicalRange={syncRange}
            />
          ) : null}

          {indicators.macd ? (
            <MACDChart
              indicators={series.indicators}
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
            <p className="text-body text-text-secondary">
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
