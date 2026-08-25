"use client";

import { useEffect, useRef } from "react";
import {
  ColorType,
  CrosshairMode,
  HistogramSeries,
  createChart,
  type IChartApi,
  type IRange,
  type Time,
} from "lightweight-charts";

import { useTheme } from "@/components/ThemeProvider";
import { tokenColor } from "@/lib/theme";
import type { PricePoint } from "@/lib/types";

function volumeColors() {
  return {
    background: tokenColor("--color-base"),
    text: tokenColor("--color-text-secondary"),
    grid: tokenColor("--color-elevated"),
    border: tokenColor("--color-border"),
    up: tokenColor("--color-gain-strong"),
    down: tokenColor("--color-loss-strong"),
    neutral: tokenColor("--color-text-secondary"),
  };
}

export function VolumeChart({
  prices,
  onLogicalRangeChange,
  logicalRange,
}: {
  prices: PricePoint[];
  onLogicalRangeChange?: (range: IRange<number> | null) => void;
  logicalRange?: IRange<number> | null;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const { resolved } = useTheme();

  const data = prices.filter((p) => p.volume !== null && p.close !== null);
  const hasData = data.length > 0;

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !hasData) return;

    const COLORS = volumeColors();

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
      timeScale: { borderColor: COLORS.border, timeVisible: false, visible: false },
      crosshair: { mode: CrosshairMode.Normal },
      autoSize: true,
      height: 100,
    });
    chartRef.current = chart;

    const volumeData = data.map((p, i) => {
      const prevClose = i > 0 ? data[i - 1].close : null;
      const curClose = p.close as number;
      const color =
        prevClose === null
          ? COLORS.neutral
          : curClose >= prevClose
            ? COLORS.up
            : COLORS.down;
      return {
        time: p.date as Time,
        value: p.volume as number,
        color,
      };
    });

    const volSeries = chart.addSeries(HistogramSeries, {
      priceLineVisible: false,
      lastValueVisible: false,
      priceFormat: { type: "volume" as const },
    });
    volSeries.setData(volumeData);

    chart.timeScale().fitContent();

    if (onLogicalRangeChange) {
      chart.timeScale().subscribeVisibleLogicalRangeChange(onLogicalRangeChange);
    }

    return () => {
      chart.remove();
      chartRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onLogicalRangeChange/logicalRange intentionally excluded (see below); `prices` (not `hasData`) is the real trigger: `series.prices` is a stable reference from the parent's fetch resource, so this only recreates when the data actually changed, not on every re-render, and it makes the chart actually rebuild when it should (a stale-data bug when only `hasData`/length were used: switching symbol or date range often kept the same length/presence, so the effect never re-ran and old bars stayed on screen under a new x-axis).
  }, [hasData, resolved, prices]);

  useEffect(() => {
    if (chartRef.current && logicalRange) {
      chartRef.current.timeScale().setVisibleLogicalRange(logicalRange);
    }
  }, [logicalRange]);

  if (!hasData) return null;

  return (
    <div className="flex flex-col">
      <span className="text-label uppercase text-text-secondary">Volume</span>
      <div
        ref={containerRef}
        className="w-full"
        style={{ height: 100 }}
        aria-hidden="true"
        data-testid="volume-chart-canvas"
      />
    </div>
  );
}
