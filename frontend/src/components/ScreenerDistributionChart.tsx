"use client";

import { useCallback, useRef, useState } from "react";

export type Bucket = {
  label: string;
  count: number;
  matches: boolean;
};

const PAD = { top: 12, right: 12, bottom: 28, left: 36 };
const W = 600;
const H = 192;
const CW = W - PAD.left - PAD.right;
const CH = H - PAD.top - PAD.bottom;

export function ScreenerDistributionChart({
  buckets,
  colors,
}: {
  buckets: Bucket[];
  colors: Record<string, string>;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<{
    x: number;
    y: number;
    bucket: Bucket;
  } | null>(null);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent, bucket: Bucket) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      setTooltip({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        bucket,
      });
    },
    [],
  );

  if (buckets.length === 0) return null;

  const maxCount = Math.max(...buckets.map((b) => b.count), 1);
  const totalCount = buckets.reduce((acc, b) => acc + b.count, 0);
  const gap = 3;
  const barW = (CW - gap * Math.max(0, buckets.length - 1)) / buckets.length;

  const tickStep = Math.max(1, Math.ceil(maxCount / 4));
  const yTicks: number[] = [];
  for (let v = 0; v <= maxCount; v += tickStep) yTicks.push(v);
  if (yTicks[yTicks.length - 1] < maxCount) yTicks.push(maxCount);

  const yOf = (v: number) => PAD.top + CH - (v / maxCount) * CH;

  // Find threshold index (first matching bucket)
  const firstMatchIdx = buckets.findIndex((b) => b.matches);

  return (
    <div ref={containerRef} className="relative h-48 pt-4" aria-hidden="true">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-full w-full"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          {/* Active Matched Gradient (Gain to Series-2) */}
          <linearGradient id="screenerMatchedGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgb(var(--color-gain))" stopOpacity="0.95" />
            <stop offset="60%" stopColor="rgb(var(--color-series-2))" stopOpacity="0.75" />
            <stop offset="100%" stopColor="rgb(var(--color-series-3))" stopOpacity="0.4" />
          </linearGradient>

          {/* Unmatched Subtle Gradient */}
          <linearGradient id="screenerUnmatchedGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgb(var(--color-elevated))" stopOpacity="0.8" />
            <stop offset="100%" stopColor="rgb(var(--color-surface-muted))" stopOpacity="0.4" />
          </linearGradient>
        </defs>

        {/* Background Grid Lines */}
        {yTicks.map((t) => (
          <g key={t}>
            <line
              x1={PAD.left}
              y1={yOf(t)}
              x2={W - PAD.right}
              y2={yOf(t)}
              style={{ stroke: colors["--color-border"] || "rgb(var(--color-border))" }}
              strokeOpacity="0.3"
              strokeDasharray="2 4"
            />
            <text
              x={PAD.left - 6}
              y={yOf(t)}
              textAnchor="end"
              dominantBaseline="middle"
              style={{ fill: colors["--color-text-secondary"], fontSize: 9 }}
              className="font-mono font-medium"
            >
              {t}
            </text>
          </g>
        ))}

        {/* Distribution Bars */}
        {buckets.map((b, i) => {
          const barH = maxCount > 0 ? (b.count / maxCount) * CH : 0;
          const x = PAD.left + i * (barW + gap);
          const y = yOf(b.count);

          return (
            <g
              key={i}
              onMouseMove={(e) => handleMouseMove(e, b)}
              onMouseLeave={() => setTooltip(null)}
              className="cursor-pointer transition-opacity hover:opacity-90"
            >
              {/* Bar Rect */}
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx={2}
                fill={b.matches ? "url(#screenerMatchedGradient)" : "url(#screenerUnmatchedGradient)"}
                stroke={b.matches ? "rgb(var(--color-gain))" : "transparent"}
                strokeWidth={b.matches ? 1 : 0}
                strokeOpacity={0.6}
              />

              {/* Glowing Top Cap Highlight for Matched Bars */}
              {b.matches && barH > 4 && (
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={2.5}
                  rx={1}
                  fill="rgb(var(--color-accent))"
                  opacity={0.9}
                />
              )}

              {/* X-Axis Bucket Label */}
              <text
                x={x + barW / 2}
                y={H - 6}
                textAnchor="middle"
                style={{
                  fill: b.matches ? colors["--color-text-primary"] : colors["--color-text-secondary"],
                  fontSize: 9,
                  fontWeight: b.matches ? 700 : 400,
                }}
                className="font-mono"
              >
                {b.label}
              </text>
            </g>
          );
        })}

        {/* Threshold Reference Indicator Needle */}
        {firstMatchIdx >= 0 && (
          <g>
            <line
              x1={PAD.left + firstMatchIdx * (barW + gap)}
              y1={PAD.top}
              x2={PAD.left + firstMatchIdx * (barW + gap)}
              y2={H - PAD.bottom}
              stroke="rgb(var(--color-accent))"
              strokeWidth={1.5}
              strokeDasharray="3 3"
              opacity={0.8}
            />
            <circle
              cx={PAD.left + firstMatchIdx * (barW + gap)}
              cy={PAD.top}
              r={3}
              fill="rgb(var(--color-accent))"
              className="animate-pulse"
            />
          </g>
        )}
      </svg>

      {/* Floating Glassmorphism Tooltip */}
      {tooltip && (
        <div
          className="pointer-events-none absolute z-20 rounded-lg px-3 py-2 text-xs shadow-lg backdrop-blur-md border border-border/80 bg-surface/95"
          style={{
            left: Math.max(70, Math.min(W - 70, tooltip.x)),
            top: Math.max(0, tooltip.y - 56),
            transform: "translateX(-50%)",
          }}
        >
          <div className="flex items-center gap-1.5 font-bold text-text-primary font-mono">
            <span>Range: {tooltip.bucket.label}+</span>
            {tooltip.bucket.matches && (
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-gain/15 text-gain font-semibold">
                Match
              </span>
            )}
          </div>
          <div className="text-[11px] text-text-secondary mt-0.5">
            <span className="font-bold text-text-primary font-mono">{tooltip.bucket.count}</span> companies
            {totalCount > 0 && (
              <span className="ml-1 text-text-secondary/70">
                ({((tooltip.bucket.count / totalCount) * 100).toFixed(1)}%)
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

