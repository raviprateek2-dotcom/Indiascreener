"use client";

import { useEffect, useRef } from "react";
import {
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  createChart,
  type IChartApi,
  type IRange,
  type Time,
} from "lightweight-charts";

import { useTheme } from "@/components/ThemeProvider";
import { tokenColor } from "@/lib/theme";
import type { IndicatorPoint } from "@/lib/types";

function macdColors() {
  return {
    background: tokenColor("--color-base"),
    text: tokenColor("--color-text-secondary"),
    grid: tokenColor("--color-elevated"),
    border: tokenColor("--color-border"),
    macdLine: tokenColor("--color-series-3"),
    signalLine: tokenColor("--color-series-1"),
    histogramUp: tokenColor("--color-gain-strong"),
    histogramDown: tokenColor("--color-loss-strong"),
  };
}

export function MACDChart({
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

  const hasData = indicators.some((d) => d.macd !== null);

  const macdData = indicators
    .filter((d) => d.macd !== null)
    .map((d) => ({ time: d.date as Time, value: d.macd as number }));

  const signalData = indicators
    .filter((d) => d.macd_signal !== null)
    .map((d) => ({ time: d.date as Time, value: d.macd_signal as number }));

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !hasData) return;

    const COLORS = macdColors();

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
      height: 150,
    });
    chartRef.current = chart;

    const histogramData = indicators
      .filter((d) => d.macd !== null && d.macd_signal !== null)
      .map((d) => {
        const value = (d.macd as number) - (d.macd_signal as number);
        return {
          time: d.date as Time,
          value,
          color: value >= 0 ? COLORS.histogramUp : COLORS.histogramDown,
        };
      });

    if (histogramData.length > 0) {
      const histSeries = chart.addSeries(HistogramSeries, {
        priceLineVisible: false,
        lastValueVisible: false,
      });
      histSeries.setData(histogramData);
    }

    if (macdData.length > 0) {
      const macdSeries = chart.addSeries(LineSeries, {
        color: COLORS.macdLine,
        lineWidth: 2,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      macdSeries.setData(macdData);
    }

    if (signalData.length > 0) {
      const signalSeries = chart.addSeries(LineSeries, {
        color: COLORS.signalLine,
        lineWidth: 1,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      signalSeries.setData(signalData);
    }

    chart.timeScale().fitContent();

    if (onLogicalRangeChange) {
      chart.timeScale().subscribeVisibleLogicalRangeChange(onLogicalRangeChange);
    }

    return () => {
      chart.remove();
      chartRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onLogicalRangeChange/logicalRange intentionally excluded (see below); `indicators` (not `hasData`) is the real trigger, same reasoning as VolumeChart.tsx/RSIChart.tsx.
  }, [hasData, resolved, indicators]);

  useEffect(() => {
    if (chartRef.current && logicalRange) {
      chartRef.current.timeScale().setVisibleLogicalRange(logicalRange);
    }
  }, [logicalRange]);

  if (!hasData) return null;

  return (
    <div className="flex flex-col">
      <span className="text-label uppercase text-text-secondary">MACD</span>
      <div
        ref={containerRef}
        className="w-full"
        style={{ height: 150 }}
        aria-hidden="true"
        data-testid="macd-chart-canvas"
      />
    </div>
  );
}
