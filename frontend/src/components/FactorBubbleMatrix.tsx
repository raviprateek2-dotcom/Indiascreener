"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatCurrency, formatIndianCurrencyScaled, formatRatio } from "@/lib/format";
import { createStockSlug } from "@/lib/slugify";

export interface BubblePoint {
  symbol: string;
  name: string;
  pe: number | null;
  roce: number | null;
  marketCap: number | null;
  price: number | null;
  debtToEquity: number | null;
  sector?: string;
}

interface FactorBubbleMatrixProps {
  data: BubblePoint[];
}

export function FactorBubbleMatrix({ data }: FactorBubbleMatrixProps) {
  const [xAxisMetric, setXAxisMetric] = useState<"pe" | "debtToEquity">("pe");
  const [yAxisMetric, setYAxisMetric] = useState<"roce" | "roe">("roce");
  const [hoveredPoint, setHoveredPoint] = useState<BubblePoint | null>(null);

  // Filter valid points with numbers
  const validPoints = useMemo(() => {
    return data.filter((p) => {
      const xVal = xAxisMetric === "pe" ? p.pe : p.debtToEquity;
      const yVal = p.roce;
      return (
        xVal !== null &&
        yVal !== null &&
        !isNaN(xVal) &&
        !isNaN(yVal) &&
        xVal >= 0 &&
        xVal <= 100 &&
        yVal >= -20 &&
        yVal <= 80
      );
    });
  }, [data, xAxisMetric]);

  // Compute SVG Canvas Dimensions
  const svgWidth = 800;
  const svgHeight = 450;
  const padding = { top: 40, right: 40, bottom: 50, left: 60 };

  const plotWidth = svgWidth - padding.left - padding.right;
  const plotHeight = svgHeight - padding.top - padding.bottom;

  // X & Y domain
  const xMax = xAxisMetric === "pe" ? 60 : 3.0;
  const xMin = 0;
  const yMin = 0;
  const yMax = 50;

  const getX = (val: number) => {
    const clamped = Math.min(xMax, Math.max(xMin, val));
    return padding.left + ((clamped - xMin) / (xMax - xMin)) * plotWidth;
  };

  const getY = (val: number) => {
    const clamped = Math.min(yMax, Math.max(yMin, val));
    return padding.top + plotHeight - ((clamped - yMin) / (yMax - yMin)) * plotHeight;
  };

  const getRadius = (marketCap: number | null) => {
    if (!marketCap || isNaN(marketCap)) return 6;
    // Map market cap (1k Cr to 20 Lakh Cr) to radius (5px to 22px)
    const logCap = Math.log10(Math.max(1000, marketCap));
    return Math.min(22, Math.max(6, (logCap - 3) * 4 + 6));
  };

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-sm">
      {/* Controls & Metric Selectors */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/40 pb-3">
        <div className="flex items-center gap-2">
          <span className="font-display text-base font-semibold text-text-primary">
            🎯 2D Factor Bubble Matrix Visualizer
          </span>
          <span className="rounded bg-accent/10 px-2 py-0.5 text-xs text-accent font-mono">
            {validPoints.length} plotted
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-text-secondary">X-Axis:</span>
            <select
              value={xAxisMetric}
              onChange={(e) => setXAxisMetric(e.target.value as "pe" | "debtToEquity")}
              className="rounded border border-border bg-surface px-2 py-1 text-text-primary focus:border-accent focus:outline-none"
            >
              <option value="pe">P/E Ratio (0–60x)</option>
              <option value="debtToEquity">Debt to Equity (0–3.0x)</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-text-secondary">Y-Axis:</span>
            <select
              value={yAxisMetric}
              onChange={(e) => setYAxisMetric(e.target.value as "roce" | "roe")}
              className="rounded border border-border bg-surface px-2 py-1 text-text-primary focus:border-accent focus:outline-none"
            >
              <option value="roce">ROCE % (0–50%)</option>
              <option value="roe">ROE % (0–50%)</option>
            </select>
          </div>
        </div>
      </div>

      {/* SVG Scatter Plot */}
      <div className="relative w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full min-w-[600px] h-auto select-none"
        >
          {/* Background Quadrants */}
          {/* Optimal Value Compounder Quadrant (Top Left: Low X, High Y) */}
          <rect
            x={padding.left}
            y={padding.top}
            width={plotWidth * 0.45}
            height={plotHeight * 0.6}
            fill="currentColor"
            className="text-gain/5"
          />
          <text
            x={padding.left + 15}
            y={padding.top + 25}
            className="fill-gain font-mono text-[11px] font-bold"
          >
            ★ BEST VALUE & HIGH ROCE QUADRANT
          </text>

          {/* Grid lines */}
          {[0, 10, 20, 30, 40, 50].map((y) => {
            const yPos = getY(y);
            return (
              <g key={`grid-y-${y}`}>
                <line
                  x1={padding.left}
                  y1={yPos}
                  x2={padding.left + plotWidth}
                  y2={yPos}
                  stroke="currentColor"
                  strokeDasharray="4 4"
                  className="stroke-border/40"
                />
                <text
                  x={padding.left - 10}
                  y={yPos + 4}
                  textAnchor="end"
                  className="fill-text-secondary font-mono text-[10px]"
                >
                  {y}%
                </text>
              </g>
            );
          })}

          {/* X Grid lines */}
          {(xAxisMetric === "pe" ? [0, 15, 30, 45, 60] : [0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0]).map(
            (x) => {
              const xPos = getX(x);
              return (
                <g key={`grid-x-${x}`}>
                  <line
                    x1={xPos}
                    y1={padding.top}
                    x2={xPos}
                    y2={padding.top + plotHeight}
                    stroke="currentColor"
                    strokeDasharray="4 4"
                    className="stroke-border/40"
                  />
                  <text
                    x={xPos}
                    y={padding.top + plotHeight + 20}
                    textAnchor="middle"
                    className="fill-text-secondary font-mono text-[10px]"
                  >
                    {x}
                    {xAxisMetric === "pe" ? "x" : ""}
                  </text>
                </g>
              );
            },
          )}

          {/* Axes Lines */}
          <line
            x1={padding.left}
            y1={padding.top + plotHeight}
            x2={padding.left + plotWidth}
            y2={padding.top + plotHeight}
            stroke="currentColor"
            strokeWidth="1.5"
            className="stroke-border"
          />
          <line
            x1={padding.left}
            y1={padding.top}
            x2={padding.left}
            y2={padding.top + plotHeight}
            stroke="currentColor"
            strokeWidth="1.5"
            className="stroke-border"
          />

          {/* Axis Labels */}
          <text
            x={padding.left + plotWidth / 2}
            y={svgHeight - 10}
            textAnchor="middle"
            className="fill-text-primary font-bold text-xs"
          >
            {xAxisMetric === "pe" ? "Valuation Multiple (P/E Ratio)" : "Debt to Equity Ratio (D/E)"} →
          </text>
          <text
            x={15}
            y={padding.top + plotHeight / 2}
            textAnchor="middle"
            transform={`rotate(-90 15 ${padding.top + plotHeight / 2})`}
            className="fill-text-primary font-bold text-xs"
          >
            Return on Capital ({yAxisMetric.toUpperCase()} %) →
          </text>

          {/* Render Bubble Points */}
          {validPoints.map((point) => {
            const xVal = xAxisMetric === "pe" ? (point.pe ?? 0) : (point.debtToEquity ?? 0);
            const yVal = point.roce ?? 0;
            const cx = getX(xVal);
            const cy = getY(yVal);
            const r = getRadius(point.marketCap);
            const isHovered = hoveredPoint?.symbol === point.symbol;

            const isHighQuality = (point.roce ?? 0) >= 20 && (point.pe ?? 50) <= 30;

            return (
              <g
                key={point.symbol}
                className="cursor-pointer transition-transform"
                onMouseEnter={() => setHoveredPoint(point)}
                onMouseLeave={() => setHoveredPoint(null)}
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={isHovered ? r + 3 : r}
                  fill={isHighQuality ? "rgb(var(--color-gain))" : "rgb(var(--color-accent))"}
                  fillOpacity={isHovered ? 0.9 : 0.65}
                  stroke="currentColor"
                  strokeWidth={isHovered ? 2.5 : 1}
                  className="transition-all text-surface"
                />
                {/* Ticker label for larger bubbles */}
                {r >= 9 && (
                  <text
                    x={cx}
                    y={cy + 3.5}
                    textAnchor="middle"
                    className="fill-white font-mono text-[9px] font-bold pointer-events-none drop-shadow"
                  >
                    {point.symbol}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {/* Hover Tooltip Card */}
        {hoveredPoint && (
          <div className="absolute top-4 right-4 z-20 rounded-xl border border-border bg-surface p-4 shadow-xl flex flex-col gap-2 w-64 animate-fade-in">
            <div className="flex items-center justify-between border-b border-border/40 pb-2">
              <span className="font-mono text-sm font-bold text-text-primary">
                {hoveredPoint.symbol}
              </span>
              {hoveredPoint.price && (
                <span className="font-mono text-xs font-semibold text-text-primary">
                  {formatCurrency(hoveredPoint.price)}
                </span>
              )}
            </div>
            <div className="text-caption text-text-secondary line-clamp-1">{hoveredPoint.name}</div>
            <div className="grid grid-cols-2 gap-2 text-xs pt-1">
              <div className="flex flex-col">
                <span className="text-text-secondary">P/E:</span>
                <span className="font-mono font-bold text-text-primary">
                  {hoveredPoint.pe ? `${formatRatio(hoveredPoint.pe, 1)}x` : "—"}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-text-secondary">ROCE:</span>
                <span className="font-mono font-bold text-gain">
                  {hoveredPoint.roce ? `${formatRatio(hoveredPoint.roce, 1)}%` : "—"}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-text-secondary">Market Cap:</span>
                <span className="font-mono text-text-primary">
                  {hoveredPoint.marketCap
                    ? formatIndianCurrencyScaled(hoveredPoint.marketCap)
                    : "—"}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-text-secondary">D/E:</span>
                <span className="font-mono text-text-primary">
                  {typeof hoveredPoint.debtToEquity === "number"
                    ? formatRatio(hoveredPoint.debtToEquity, 2)
                    : "—"}
                </span>
              </div>
            </div>
            <Link
              href={`/stocks/${createStockSlug(hoveredPoint.symbol, hoveredPoint.name)}`}
              className="mt-2 text-center rounded bg-accent/10 py-1 text-xs font-semibold text-accent hover:bg-accent/20 transition-colors"
            >
              Open Stock Dossier →
            </Link>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between text-xs text-text-secondary pt-2 border-t border-border/40">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-gain inline-block"></span>
            <span>High ROCE (&ge;20%) & Reasonable P/E (&le;30x)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-accent inline-block"></span>
            <span>Other Universe Matches</span>
          </div>
        </div>
        <span>Bubble size = Market Capitalization (₹ Cr)</span>
      </div>
    </div>
  );
}
