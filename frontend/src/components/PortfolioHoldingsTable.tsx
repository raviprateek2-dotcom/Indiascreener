"use client";

/**
 * Current open positions -- BUILD_PLAN.md Prompt 10.
 *
 * Every row is a FIFO-derived lot (app/services/portfolio.py::match_fifo),
 * not a stored row -- there's nothing to edit here directly, only
 * transactions (see RecordTransactionForm / TransactionsList). A symbol
 * with `price_available: false` still gets a row, with em-dashes for
 * every price-derived figure: the position is real even when today's
 * price isn't known yet, and dropping the row or showing a zero would
 * both misstate it.
 */

import Link from "next/link";

import { Delta } from "./Delta";
import { formatCurrency, formatPercent, formatRatio } from "@/lib/format";
import type { Holding, UnmatchedSell } from "@/lib/types";

export function PortfolioHoldingsTable({
  holdings,
  unmatchedSells,
}: {
  holdings: Holding[];
  unmatchedSells: UnmatchedSell[];
}) {
  return (
    <div className="flex flex-col gap-3">
      {unmatchedSells.length > 0 ? (
        <p
          role="alert"
          className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
        >
          {unmatchedSells.length === 1 ? "A sell" : `${unmatchedSells.length} sells`} in
          your transaction history {unmatchedSells.length === 1 ? "doesn't" : "don't"}{" "}
          match against enough buy quantity on record
          {": "}
          {unmatchedSells
            .map((u) => `${u.symbol} (${u.unmatched_quantity} unmatched, sold ${u.sell_date})`)
            .join(", ")}
          . Check for a missing buy transaction, or a transaction entered
          out of order.
        </p>
      ) : null}

      {holdings.length === 0 ? (
        <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
          No open positions yet. Record a transaction below, or import a
          CSV of your existing portfolio.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-table-cell">
            <caption className="sr-only">
              Your current holdings, computed FIFO from your transaction
              history, priced against the latest available close.
            </caption>
            <thead>
              <tr className="border-b border-border text-left">
                <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
                  Company
                </th>
                <th
                  scope="col"
                  className="py-2 pr-4 text-right text-label uppercase text-text-secondary"
                >
                  Qty
                </th>
                <th
                  scope="col"
                  className="py-2 pr-4 text-right text-label uppercase text-text-secondary"
                >
                  Avg cost
                </th>
                <th
                  scope="col"
                  className="py-2 pr-4 text-right text-label uppercase text-text-secondary"
                >
                  Cost
                </th>
                <th
                  scope="col"
                  className="py-2 pr-4 text-right text-label uppercase text-text-secondary"
                >
                  LTP
                </th>
                <th
                  scope="col"
                  className="py-2 pr-4 text-right text-label uppercase text-text-secondary"
                >
                  Market value
                </th>
                <th
                  scope="col"
                  className="py-2 text-right text-label uppercase text-text-secondary"
                >
                  Unrealized P&amp;L
                </th>
              </tr>
            </thead>
            <tbody>
              {holdings.map((holding) => (
                <tr key={holding.symbol} className="border-b border-border/40 last:border-b-0">
                  <th scope="row" className="py-3 pr-4 text-left font-normal">
                    <Link
                      href={`/stocks/${holding.symbol}`}
                      className="text-body text-text-primary underline decoration-border underline-offset-4 hover:decoration-accent"
                    >
                      {holding.symbol}
                    </Link>
                    {!holding.price_available ? (
                      <span className="block text-label uppercase text-text-secondary">
                        No live price
                      </span>
                    ) : null}
                  </th>
                  <td className="py-3 pr-4 text-right tabular-nums text-text-primary">
                    {formatRatio(holding.quantity, 4)}
                  </td>
                  <td className="py-3 pr-4 text-right tabular-nums text-text-primary">
                    {formatCurrency(holding.avg_cost)}
                  </td>
                  <td className="py-3 pr-4 text-right tabular-nums text-text-primary">
                    {formatCurrency(holding.cost_value)}
                  </td>
                  <td
                    className={[
                      "py-3 pr-4 text-right tabular-nums",
                      holding.current_price === null ? "text-text-secondary" : "text-text-primary",
                    ].join(" ")}
                  >
                    {formatCurrency(holding.current_price)}
                  </td>
                  <td
                    className={[
                      "py-3 pr-4 text-right tabular-nums",
                      holding.market_value === null ? "text-text-secondary" : "text-text-primary",
                    ].join(" ")}
                  >
                    {formatCurrency(holding.market_value)}
                  </td>
                  <td className="py-3 text-right">
                    {holding.unrealized_pnl === null ? (
                      <span className="text-text-secondary">—</span>
                    ) : (
                      <div className="flex flex-col items-end">
                        <Delta value={holding.unrealized_pnl} format="absolute" decimals={2} />
                        <span className="text-label text-text-secondary">
                          {formatPercent(holding.unrealized_pnl_pct, 1)}
                        </span>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
