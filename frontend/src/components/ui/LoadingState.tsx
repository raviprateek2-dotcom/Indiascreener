import React from "react";

export type LoadingVariant = "table" | "chart" | "metrics" | "card" | "detail";

export interface LoadingStateProps {
  variant?: LoadingVariant;
  rows?: number;
  columns?: number;
  count?: number;
  className?: string;
  label?: string;
}

export function LoadingState({
  variant = "card",
  rows = 5,
  columns = 5,
  count = 4,
  className = "",
  label = "Loading data…",
}: LoadingStateProps) {
  if (variant === "metrics") {
    return (
      <div
        role="status"
        aria-label={label}
        className={`grid grid-cols-2 sm:grid-cols-4 gap-3 ${className}`.trim()}
      >
        {Array.from({ length: count }).map((_, i) => (
          <div
            key={i}
            className="p-4 rounded-xl border border-border/60 bg-surface flex flex-col gap-2 animate-pulse"
          >
            <div className="h-3.5 bg-surface-muted/70 rounded-md w-1/2" />
            <div className="h-7 bg-surface-muted/70 rounded-md w-3/4 my-1" />
            <div className="h-3 bg-surface-muted/70 rounded-md w-1/3" />
          </div>
        ))}
      </div>
    );
  }

  if (variant === "chart") {
    return (
      <div
        role="status"
        aria-label={label}
        className={`w-full h-72 sm:h-96 rounded-xl border border-border/60 bg-surface p-4 flex flex-col justify-between animate-pulse ${className}`.trim()}
      >
        <div className="flex items-center justify-between">
          <div className="h-4 bg-surface-muted/70 rounded-md w-32" />
          <div className="flex gap-2">
            <div className="h-6 bg-surface-muted/70 rounded-md w-10" />
            <div className="h-6 bg-surface-muted/70 rounded-md w-10" />
            <div className="h-6 bg-surface-muted/70 rounded-md w-10" />
          </div>
        </div>
        <div className="w-full h-48 bg-surface-muted/40 rounded-xl flex items-center justify-center">
          <div className="flex items-center gap-2 text-xs text-text-secondary">
            <span className="w-3.5 h-3.5 rounded-full border-2 border-accent border-t-transparent animate-spin" />
            <span>{label}</span>
          </div>
        </div>
        <div className="flex justify-between">
          <div className="h-3 bg-surface-muted/70 rounded-md w-16" />
          <div className="h-3 bg-surface-muted/70 rounded-md w-16" />
          <div className="h-3 bg-surface-muted/70 rounded-md w-16" />
          <div className="h-3 bg-surface-muted/70 rounded-md w-16" />
        </div>
      </div>
    );
  }

  if (variant === "table") {
    return (
      <div
        role="status"
        aria-label={label}
        className={`w-full rounded-xl border border-border/60 bg-surface overflow-hidden ${className}`.trim()}
      >
        <div className="p-4 border-b border-border/50 bg-surface-muted/40 flex items-center justify-between">
          <div className="h-4 bg-surface-muted/70 rounded-md w-36 animate-pulse" />
          <div className="h-4 bg-surface-muted/70 rounded-md w-20 animate-pulse" />
        </div>
        <div className="p-4 space-y-3">
          {Array.from({ length: rows }).map((_, rIdx) => (
            <div
              key={rIdx}
              className="grid gap-4 items-center animate-pulse"
              style={{
                gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: columns }).map((_, cIdx) => (
                <div
                  key={cIdx}
                  className={`h-4 bg-surface-muted/70 rounded-md ${
                    cIdx === 0 ? "w-3/4" : "w-1/2 justify-self-end"
                  }`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (variant === "detail") {
    return (
      <div
        role="status"
        aria-label={label}
        className={`flex flex-col gap-6 animate-pulse ${className}`.trim()}
      >
        <div className="flex flex-col gap-2">
          <div className="h-8 bg-surface-muted/70 rounded-md w-48" />
          <div className="h-4 bg-surface-muted/70 rounded-md w-64" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="h-20 bg-surface-muted/70 rounded-md" />
          <div className="h-20 bg-surface-muted/70 rounded-md" />
          <div className="h-20 bg-surface-muted/70 rounded-md" />
          <div className="h-20 bg-surface-muted/70 rounded-md" />
        </div>
        <div className="h-64 bg-surface-muted/70 rounded-md w-full" />
      </div>
    );
  }

  // Default "card" variant
  return (
    <div
      role="status"
      aria-label={label}
      className={`p-6 rounded-xl border border-border/60 bg-surface flex flex-col gap-3 animate-pulse ${className}`.trim()}
    >
      <div className="h-5 bg-surface-muted/70 rounded-md w-1/3" />
      <div className="h-4 bg-surface-muted/70 rounded-md w-full" />
      <div className="h-4 bg-surface-muted/70 rounded-md w-2/3" />
    </div>
  );
}
