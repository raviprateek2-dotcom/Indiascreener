"use client";

import { formatCurrency, formatDate, EM_DASH } from "@/lib/format";
import type { DividendRecord } from "@/lib/types";

export function DividendHistory({ records }: { records: DividendRecord[] }) {
  if (records.length === 0) return null;

  return (
    <section className="flex flex-col gap-4 pt-10" aria-labelledby="div-hist-heading">
      <h2
        id="div-hist-heading"
        className="font-display text-section-heading text-text-primary"
      >
        Dividend history
      </h2>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-table-cell">
          <caption className="sr-only">
            Per-share dividend payments ordered by ex-date, most recent first.
          </caption>
          <thead>
            <tr className="border-b border-border text-left">
              <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
                Ex-date
              </th>
              <th
                scope="col"
                className="py-2 pr-4 text-right text-label uppercase text-text-secondary"
              >
                Per share
              </th>
              <th scope="col" className="py-2 text-label uppercase text-text-secondary">
                Type
              </th>
            </tr>
          </thead>
          <tbody>
            {records.map((r, i) => (
              <tr key={i} className="border-b border-border/40 last:border-b-0">
                <td className="py-3 pr-4 tabular-nums text-text-secondary">
                  {formatDate(r.ex_date)}
                </td>
                <td className="py-3 pr-4 text-right tabular-nums text-text-primary">
                  {formatCurrency(r.amount_per_share)}
                </td>
                <td className="py-3 text-text-secondary">
                  {r.dividend_type ?? EM_DASH}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
