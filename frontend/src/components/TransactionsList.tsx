"use client";

/**
 * The raw transaction ledger -- BUILD_PLAN.md Prompt 10. Every figure
 * shown elsewhere on the portfolio page (holdings, XIRR, capital gains)
 * is derived from exactly these rows, so this list is the one place a
 * mistaken entry can actually be corrected -- by deleting it and adding
 * the right one, not by editing a derived number directly.
 */

import { formatCurrency, formatDate, formatRatio } from "@/lib/format";
import type { Transaction } from "@/lib/types";

export function TransactionsList({
  transactions,
  onDelete,
  deleting,
}: {
  transactions: Transaction[];
  onDelete: (id: string) => void;
  deleting: string | null;
}) {
  if (transactions.length === 0) {
    return (
      <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
        No transactions recorded yet.
      </p>
    );
  }

  // Most recent first -- what someone just added is what they want to
  // confirm landed correctly.
  const sorted = [...transactions].sort((a, b) =>
    b.transaction_date.localeCompare(a.transaction_date),
  );

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-table-cell">
        <caption className="sr-only">Every transaction in your portfolio ledger.</caption>
        <thead>
          <tr className="border-b border-border text-left">
            <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
              Date
            </th>
            <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
              Company
            </th>
            <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
              Type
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
              Price
            </th>
            <th
              scope="col"
              className="py-2 pr-4 text-right text-label uppercase text-text-secondary"
            >
              Fees
            </th>
            <th scope="col" className="py-2 text-right text-label uppercase text-text-secondary">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((txn) => (
            <tr key={txn.id} className="border-b border-border/40 last:border-b-0">
              <td className="py-3 pr-4 tabular-nums text-text-primary">
                {formatDate(txn.transaction_date)}
              </td>
              <td className="py-3 pr-4 text-text-primary">{txn.symbol}</td>
              <td
                className={[
                  "py-3 pr-4 capitalize",
                  txn.transaction_type === "buy" ? "text-gain" : "text-loss",
                ].join(" ")}
              >
                {txn.transaction_type}
              </td>
              <td className="py-3 pr-4 text-right tabular-nums text-text-primary">
                {formatRatio(txn.quantity, 4)}
              </td>
              <td className="py-3 pr-4 text-right tabular-nums text-text-primary">
                {formatCurrency(txn.price)}
              </td>
              <td className="py-3 pr-4 text-right tabular-nums text-text-secondary">
                {txn.fees === null ? "—" : formatCurrency(txn.fees)}
              </td>
              <td className="py-3 text-right">
                <button
                  type="button"
                  onClick={() => onDelete(txn.id)}
                  disabled={deleting === txn.id}
                  aria-label={`Delete ${txn.transaction_type} of ${txn.quantity} ${txn.symbol} on ${txn.transaction_date}`}
                  className="text-label uppercase text-text-secondary transition-colors hover:text-loss disabled:opacity-60"
                >
                  {deleting === txn.id ? "Deleting…" : "Delete"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
