/**
 * Custom Compare results — BUILD_PLAN.md Prompt 5.
 *
 * Companies as columns, metrics as rows: with only 2-4 companies but
 * eight metrics, this orientation keeps the table narrow enough to read
 * without scrolling, and puts each metric's values side by side on one
 * line, which is the actual comparison the reader came for.
 *
 * Same restraint as PeerComparison: no scoring, no "winner" per row, no
 * colour coding of best and worst values. Which company's numbers are
 * preferable depends on what someone is looking for, and asserting it
 * would be advice.
 *
 * Symbols the backend didn't recognise are surfaced explicitly rather
 * than silently dropped — the API deliberately returns whatever real
 * companies matched so one bad symbol doesn't break the rest, but the
 * reader still needs to know their request wasn't fully honoured.
 */

import Link from "next/link";
import { createStockSlug } from "@/lib/slugify";

import { MetricLabel } from "@/components/MetricLabel";
import {
  EM_DASH,
  formatCurrency,
  formatIndianCurrencyScaled,
  formatPercent,
  formatRatio,
} from "@/lib/format";
import type { CompareRow, CustomCompare } from "@/lib/types";

const ROWS: { label: string; metric?: string; render: (row: CompareRow) => string }[] = [
  // "Sector" carries no METRICS entry -- it isn't a screener-queryable
  // number, so it renders as plain text rather than a dead info icon.
  { label: "Sector", render: (r) => r.sector ?? EM_DASH },
  { label: "Price", metric: "close", render: (r) => formatCurrency(r.cmp) },
  {
    label: "Market cap",
    metric: "market_cap",
    render: (r) => formatIndianCurrencyScaled(r.market_cap),
  },
  { label: "P/E", metric: "pe", render: (r) => formatRatio(r.pe) },
  { label: "P/B", metric: "ptb", render: (r) => formatRatio(r.ptb) },
  { label: "ROE", metric: "roe", render: (r) => formatPercent(r.roe) },
  { label: "ROCE", metric: "roce", render: (r) => formatPercent(r.roce) },
  {
    label: "Debt / equity",
    metric: "debt_to_equity",
    render: (r) => formatRatio(r.debt_to_equity),
  },
];

export function CompareTable({ compare }: { compare: CustomCompare }) {
  const returned = new Set(compare.results.map((r) => r.symbol));
  const unmatched = compare.requested.filter((s) => !returned.has(s));

  return (
    <div className="flex flex-col gap-5">
      {unmatched.length > 0 ? (
        <div className="flex gap-3 rounded-md border-l-4 border-warning bg-surface px-4 py-3">
          <span aria-hidden="true" className="text-warning">
            !
          </span>
          <p className="text-body text-text-secondary">
            Not recognised, and left out of the comparison:{" "}
            <span className="text-text-primary tabular-nums">
              {unmatched.join(", ")}
            </span>
          </p>
        </div>
      ) : null}

      {compare.results.length === 0 ? (
        <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
          None of the requested symbols matched a company we hold data for.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-max border-collapse text-table-cell">
            <caption className="sr-only">
              Side-by-side comparison of the requested companies
            </caption>
            <thead>
              <tr className="border-b border-border">
                <th
                  scope="col"
                  className="py-2 pr-6 text-left text-label uppercase text-text-secondary sticky left-0 z-20 bg-surface border-r border-border/40 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.1)]"
                >
                  Metric
                </th>
                {compare.results.map((row) => (
                  <th key={row.symbol} scope="col" className="px-4 py-2 text-right">
                    <Link
                      href={`/stocks/${createStockSlug(row.symbol, row.name)}`}
                      className="text-text-primary underline decoration-border underline-offset-4 transition-colors hover:decoration-accent"
                    >
                      {row.name}
                    </Link>
                    <span className="block text-label uppercase tabular-nums text-text-secondary">
                      {row.symbol}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((metric) => (
                <tr key={metric.label} className="border-b border-border/40 even:bg-surface-muted/30 hover:bg-surface-elevated/70 transition-colors">
                  <th
                    scope="row"
                    aria-label={metric.label}
                    className="py-2.5 pr-6 text-left font-normal text-text-secondary sticky left-0 z-10 bg-surface border-r border-border/40 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.1)]"
                  >
                    {metric.metric ? (
                      <MetricLabel metric={metric.metric} label={metric.label} />
                    ) : (
                      metric.label
                    )}
                  </th>
                  {compare.results.map((row) => {
                    const value = metric.render(row);
                    return (
                      <td
                        key={row.symbol}
                        className={[
                          "px-4 py-2.5 text-right tabular-nums",
                          value === EM_DASH
                            ? "text-text-secondary"
                            : "text-text-primary",
                        ].join(" ")}
                      >
                        {value}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
