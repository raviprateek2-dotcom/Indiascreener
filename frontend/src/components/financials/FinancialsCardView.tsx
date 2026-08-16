"use client";

import { EM_DASH } from "@/lib/format";
import type { Row } from "./financialsRows";

function isYoyOutlier<T>(row: Row<T>, periods: T[], index: number, periodsBack: number): boolean {
  if (!row.highlightYoy || index < periodsBack) return false;
  const current = row.rawValue(periods[index]);
  const prior = row.rawValue(periods[index - periodsBack]);
  if (current === null || prior === null || prior === 0) return false;
  return Math.abs((current - prior) / Math.abs(prior)) > 0.2;
}

export function FinancialsCardView<T>({
  rows,
  periods,
  periodLabel,
  periodSubLabel,
  periodsBack,
  sectionLabel,
}: {
  rows: Row<T>[];
  periods: T[];
  periodLabel: (period: T) => string;
  periodSubLabel?: (period: T) => string | null;
  periodsBack: number;
  sectionLabel?: string;
}) {
  const ordered = [...periods].map((p, i) => ({ period: p, index: i })).reverse();

  return (
    <div className="flex flex-col gap-4">
      {ordered.map(({ period, index }) => (
        <div
          key={index}
          className="flex flex-col gap-3 rounded-md border border-border bg-surface p-4"
        >
          <h3 className="text-card-heading text-text-primary">
            {sectionLabel ? `${periodLabel(period)} — ${sectionLabel}` : periodLabel(period)}
            {periodSubLabel?.(period) ? (
              <span className="ml-2 text-label font-normal normal-case text-text-secondary">
                {periodSubLabel(period)}
              </span>
            ) : null}
          </h3>
          <dl className="flex flex-col gap-2">
            {rows.map((row) => {
              const value = row.render(period);
              const outlier = isYoyOutlier(row, periods, index, periodsBack);
              return (
                <div
                  key={row.label}
                  className={[
                    "flex items-center justify-between gap-3 rounded px-2 py-1",
                    outlier ? "bg-accent-muted" : "",
                  ].join(" ")}
                >
                  <dt className="text-body text-text-secondary">{row.label}</dt>
                  <dd
                    className={[
                      "tabular-nums text-body",
                      value === EM_DASH ? "text-text-secondary" : "text-text-primary",
                    ].join(" ")}
                  >
                    {value}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
      ))}
    </div>
  );
}
