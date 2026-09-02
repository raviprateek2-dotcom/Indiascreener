"use client";

/**
 * The watchlist at a glance -- Tabular comparison with full keyboard accessibility.
 */

import Link from "next/link";

import { Delta } from "./Delta";
import { MetricLabel } from "./MetricLabel";
import { Card } from "./Card";
import { CompanyLogo } from "./CompanyLogo";
import {
  formatCurrency,
  formatIndianCurrencyScaled,
  formatPercent,
  formatRatio,
} from "@/lib/format";
import type { WatchlistRow } from "@/lib/types";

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
    <div className="flex flex-col gap-2">
      <Card variant="default" padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-table-cell text-sm">
            <caption className="sr-only">
              Your watchlist, with the latest price and key ratios for each company.
            </caption>
            <thead className="bg-elevated/60 border-b border-border text-left">
              <tr>
                <th scope="col" className="py-3 px-4 text-label uppercase text-text-secondary">
                  Company
                </th>
                <th scope="col" className="py-3 px-4 text-label uppercase text-text-secondary">
                  Day
                </th>
                {COLUMNS.map((column) => (
                  <th
                    key={column.key}
                    scope="col"
                    aria-label={column.label}
                    className="py-3 px-4 text-right text-label uppercase text-text-secondary"
                  >
                    <span className="inline-flex justify-end">
                      <MetricLabel metric={column.key} label={column.label} />
                    </span>
                  </th>
                ))}
                {onRemove ? <th scope="col" className="py-3 px-4 sr-only">Actions</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {items.map((item) => (
                <tr
                  key={item.symbol}
                  className="transition-colors hover:bg-elevated/30 group"
                >
                  <th scope="row" className="py-3 px-4 text-left font-normal">
                    <div className="flex items-center gap-3">
                      <CompanyLogo symbol={item.symbol} name={item.name ?? item.symbol} size={28} />
                      <div className="flex flex-col min-w-0">
                        <Link
                          href={`/stocks/${item.symbol}`}
                          className="text-body font-medium text-text-primary underline decoration-border underline-offset-4 transition-colors hover:decoration-accent outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm truncate"
                        >
                          {item.name ?? item.symbol}
                        </Link>
                        <span className="block text-label uppercase text-text-secondary truncate">
                          {item.symbol}
                          {item.sector ? ` · ${item.sector}` : ""}
                        </span>
                      </div>
                    </div>
                  </th>

                  <td className="py-3 px-4">
                    {item.day_change_pct === null ? (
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
                          "py-3 px-4 text-right tabular-nums font-mono",
                          value === null ? "text-text-secondary" : "text-text-primary",
                        ].join(" ")}
                      >
                        {column.format(value)}
                      </td>
                    );
                  })}

                  {onRemove ? (
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onRemove(item.symbol)}
                        disabled={removing === item.symbol}
                        aria-label={`Remove ${item.name ?? item.symbol} from your watchlist`}
                        className="text-label uppercase text-text-secondary transition-colors hover:text-loss disabled:opacity-60 min-h-[44px] min-w-[44px] inline-flex items-center justify-end press-scale"
                      >
                        {removing === item.symbol ? "Removing…" : "Remove"}
                      </button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {items.some((item) => !item.data_available) ? (
        <p className="px-1 text-label text-text-secondary">
          Companies shown with em-dashes have no data in the latest snapshot
          yet. They stay on your list.
        </p>
      ) : null}
    </div>
  );
}
