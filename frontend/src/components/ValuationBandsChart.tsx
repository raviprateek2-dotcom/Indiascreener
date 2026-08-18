"use client";

import React, { useMemo, useState } from "react";
import type { ValuationBandsResponse } from "@/lib/types";

interface ValuationBandsChartProps {
  data: ValuationBandsResponse;
}

export function ValuationBandsChart({ data }: ValuationBandsChartProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const { series, median_pe, stdev_pe, current_pe } = data;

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
      style={{
        borderRadius: "var(--radius-lg, 12px)",
        border: "1px solid rgb(var(--color-border))",
        background: "rgb(var(--color-surface))",
        padding: "1.25rem",
        display: "flex",
        flexDirection: "column",
        gap: "1rem",
      }}
      data-testid="valuation-bands-chart"
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
        <div>
          <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "rgb(var(--color-text-primary))" }}>
            Historical Valuation Bands (+/- 2σ Corridors)
          </h3>
          <p style={{ margin: "0.2rem 0 0", fontSize: "0.78rem", color: "rgb(var(--color-text-secondary))" }}>
            Price overlaid on trailing 1-Year Median P/E ({median_pe}x) and standard deviation channels
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", fontSize: "0.8rem" }}>
          <span style={{ color: "rgb(var(--color-text-secondary))" }}>Current P/E: <strong style={{ color: "rgb(var(--color-text-primary))" }}>{current_pe}x</strong></span>
          <span style={{ color: "rgb(var(--color-text-secondary))" }}>Median P/E: <strong style={{ color: "rgb(var(--color-text-primary))" }}>{median_pe}x</strong></span>
          <span style={{ color: "rgb(var(--color-text-secondary))" }}>σ: <strong style={{ color: "rgb(var(--color-text-primary))" }}>{stdev_pe}x</strong></span>
        </div>
      </div>

      {activePoint && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "1rem",
            padding: "0.5rem 0.75rem",
            borderRadius: "6px",
            background: "rgb(var(--color-base))",
            border: "1px solid rgb(var(--color-border))",
            fontSize: "0.75rem",
          }}
        >
          <span>Date: <strong>{activePoint.date}</strong></span>
          <span>Close Price: <strong style={{ color: "rgb(var(--color-accent))" }}>₹{activePoint.close.toFixed(2)}</strong></span>
          <span>Median Band: <strong>₹{activePoint.pe_median_line.toFixed(2)}</strong></span>
          <span>+2σ Upper: <strong style={{ color: "rgb(var(--color-loss))" }}>₹{activePoint.pe_plus_2sd.toFixed(2)}</strong></span>
          <span>-2σ Lower: <strong style={{ color: "rgb(var(--color-gain))" }}>₹{activePoint.pe_minus_2sd.toFixed(2)}</strong></span>
        </div>
      )}

      <div style={{ width: "100%", overflowX: "auto" }}>
        <svg
          viewBox={`0 0 ${chartData.width} ${chartData.height}`}
          style={{ width: "100%", height: "auto", minWidth: "500px", display: "block" }}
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

      <div style={{ display: "flex", justifyContent: "center", gap: "1.25rem", fontSize: "0.72rem", color: "rgb(var(--color-text-secondary))", flexWrap: "wrap" }}>
        <span style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
          <span style={{ width: "12px", height: "2px", background: "rgb(var(--color-accent))" }} /> Close Price
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
          <span style={{ width: "12px", height: "2px", background: "rgb(var(--color-accent-muted))" }} /> Median PE Multiple
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
          <span style={{ width: "12px", height: "2px", background: "rgb(var(--color-loss))" }} /> +2σ Overvalued Channel
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
          <span style={{ width: "12px", height: "2px", background: "rgb(var(--color-gain))" }} /> -2σ Undervalued Channel
        </span>
      </div>
    </div>
  );
}
