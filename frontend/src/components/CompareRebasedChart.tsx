"use client";

import React, { useMemo, useState } from "react";
import type { RebasedCompareResponse } from "@/lib/types";

interface CompareRebasedChartProps {
  data: RebasedCompareResponse;
  onRangeChange?: (range: string) => void;
  activeRange?: string;
}

const PALETTE = [
  "rgb(var(--color-accent))",
  "rgb(var(--color-gain))",
  "rgb(var(--color-accent-muted))",
  "rgb(var(--color-loss))",
  "rgb(var(--color-info))",
  "rgb(var(--color-text-primary))",
];

export function CompareRebasedChart({ data, onRangeChange, activeRange = "1y" }: CompareRebasedChartProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const { timeline, symbols, returns } = data;

  const ranges = [
    { key: "1m", label: "1M" },
    { key: "3m", label: "3M" },
    { key: "6m", label: "6M" },
    { key: "1y", label: "1Y" },
    { key: "3y", label: "3Y" },
    { key: "5y", label: "5Y" },
  ];

  const allSymbols = useMemo(() => {
    const list = [...symbols];
    if (timeline.length > 0 && "NIFTY500" in timeline[0] && !list.includes("NIFTY500")) {
      list.push("NIFTY500");
    }
    return list;
  }, [symbols, timeline]);

  const chartData = useMemo(() => {
    if (!timeline || timeline.length === 0) return null;

    let minY = Infinity;
    let maxY = -Infinity;

    timeline.forEach((pt) => {
      allSymbols.forEach((sym) => {
        const val = pt[sym];
        if (typeof val === "number") {
          if (val < minY) minY = val;
          if (val > maxY) maxY = val;
        }
      });
    });

    const padding = Math.max(5, (maxY - minY) * 0.08);
    const yMin = Math.max(0, minY - padding);
    const yMax = maxY + padding;

    const width = 760;
    const height = 300;
    const padLeft = 45;
    const padRight = 20;
    const padTop = 20;
    const padBottom = 30;

    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const getX = (idx: number) => padLeft + (idx / Math.max(1, timeline.length - 1)) * plotW;
    const getY = (val: number) => padTop + plotH - ((val - yMin) / Math.max(1, yMax - yMin)) * plotH;
    const y100 = getY(100.0);

    const paths: Record<string, string> = {};
    allSymbols.forEach((sym) => {
      paths[sym] = timeline
        .filter((pt) => typeof pt[sym] === "number")
        .map((pt, i) => `${i === 0 ? "M" : "L"} ${getX(i).toFixed(1)} ${getY(pt[sym] as number).toFixed(1)}`)
        .join(" ");
    });

    return {
      width,
      height,
      yMin,
      yMax,
      y100,
      getX,
      getY,
      paths,
    };
  }, [timeline, allSymbols]);

  if (!chartData || !timeline || timeline.length === 0) {
    return null;
  }

  const activePoint = hoverIndex !== null ? timeline[hoverIndex] : timeline[timeline.length - 1];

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
      data-testid="compare-rebased-chart"
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
        <div>
          <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "rgb(var(--color-text-primary))" }}>
            Normalized Relative Performance (Base = 100)
          </h3>
          <p style={{ margin: "0.2rem 0 0", fontSize: "0.78rem", color: "rgb(var(--color-text-secondary))" }}>
            Rebased multi-asset price trajectory vs Nifty 500 benchmark
          </p>
        </div>

        {onRangeChange && (
          <div
            style={{
              display: "inline-flex",
              padding: "0.2rem",
              borderRadius: "8px",
              background: "rgb(var(--color-base))",
              border: "1px solid rgb(var(--color-border))",
              gap: "0.2rem",
            }}
          >
            {ranges.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => onRangeChange(r.key)}
                style={{
                  padding: "0.25rem 0.55rem",
                  borderRadius: "5px",
                  border: "none",
                  fontSize: "0.72rem",
                  fontWeight: activeRange === r.key ? 700 : 500,
                  background: activeRange === r.key ? "rgb(var(--color-accent))" : "transparent",
                  color: activeRange === r.key ? "rgb(var(--color-base))" : "rgb(var(--color-text-secondary))",
                  cursor: "pointer",
                }}
              >
                {r.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", alignItems: "center" }}>
        {allSymbols.map((sym, idx) => {
          const color = PALETTE[idx % PALETTE.length];
          const ret = returns[sym] ?? 0;
          return (
            <div
              key={sym}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.4rem",
                padding: "0.25rem 0.5rem",
                borderRadius: "6px",
                background: "rgb(var(--color-base))",
                border: "1px solid rgb(var(--color-border))",
                fontSize: "0.75rem",
                fontWeight: 600,
              }}
            >
              <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: color }} />
              <span style={{ color: "rgb(var(--color-text-primary))" }}>{sym}</span>
              <span style={{ color: ret >= 0 ? "rgb(var(--color-gain))" : "rgb(var(--color-loss))", fontWeight: 700 }}>
                {ret >= 0 ? `+${ret.toFixed(1)}%` : `${ret.toFixed(1)}%`}
              </span>
            </div>
          );
        })}
      </div>

      <div style={{ width: "100%", overflowX: "auto" }}>
        <svg
          viewBox={`0 0 ${chartData.width} ${chartData.height}`}
          style={{ width: "100%", height: "auto", minWidth: "500px", display: "block" }}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const normX = (mouseX / rect.width) * chartData.width;
            const frac = Math.max(0, Math.min(1, (normX - 45) / (chartData.width - 65)));
            const idx = Math.round(frac * (timeline.length - 1));
            setHoverIndex(idx);
          }}
          onMouseLeave={() => setHoverIndex(null)}
        >
          <line
            x1={45}
            y1={chartData.y100}
            x2={chartData.width - 20}
            y2={chartData.y100}
            stroke="rgb(var(--color-border))"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
          <text
            x={40}
            y={chartData.y100 + 4}
            textAnchor="end"
            fill="rgb(var(--color-text-secondary))"
            fontSize="10"
            fontWeight="600"
          >
            100
          </text>

          {allSymbols.map((sym, idx) => {
            const color = PALETTE[idx % PALETTE.length];
            const isBenchmark = sym === "NIFTY500";
            return (
              <path
                key={sym}
                d={chartData.paths[sym]}
                fill="none"
                stroke={color}
                strokeWidth={isBenchmark ? 1.5 : 2.2}
                strokeDasharray={isBenchmark ? "3 3" : undefined}
              />
            );
          })}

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

      {activePoint && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.85rem",
            padding: "0.45rem 0.75rem",
            borderRadius: "6px",
            background: "rgb(var(--color-base))",
            border: "1px solid rgb(var(--color-border))",
            fontSize: "0.72rem",
          }}
        >
          <span>Date: <strong>{activePoint.date}</strong></span>
          {allSymbols.map((sym, idx) => {
            const val = activePoint[sym];
            const color = PALETTE[idx % PALETTE.length];
            return (
              <span key={sym}>
                <strong style={{ color }}>{sym}:</strong> {typeof val === "number" ? val.toFixed(1) : "—"}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
