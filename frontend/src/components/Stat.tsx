import React from "react";
import { Delta } from "./Delta";

export interface StatProps {
  label: string;
  value: React.ReactNode;
  delta?: number | null;
  tooltip?: string;
  size?: "sm" | "md" | "lg";
  align?: "left" | "right" | "center";
  subtext?: React.ReactNode;
  className?: string;
}

const valueSizeMap = {
  sm: "text-base font-bold",
  md: "text-xl font-bold",
  lg: "text-2xl sm:text-3xl font-display font-bold",
};

const alignMap = {
  left: "items-start text-left",
  right: "items-end text-right",
  center: "items-center text-center",
};

export function Stat({
  label,
  value,
  delta,
  tooltip,
  size = "md",
  align = "left",
  subtext,
  className = "",
}: StatProps) {
  return (
    <div className={`flex flex-col gap-1 ${alignMap[align]} ${className}`.trim()}>
      <div className="flex items-center gap-1">
        <span className="text-label uppercase text-text-secondary">{label}</span>
        {tooltip && (
          <span
            title={tooltip}
            className="text-text-secondary/60 hover:text-text-primary cursor-help text-xs"
            aria-label={tooltip}
          >
            ⓘ
          </span>
        )}
      </div>

      <div className="flex items-baseline gap-2 flex-wrap">
        <div className={`font-mono text-text-primary tabular-nums tracking-tight ${valueSizeMap[size]}`}>
          {value}
        </div>
        {delta !== undefined && delta !== null && (
          <span className="text-xs">
            <Delta value={delta} format="percent" />
          </span>
        )}
      </div>

      {subtext && <div className="text-caption text-text-secondary">{subtext}</div>}
    </div>
  );
}
