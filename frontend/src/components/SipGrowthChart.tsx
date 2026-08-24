"use client";

import { useCallback, useRef, useState } from "react";
import { formatIndianCurrencyScaled } from "@/lib/format";
import type { GrowthPoint } from "@/lib/sipCalculator";

const PAD = { top: 8, right: 8, bottom: 28, left: 90 };
const W = 700;
const H = 288;
const CW = W - PAD.left - PAD.right;
const CH = H - PAD.top - PAD.bottom;

export function SipGrowthChart({
  series,
  colors,
}: {
  series: GrowthPoint[];
  colors: Record<string, string>;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!containerRef.current || series.length < 2) return;
      const rect = containerRef.current.getBoundingClientRect();
      const mouseX = ((e.clientX - rect.left) / rect.width) * W;
      const relX = (mouseX - PAD.left) / CW;
      const idx = Math.round(relX * (series.length - 1));
      setHoveredIdx(Math.max(0, Math.min(series.length - 1, idx)));
    },
    [series.length],
  );

  if (series.length === 0) return null;

  const maxVal = Math.max(
    ...series.map((p) => Math.max(p.invested, p.projectedValue)),
    1,
  );

  const xOf = (i: number) =>
    PAD.left + (series.length > 1 ? (i / (series.length - 1)) * CW : CW / 2);
  const yOf = (v: number) => PAD.top + CH - (v / maxVal) * CH;

  const toPath = (key: "invested" | "projectedValue") =>
    series
      .map(
        (p, i) =>
          `${i === 0 ? "M" : "L"}${xOf(i).toFixed(1)},${yOf(p[key]).toFixed(1)}`,
      )
      .join(" ");

  const tickStep = Math.max(1, Math.ceil(maxVal / 4));
  const yTicks: number[] = [];
  for (let v = 0; v <= maxVal; v += tickStep) yTicks.push(v);

  const xLabelStep =
    series.length > 20 ? 5 : series.length > 10 ? 2 : 1;

  return (
    <div
      ref={containerRef}
      className="relative h-72 w-full"
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setHoveredIdx(null)}
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-full w-full"
        preserveAspectRatio="xMidYMid meet"
      >
        {yTicks.map((t) => (
          <g key={t}>
            <line
              x1={PAD.left}
              y1={yOf(t)}
              x2={W - PAD.right}
              y2={yOf(t)}
              strokeDasharray="3 3"
              style={{ stroke: colors["--color-border"] }}
            />
            <text
              x={PAD.left - 6}
              y={yOf(t)}
              textAnchor="end"
              dominantBaseline="middle"
              style={{ fill: colors["--color-text-secondary"], fontSize: 12 }}
            >
              {formatIndianCurrencyScaled(t)}
            </text>
          </g>
        ))}

        {series.map((p, i) =>
          i % xLabelStep === 0 ? (
            <text
              key={i}
              x={xOf(i)}
              y={H - 4}
              textAnchor="middle"
              style={{ fill: colors["--color-text-secondary"], fontSize: 12 }}
            >
              Yr {p.year}
            </text>
          ) : null,
        )}

        <path
          d={toPath("invested")}
          fill="none"
          style={{ stroke: colors["--color-series-3"] }}
          strokeWidth={2}
        />
        <path
          d={toPath("projectedValue")}
          fill="none"
          style={{ stroke: colors["--color-series-1"] }}
          strokeWidth={2}
        />

        {hoveredIdx !== null && (
          <line
            x1={xOf(hoveredIdx)}
            y1={PAD.top}
            x2={xOf(hoveredIdx)}
            y2={PAD.top + CH}
            style={{ stroke: colors["--color-text-secondary"] }}
            strokeDasharray="2 2"
            strokeOpacity={0.5}
          />
        )}
      </svg>

      {hoveredIdx !== null && (
        <div
          className="pointer-events-none absolute z-10 rounded-md px-3 py-2 text-xs shadow-md"
          style={{
            backgroundColor: colors["--color-elevated"],
            border: `1px solid ${colors["--color-border"]}`,
            color: colors["--color-text-primary"],
            left: `${(xOf(hoveredIdx) / W) * 100}%`,
            top: 0,
            transform: "translateX(-50%)",
          }}
        >
          <div className="font-medium">Year {series[hoveredIdx].year}</div>
          <div style={{ color: colors["--color-series-3"] }}>
            Invested: {formatIndianCurrencyScaled(series[hoveredIdx].invested)}
          </div>
          <div style={{ color: colors["--color-series-1"] }}>
            Projected:{" "}
            {formatIndianCurrencyScaled(series[hoveredIdx].projectedValue)}
          </div>
        </div>
      )}
    </div>
  );
}
