import React from "react";

export interface DataFreshnessProps {
  updatedAt?: string | Date | null;
  source?: string;
  period?: string;
  isLive?: boolean;
  compact?: boolean;
  className?: string;
}

export function DataFreshness({
  updatedAt,
  source = "NSE / BSE Official Filings",
  period,
  isLive = false,
  compact = false,
  className = "",
}: DataFreshnessProps) {
  const formattedDate = React.useMemo(() => {
    if (!updatedAt) return "EOD Synchronized";
    if (typeof updatedAt === "string") return updatedAt;
    try {
      return updatedAt.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return "Current";
    }
  }, [updatedAt]);

  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 text-[11px] font-mono text-text-muted ${className}`.trim()}
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            isLive ? "bg-gain animate-pulse" : "bg-text-secondary/50"
          }`}
          aria-hidden="true"
        />
        <span>{formattedDate}</span>
      </span>
    );
  }

  return (
    <div
      className={`inline-flex flex-wrap items-center gap-2 px-2.5 py-1 rounded-md bg-surface-muted/60 border border-border/50 text-[11px] text-text-secondary ${className}`.trim()}
    >
      <div className="flex items-center gap-1.5">
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            isLive ? "bg-gain animate-pulse" : "bg-accent"
          }`}
          aria-hidden="true"
        />
        <span className="font-semibold text-text-primary">
          {isLive ? "Live Market Synced" : `Updated: ${formattedDate}`}
        </span>
      </div>

      <span className="text-border" aria-hidden="true">
        •
      </span>

      <span className="text-text-muted">Source: {source}</span>

      {period && (
        <>
          <span className="text-border" aria-hidden="true">
            •
          </span>
          <span className="font-mono text-text-muted">Period: {period}</span>
        </>
      )}
    </div>
  );
}
