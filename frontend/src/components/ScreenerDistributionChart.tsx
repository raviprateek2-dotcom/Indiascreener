"use client";

import { useCallback, useRef, useState } from "react";

export type Bucket = {
  label: string;
  count: number;
  matches: boolean;
};

const PAD = { top: 8, right: 8, bottom: 28, left: 36 };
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
  const gap = 2;
  const barW = (CW - gap * Math.max(0, buckets.length - 1)) / buckets.length;

  const tickStep = Math.max(1, Math.ceil(maxCount / 4));
  const yTicks: number[] = [];
  for (let v = 0; v <= maxCount; v += tickStep) yTicks.push(v);
  if (yTicks[yTicks.length - 1] < maxCount) yTicks.push(maxCount);

  const yOf = (v: number) => PAD.top + CH - (v / maxCount) * CH;

  return (
    <div ref={containerRef} className="relative h-48 pt-4" aria-hidden="true">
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
              style={{ stroke: colors["--color-elevated"] }}
              strokeDasharray="2 4"
            />
            <text
              x={PAD.left - 4}
              y={yOf(t)}
              textAnchor="end"
              dominantBaseline="middle"
              style={{ fill: colors["--color-text-secondary"], fontSize: 10 }}
            >
              {t}
            </text>
          </g>
        ))}

        {buckets.map((b, i) => {
          const barH = maxCount > 0 ? (b.count / maxCount) * CH : 0;
          const x = PAD.left + i * (barW + gap);
          return (
            <g
              key={i}
              onMouseMove={(e) => handleMouseMove(e, b)}
              onMouseLeave={() => setTooltip(null)}
            >
              <rect
                x={x}
                y={yOf(b.count)}
                width={barW}
                height={barH}
                rx={1}
                style={{
                  fill: b.matches
                    ? colors["--color-series-1"]
                    : colors["--color-elevated"],
                }}
              />
              <text
                x={x + barW / 2}
                y={H - 4}
                textAnchor="middle"
                style={{
                  fill: colors["--color-text-secondary"],
                  fontSize: 10,
                }}
              >
                {b.label}
              </text>
            </g>
          );
        })}
      </svg>

      {tooltip && (
        <div
          className="pointer-events-none absolute z-10 rounded-md px-3 py-1.5 text-xs shadow-md"
          style={{
            backgroundColor: colors["--color-surface"],
            border: `1px solid ${colors["--color-border"]}`,
            left: tooltip.x,
            top: tooltip.y - 48,
            transform: "translateX(-50%)",
          }}
        >
          <div style={{ color: colors["--color-text-primary"] }}>
            {tooltip.bucket.label}
          </div>
          <div style={{ color: colors["--color-text-secondary"] }}>
            {tooltip.bucket.count} companies
          </div>
        </div>
      )}
    </div>
  );
}
