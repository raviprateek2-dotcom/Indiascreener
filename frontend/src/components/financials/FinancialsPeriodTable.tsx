import React, { useRef, useEffect } from "react";
import { MetricLabel } from "@/components/MetricLabel";
import { EM_DASH } from "@/lib/format";
import type { Row } from "./financialsRows";

function isYoyOutlier<T>(row: Row<T>, periods: T[], index: number, periodsBack: number): boolean {
  if (!row.highlightYoy || index < periodsBack) return false;
  const current = row.rawValue(periods[index]);
  const prior = row.rawValue(periods[index - periodsBack]);
  if (current === null || prior === null || prior === 0) return false;
  return Math.abs((current - prior) / Math.abs(prior)) > 0.2;
}

function Sparkline({ values }: { values: (number | null)[] }) {
  const real = values.filter((v): v is number => v !== null);
  if (real.length < 2) return null;

  const min = Math.min(...real);
  const max = Math.max(...real);
  const width = 48;
  const height = 16;
  const span = values.length - 1;
  const range = max - min;

  const points = values
    .map((v, i) => {
      if (v === null) return null;
      const x = (i / span) * width;
      const y = range === 0 ? height / 2 : height - ((v - min) / range) * height;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .filter((p): p is string => p !== null)
    .join(" ");

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      aria-hidden="true"
      className="shrink-0 text-text-secondary"
    >
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth={1.5} />
    </svg>
  );
}

export function FinancialsPeriodTable<T>({
  rows,
  periods,
  periodLabel,
  periodSubLabel,
  caption,
  periodsBack,
  sectionLabel,
  isCommonSize = false,
}: {
  rows: Row<T>[];
  periods: T[];
  periodLabel: (period: T) => string;
  periodSubLabel?: (period: T) => string | null;
  caption: string;
  periodsBack: number;
  sectionLabel?: string;
  isCommonSize?: boolean;
}) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  // Initialize scroll position to the right (latest fiscal years visible first)
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollLeft = scrollContainerRef.current.scrollWidth;
    }
  }, [periods]);

  return (
    <div ref={scrollContainerRef} className="scroll-momentum-x overflow-x-auto">
      <table className="w-full min-w-max border-collapse text-table-cell">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-border">
            <th
              scope="col"
              className="sticky left-0 z-20 bg-surface py-2.5 pr-6 pl-2 text-left text-label uppercase text-text-secondary border-r border-border/80 shadow-[2px_0_6px_-2px_rgba(0,0,0,0.15)]"
            >
              Metric {isCommonSize ? "(% Common-Size)" : ""}
            </th>
            {periods.map((period, i) => {
              const sub = periodSubLabel?.(period);
              return (
                <th
                  key={i}
                  scope="col"
                  aria-label={sectionLabel ? `${periodLabel(period)} — ${sectionLabel}` : undefined}
                  className="px-4 py-2.5 text-right text-label uppercase tabular-nums text-text-secondary"
                >
                  {periodLabel(period)}
                  {sub ? <span className="block text-[0.625rem] normal-case text-text-secondary/60">{sub}</span> : null}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-b border-border/40 hover:bg-base/30 transition-colors">
              <th
                scope="row"
                aria-label={row.label}
                className="sticky left-0 z-10 bg-surface py-2.5 pr-6 pl-2 text-left font-normal text-text-secondary border-r border-border/80 shadow-[2px_0_6px_-2px_rgba(0,0,0,0.15)]"
              >
                <span className="flex items-center gap-2">
                  {row.metric ? (
                    <MetricLabel metric={row.metric} label={row.label} />
                  ) : (
                    row.label
                  )}
                  <Sparkline values={periods.map((p) => row.rawValue(p))} />
                </span>
              </th>
              {periods.map((period, i) => {
                const originalValue = row.render(period);
                const raw = row.rawValue(period);
                const outlier = isYoyOutlier(row, periods, i, periodsBack);

                let displayValue = originalValue;
                if (isCommonSize && raw !== null) {
                  const pObj = period as Record<string, unknown>;
                  const isBalanceSheet = sectionLabel?.toLowerCase().includes("balance");
                  const baseDenominator = isBalanceSheet
                    ? (typeof pObj.total_assets === "number" ? pObj.total_assets : null)
                    : (typeof pObj.revenue === "number" ? pObj.revenue : null);

                  if (baseDenominator && baseDenominator > 0 && !originalValue.includes("%") && !originalValue.includes("x")) {
                    const pct = (raw / baseDenominator) * 100;
                    displayValue = `${pct.toFixed(1)}%`;
                  }
                }

                return (
                  <td
                    key={i}
                    title={outlier ? "Moved more than 20% from the prior comparable period" : undefined}
                    className={[
                      "px-4 py-2.5 text-right tabular-nums",
                      displayValue === EM_DASH ? "text-text-secondary" : "text-text-primary",
                      outlier ? "bg-accent-muted/40 font-semibold" : "",
                    ].join(" ")}
                  >
                    {displayValue}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
