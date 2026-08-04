/**
 * Returns comparison across periods -- BUILD_PLAN.md Prompt 6.
 *
 * Six values, not a time series, so this is a labelled bar comparison
 * rather than a chart library: bars are sized by magnitude relative to
 * the largest absolute return present, and every bar states its own
 * figure. No Recharts, no canvas, no text alternative needed — the
 * numbers *are* the content and the bars are secondary.
 *
 * Direction uses the `Delta` primitive, so a negative return carries
 * colour, sign and an accessible label rather than colour alone.
 *
 * Periods with no data are shown as absent rather than omitted: a fund
 * with no 5-year history is a young fund, and silently dropping the row
 * would make it look like an older one.
 */

import { Delta } from "./Delta";
import { EM_DASH } from "@/lib/format";
import type { FundSummary } from "@/lib/types";

const PERIODS: { key: keyof FundSummary; label: string }[] = [
  { key: "return_1m", label: "1M" },
  { key: "return_3m", label: "3M" },
  { key: "return_6m", label: "6M" },
  { key: "return_1y", label: "1Y" },
  { key: "return_3y", label: "3Y" },
  { key: "return_5y", label: "5Y" },
];

export function FundReturns({ fund }: { fund: FundSummary }) {
  const values = PERIODS.map((period) => ({
    label: period.label,
    value: typeof fund[period.key] === "number" ? (fund[period.key] as number) : null,
  }));

  // Scale against the largest magnitude present, so bars are comparable
  // within this fund. Guarded against an all-null series, where every
  // bar would otherwise be full width from dividing by zero.
  const scale = Math.max(...values.map((v) => Math.abs(v.value ?? 0)), 0);

  return (
    <div
      role="group"
      aria-label="Returns by period"
      className="flex flex-col gap-2"
    >
      {values.map((entry) => {
        const width = scale > 0 && entry.value !== null
          ? Math.max(2, (Math.abs(entry.value) / scale) * 100)
          : 0;
        return (
          <div key={entry.label} className="flex items-center gap-3">
            <span className="w-8 shrink-0 text-label uppercase text-text-secondary">
              {entry.label}
            </span>
            <span className="h-2 flex-1 overflow-hidden rounded-sm bg-elevated">
              <span
                aria-hidden="true"
                className={[
                  "block h-full rounded-sm",
                  entry.value === null
                    ? ""
                    : entry.value >= 0
                      ? "bg-gain-strong"
                      : "bg-loss-strong",
                ].join(" ")}
                style={{ width: `${width}%` }}
              />
            </span>
            <span className="w-24 shrink-0 text-right text-table-cell">
              {entry.value === null ? (
                <span className="tabular-nums text-text-secondary">{EM_DASH}</span>
              ) : (
                <Delta value={entry.value} />
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}
