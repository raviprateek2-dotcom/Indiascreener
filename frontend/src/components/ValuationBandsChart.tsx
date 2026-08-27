"use client";

import React, { useMemo, useState } from "react";
import type { ValuationBandsResponse } from "@/lib/types";

interface ValuationBandsChartProps {
  data: ValuationBandsResponse;
}

export function ValuationBandsChart({ data }: ValuationBandsChartProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [activeRange, setActiveRange] = useState<"1y" | "3y" | "5y" | "max">("1y");
  const { series: rawSeries, median_pe, stdev_pe, current_pe } = data;

  const series = useMemo(() => {
    if (!rawSeries || rawSeries.length === 0) return [];
    if (activeRange === "max") return rawSeries;

    const daysMap = { "1y": 252, "3y": 756, "5y": 1260 };
    const maxDays = daysMap[activeRange] || 252;
    return rawSeries.slice(-maxDays);
  }, [rawSeries, activeRange]);

  const chartData = useMemo(() => {
    if (!series || series.length === 0) return null;

    let minY = Infinity;
    let maxY = -Infinity;

    series.forEach((pt) => {
      const vals = [pt.close, pt.pe_median_line, pt.pe_plus_2sd, pt.pe_minus_2sd];
      vals.forEach((v) => {
        if (v < minY) minY = v;
        if (v > maxY) maxY = v;
      });
    });

    const padding = (maxY - minY) * 0.08;
    const yMin = Math.max(0, minY - padding);
    const yMax = maxY + padding;

    const width = 760;
    const height = 300;
    const padLeft = 50;
    const padRight = 20;
    const padTop = 20;
    const padBottom = 30;

    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const getX = (idx: number) => padLeft + (idx / Math.max(1, series.length - 1)) * plotW;
    const getY = (val: number) => padTop + plotH - ((val - yMin) / Math.max(1, yMax - yMin)) * plotH;

    const makeLine = (key: keyof typeof series[0]) =>
      series.map((pt, i) => `${i === 0 ? "M" : "L"} ${getX(i).toFixed(1)} ${getY(pt[key] as number).toFixed(1)}`).join(" ");

    const upperPoints = series.map((pt, i) => `${getX(i).toFixed(1)},${getY(pt.pe_plus_2sd).toFixed(1)}`);
    const lowerPoints = series.map((pt, i) => `${getX(i).toFixed(1)},${getY(pt.pe_minus_2sd).toFixed(1)}`).reverse();
    const bandPath = `M ${upperPoints.join(" L ")} L ${lowerPoints.join(" L ")} Z`;

    return {
      width,
      height,
      yMin,
      yMax,
      getX,
      getY,
      pathClose: makeLine("close"),
      pathMedian: makeLine("pe_median_line"),
      pathPlus1: makeLine("pe_plus_1sd"),
      pathPlus2: makeLine("pe_plus_2sd"),
      pathMinus1: makeLine("pe_minus_1sd"),
      pathMinus2: makeLine("pe_minus_2sd"),
      bandPath,
    };
  }, [series]);

  if (!chartData || !series || series.length === 0) {
    return null;
  }

  const activePoint = hoverIndex !== null ? series[hoverIndex] : series[series.length - 1];

  return (
    <div
      className="rounded-2xl border border-border bg-surface p-5 sm:p-6 flex flex-col gap-4 shadow-sm"
      data-testid="valuation-bands-chart"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-accent" />
            <h3 className="font-display text-base font-bold text-text-primary">
              Historical Valuation Bands (±2σ Corridors)
            </h3>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            Price trajectory overlaid on trailing Median P/E ({median_pe}x) and standard deviation valuation channels
          </p>
        </div>

        {/* Controls: Range + Key Ratios */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 bg-surface-muted/30 p-1 rounded-lg border border-border">
            {(["1y", "3y", "5y", "max"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setActiveRange(r)}
                className={`rounded px-2.5 py-0.5 text-xs font-semibold uppercase transition-all ${
                  activeRange === r
                    ? "bg-elevated text-accent font-bold shadow-sm"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                {r.toUpperCase()}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-text-secondary">Current P/E: <strong className="text-text-primary font-mono">{current_pe}x</strong></span>
            <span className="text-text-secondary">Median P/E: <strong className="text-text-primary font-mono">{median_pe}x</strong></span>
            <span className="text-text-secondary">σ: <strong className="text-text-primary font-mono">{stdev_pe}x</strong></span>
          </div>
        </div>
      </div>

      {activePoint && (
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 p-2.5 rounded-lg bg-base border border-border text-xs">
          <span>Date: <strong className="font-mono">{activePoint.date}</strong></span>
          <span>Close: <strong className="font-mono text-accent">₹{activePoint.close.toFixed(2)}</strong></span>
          <span>Median Band: <strong className="font-mono text-text-primary">₹{activePoint.pe_median_line.toFixed(2)}</strong></span>
          <span>+2σ (Overvalued): <strong className="font-mono text-loss">₹{activePoint.pe_plus_2sd.toFixed(2)}</strong></span>
          <span>-2σ (Undervalued): <strong className="font-mono text-gain">₹{activePoint.pe_minus_2sd.toFixed(2)}</strong></span>
        </div>
      )}

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${chartData.width} ${chartData.height}`}
          className="w-full h-auto min-w-[500px] block"
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const normX = (mouseX / rect.width) * chartData.width;
            const frac = Math.max(0, Math.min(1, (normX - 50) / (chartData.width - 70)));
            const idx = Math.round(frac * (series.length - 1));
            setHoverIndex(idx);
          }}
          onMouseLeave={() => setHoverIndex(null)}
        >
          <path d={chartData.bandPath} fill="rgb(var(--color-accent) / 0.08)" />

          <path d={chartData.pathPlus2} fill="none" stroke="rgb(var(--color-loss) / 0.4)" strokeWidth="1" strokeDasharray="3 3" />
          <path d={chartData.pathPlus1} fill="none" stroke="rgb(var(--color-loss) / 0.25)" strokeWidth="1" strokeDasharray="2 2" />

          <path d={chartData.pathMedian} fill="none" stroke="rgb(var(--color-accent-muted))" strokeOpacity="0.8" strokeWidth="1.5" />

          <path d={chartData.pathMinus1} fill="none" stroke="rgb(var(--color-gain) / 0.25)" strokeWidth="1" strokeDasharray="2 2" />
          <path d={chartData.pathMinus2} fill="none" stroke="rgb(var(--color-gain) / 0.4)" strokeWidth="1" strokeDasharray="3 3" />

          <path d={chartData.pathClose} fill="none" stroke="rgb(var(--color-accent))" strokeWidth="2.2" />

          {hoverIndex !== null && (
            <line
              x1={chartData.getX(hoverIndex)}
              y1={20}
              x2={chartData.getX(hoverIndex)}
              y2={270}
              stroke="rgb(var(--color-border))"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
          )}
        </svg>
      </div>

      <div className="flex justify-center gap-4 sm:gap-6 text-xs text-text-secondary flex-wrap border-t border-border/50 pt-2">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-accent" /> Close Price
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-accent-muted" /> Median PE Multiple
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-loss" /> +2σ Overvalued Channel
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-gain" /> -2σ Undervalued Channel
        </span>
      </div>
    </div>
  );
}
