"use client";

import React from "react";

export interface ChartTooltipRow {
  label: string;
  value: React.ReactNode;
  color?: string;
}

export interface ChartTooltipProps {
  x: number;
  y: number;
  rows: ChartTooltipRow[];
  title?: string;
  visible?: boolean;
  className?: string;
}

export function ChartTooltip({
  x,
  y,
  rows,
  title,
  visible = true,
  className = "",
}: ChartTooltipProps) {
  if (!visible || rows.length === 0) return null;

  return (
    <div
      style={{
        left: `${x}px`,
        top: `${y}px`,
      }}
      className={`absolute z-30 pointer-events-none -translate-x-1/2 -translate-y-full -mt-2.5 rounded-lg border border-border bg-elevated/95 backdrop-blur-md px-3 py-2 text-xs shadow-md transition-all duration-75 flex flex-col gap-1 min-w-[120px] ${className}`.trim()}
    >
      {title && (
        <div className="font-semibold text-text-primary border-b border-border/40 pb-1 mb-0.5">
          {title}
        </div>
      )}
      <div className="flex flex-col gap-1">
        {rows.map((row, idx) => (
          <div key={idx} className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 text-text-secondary">
              {row.color && (
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: row.color }}
                />
              )}
              <span>{row.label}</span>
            </div>
            <div className="font-mono font-medium text-text-primary tabular-nums">
              {row.value}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
