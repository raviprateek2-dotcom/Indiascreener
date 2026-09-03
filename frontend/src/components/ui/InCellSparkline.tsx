"use client";

import React from "react";

export interface InCellSparklineProps {
  values: number[];
  width?: number;
  height?: number;
  isPositiveGood?: boolean;
}

export function InCellSparkline({
  values,
  width = 64,
  height = 18,
  isPositiveGood = true,
}: InCellSparklineProps) {
  if (!values || values.length < 2) return null;

  const validValues = values.filter((v) => !isNaN(v) && isFinite(v));
  if (validValues.length < 2) return null;

  const min = Math.min(...validValues);
  const max = Math.max(...validValues);
  const range = max - min === 0 ? 1 : max - min;

  const paddingY = 2;
  const usableHeight = height - paddingY * 2;

  const points = validValues
    .map((val, idx) => {
      const x = (idx / (validValues.length - 1)) * width;
      const normalizedY = (val - min) / range;
      const y = height - paddingY - normalizedY * usableHeight;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const first = validValues[0];
  const last = validValues[validValues.length - 1];
  const isUp = last >= first;
  const strokeColor = isUp
    ? isPositiveGood ? "rgb(var(--color-gain))" : "rgb(var(--color-loss))"
    : isPositiveGood ? "rgb(var(--color-loss))" : "rgb(var(--color-gain))";

  return (
    <div className="inline-flex items-center" title={`10-Yr Trend: ${first.toFixed(1)} → ${last.toFixed(1)}`}>
      <svg
        width={width}
        height={height}
        className="overflow-visible inline-block opacity-85 hover:opacity-100 transition-opacity"
        aria-hidden="true"
      >
        <polyline
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={points}
        />
        {/* End Point Dot */}
        {validValues.length > 0 && (
          <circle
            cx={width}
            cy={height - paddingY - ((last - min) / range) * usableHeight}
            r="2"
            fill={strokeColor}
          />
        )}
      </svg>
    </div>
  );
}
