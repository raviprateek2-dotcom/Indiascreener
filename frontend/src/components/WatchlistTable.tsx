"use client";

/**
 * The watchlist at a glance -- BUILD_PLAN.md Prompt 7.
 *
 * A real table, not a grid of cards: these are numbers meant to be
 * compared down a column, which is what tables are for and what
 * docs/DESIGN_SYSTEM.md asks for on dense data. Tabular figures keep the
 * columns aligned.
 *
 * A company the backend couldn't price is still shown, with em-dashes
 * and a stated reason. The person added it themselves; dropping the row
 * would make it vanish with no explanation, and rendering zeros would be
 * worse than either.
 */

import Link from "next/link";

import { Delta } from "./Delta";
import { MetricLabel } from "./MetricLabel";
import {
  formatCurrency,
  formatIndianCurrencyScaled,
  formatPercent,
  formatRatio,
} from "@/lib/format";
import type { WatchlistRow } from "@/lib/types";

// Every formatter already returns an em-dash for null, so the absent
// case is handled once in lib/format.ts rather than re-decided per
// column. Only the muted styling is applied here.
const COLUMNS = [
  { key: "close", label: "Price", format: (v: number | null) => formatCurrency(v) },
  {
    key: "market_cap",
    label: "Mkt cap",
    format: (v: number | null) => formatIndianCurrencyScaled(v),
  },
  { key: "pe", label: "P/E", format: (v: number | null) => formatRatio(v, 1) },
  { key: "roe", label: "ROE", format: (v: number | null) => formatPercent(v, 1) },
  { key: "rsi_14", label: "RSI", format: (v: number | null) => formatRatio(v, 0) },
  { key: "sma_50", label: "50 DMA", format: (v: number | null) => formatCurrency(v) },
  { key: "sma_200", label: "200 DMA", format: (v: number | null) => formatCurrency(v) },
] as const;

export function WatchlistTable({
  items,
  onRemove,
  removing,
}: {
  items: WatchlistRow[];
  onRemove?: (symbol: string) => void;
  removing?: string | null;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-table-cell">
        <caption className="sr-only">
          Your watchlist, with the latest price and key ratios for each company.
        </caption>
        <thead>
          <tr className="border-b border-border text-left">
            <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
              Company
            </th>
            <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
              Day
            </th>
            {COLUMNS.map((column) => (
              <th
                key={column.key}
                scope="col"
                // Pinned explicitly -- see FinancialsTable.tsx's identical
                // fix: without it the header's name would absorb
                // MetricLabel's info-button aria-label too.
                aria-label={column.label}
                className="py-2 pr-4 text-right text-label uppercase text-text-secondary"
              >
                <span className="inline-flex justify-end">
                  <MetricLabel metric={column.key} label={column.label} />
                </span>
              </th>
            ))}
            {onRemove ? <th scope="col" className="sr-only">Actions</th> : null}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.symbol} className="border-b border-border/40 last:border-b-0">
              <th scope="row" className="py-3 pr-4 text-left font-normal">
                <Link
                  href={`/company/${item.symbol}`}
                  className="text-body text-text-primary underline decoration-border underline-offset-4 hover:decoration-accent"
                >
                  {item.name ?? item.symbol}
                </Link>
                <span className="block text-label uppercase text-text-secondary">
                  {item.symbol}
                  {item.sector ? ` · ${item.sector}` : ""}
                </span>
              </th>

              <td className="py-3 pr-4">
                {item.day_change_pct === null ? (
                  // Never a grey zero: unknown and unchanged must not look
                  // alike. Delta carries direction by arrow and label too,
                  // so colour is never the only cue.
                  <span className="text-text-secondary">—</span>
                ) : (
                  <Delta value={item.day_change_pct} />
                )}
              </td>

              {COLUMNS.map((column) => {
                const value = item[column.key];
                return (
                  <td
                    key={column.key}
                    className={[
                      "py-3 pr-4 text-right tabular-nums",
                      value === null ? "text-text-secondary" : "text-text-primary",
                    ].join(" ")}
                  >
                    {column.format(value)}
                  </td>
                );
              })}

              {onRemove ? (
                <td className="py-3 text-right">
                  <button
                    type="button"
                    onClick={() => onRemove(item.symbol)}
                    disabled={removing === item.symbol}
                    // Named for the specific company: "Remove" repeated
                    // down a column tells a screen-reader user nothing
                    // about which row they're on.
                    aria-label={`Remove ${item.name ?? item.symbol} from your watchlist`}
                    className="text-label uppercase text-text-secondary transition-colors hover:text-loss disabled:opacity-60"
                  >
                    {removing === item.symbol ? "Removing…" : "Remove"}
                  </button>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>

      {items.some((item) => !item.data_available) ? (
        <p className="pt-3 text-label text-text-secondary">
          Companies shown with em-dashes have no data in the latest snapshot
          yet. They stay on your list.
        </p>
      ) : null}
    </div>
  );
}
