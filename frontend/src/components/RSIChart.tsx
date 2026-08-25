"use client";

import { useEffect, useRef } from "react";
import {
  ColorType,
  CrosshairMode,
  LineSeries,
  createChart,
  type IChartApi,
  type IRange,
  type Time,
} from "lightweight-charts";

import { useTheme } from "@/components/ThemeProvider";
import { tokenColor } from "@/lib/theme";
import type { IndicatorPoint } from "@/lib/types";

function rsiColors() {
  return {
    background: tokenColor("--color-base"),
    text: tokenColor("--color-text-secondary"),
    grid: tokenColor("--color-elevated"),
    border: tokenColor("--color-border"),
    rsiLine: tokenColor("--color-series-2"),
    bandLine: tokenColor("--color-border"),
  };
}

export function RSIChart({
  indicators,
  onLogicalRangeChange,
  logicalRange,
}: {
  indicators: IndicatorPoint[];
  onLogicalRangeChange?: (range: IRange<number> | null) => void;
  logicalRange?: IRange<number> | null;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const { resolved } = useTheme();

  const data = indicators
    .filter((d) => d.rsi_14 !== null)
    .map((d) => ({ time: d.date as Time, value: d.rsi_14 as number }));

  useEffect(() => {
    const container = containerRef.current;
    if (!container || data.length === 0) return;

    const COLORS = rsiColors();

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
        scaleMargins: { top: 0.05, bottom: 0.05 },
      },
      timeScale: { borderColor: COLORS.border, timeVisible: false, visible: false },
      crosshair: { mode: CrosshairMode.Normal },
      autoSize: true,
      height: 150,
    });
    chartRef.current = chart;

    const rsiSeries = chart.addSeries(LineSeries, {
      color: COLORS.rsiLine,
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: true,
      autoscaleInfoProvider: () => ({
        priceRange: { minValue: 0, maxValue: 100 },
      }),
    });
    rsiSeries.setData(data);

    rsiSeries.createPriceLine({
      price: 70,
      color: COLORS.bandLine,
      lineWidth: 1,
      lineStyle: 2,
      axisLabelVisible: true,
      title: "",
    });

    rsiSeries.createPriceLine({
      price: 30,
      color: COLORS.bandLine,
      lineWidth: 1,
      lineStyle: 2,
      axisLabelVisible: true,
      title: "",
    });

    chart.timeScale().fitContent();

    if (onLogicalRangeChange) {
      chart.timeScale().subscribeVisibleLogicalRangeChange(onLogicalRangeChange);
    }

    return () => {
      chart.remove();
      chartRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onLogicalRangeChange/logicalRange intentionally excluded (see below); `indicators` (not `data.length`) is the real trigger, same reasoning as VolumeChart.tsx: a symbol/range change often keeps the same point count, so length alone left this chart showing the previous stock's stale RSI series.
  }, [indicators, resolved]);

  useEffect(() => {
    if (chartRef.current && logicalRange) {
      chartRef.current.timeScale().setVisibleLogicalRange(logicalRange);
    }
  }, [logicalRange]);

  if (data.length === 0) return null;

  return (
    <div className="flex flex-col">
      <span className="text-label uppercase text-text-secondary">RSI (14)</span>
      <div
        ref={containerRef}
        className="w-full"
        style={{ height: 150 }}
        aria-hidden="true"
        data-testid="rsi-chart-canvas"
      />
    </div>
  );
}
