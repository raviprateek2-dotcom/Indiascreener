"use client";

import React, { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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
  const router = useRouter();
  const searchParams = useSearchParams();
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const { timeline, symbols, returns } = data;

  const handleRange = (key: string) => {
    if (onRangeChange) {
      onRangeChange(key);
    } else {
      const params = new URLSearchParams(searchParams?.toString() ?? "");
      params.set("range", key);
      router.push(`/compare?${params.toString()}`);
    }
  };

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
      className="rounded-xl border border-border bg-surface p-5 flex flex-col gap-4 shadow-sm"
      data-testid="compare-rebased-chart"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-text-primary">
            Normalized Relative Performance (Base = 100)
          </h3>
          <p className="text-xs text-text-secondary mt-0.5">
            Rebased multi-asset price trajectory vs Nifty 500 benchmark
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-border bg-base p-1 gap-1">
          {ranges.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => handleRange(r.key)}
              className={`px-2.5 py-1 rounded text-xs font-semibold transition-all press-scale ${
                activeRange === r.key
                  ? "bg-accent text-accent-contrast shadow-xs font-bold"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {allSymbols.map((sym, idx) => {
          const color = PALETTE[idx % PALETTE.length];
          const ret = returns[sym] ?? 0;
          return (
            <div
              key={sym}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-base border border-border text-xs font-semibold"
            >
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: color }} />
              <span className="text-text-primary">{sym}</span>
              <span className={`font-bold font-mono ${ret >= 0 ? "text-gain" : "text-loss"}`}>
                {ret >= 0 ? `+${ret.toFixed(1)}%` : `${ret.toFixed(1)}%`}
              </span>
            </div>
          );
        })}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${chartData.width} ${chartData.height}`}
          className="w-full h-auto min-w-[500px] block"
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
        <div className="flex flex-wrap gap-3.5 px-3 py-1.5 rounded-md bg-base border border-border text-xs">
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
