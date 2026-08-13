/**
 * Top gainers and losers -- BUILD_PLAN.md Prompt 6.
 *
 * Uses the `Delta` primitive, so direction carries as colour, arrow and
 * an aria-label rather than colour alone -- the same guarantee as the
 * company page's day change, from the same component.
 *
 * Losers read worst-first (the backend orders them that way), which is
 * the ordering people expect from a "top losers" list and the opposite
 * of what a naive ascending sort produces.
 *
 * The counts are surfaced rather than hidden: if some constituents have
 * no computable change they appear in neither list, and a leaderboard
 * that silently ranks 94 of 100 is misleading in a way that costs
 * nothing to fix.
 */

import Link from "next/link";

import { Delta } from "./Delta";
import { formatCurrency } from "@/lib/format";
import { createStockSlug } from "@/lib/slugify";
import type { Mover } from "@/lib/types";

function MoverRow({ mover }: { mover: Mover }) {
  return (
    <li className="flex items-baseline justify-between gap-4 border-b border-border/40 py-2 last:border-b-0">
      <Link
        href={`/stocks/${createStockSlug(mover.symbol, mover.name)}`}
        className="min-w-0 flex-1 truncate text-body text-text-primary underline decoration-border underline-offset-4 transition-colors hover:decoration-accent"
      >
        {mover.name}
      </Link>
      <span className="shrink-0 text-table-cell tabular-nums text-text-secondary">
        {formatCurrency(mover.close)}
      </span>
      <span className="shrink-0 text-table-cell">
        <Delta value={mover.day_change_pct} />
      </span>
    </li>
  );
}

function Column({
  heading,
  movers,
  emptyText,
}: {
  heading: string;
  movers: Mover[];
  emptyText: string;
}) {
  return (
    <div className="flex flex-1 flex-col gap-2">
      <h3 className="text-label uppercase text-text-secondary">{heading}</h3>
      {movers.length === 0 ? (
        <p className="text-body text-text-secondary">{emptyText}</p>
      ) : (
        <ul className="flex flex-col">
          {movers.map((mover) => (
            <MoverRow key={mover.symbol} mover={mover} />
          ))}
        </ul>
      )}
    </div>
  );
}

export function MoversList({
  gainers,
  losers,
  rankedFrom,
  total,
}: {
  gainers: Mover[];
  losers: Mover[];
  rankedFrom: number;
  total: number;
}) {
  return (
    <section className="flex flex-col gap-5 pt-10" aria-labelledby="movers-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="movers-heading" className="font-display text-section-heading text-text-primary">
          Today&apos;s movers
        </h2>
        {rankedFrom < total ? (
          <span className="text-label uppercase text-text-secondary">
            ranked from {rankedFrom} of {total}
          </span>
        ) : null}
      </div>

      <div className="flex flex-col gap-8 sm:flex-row sm:gap-10">
        <Column
          heading="Gainers"
          movers={gainers}
          emptyText="No gainers could be ranked today."
        />
        <Column
          heading="Losers"
          movers={losers}
          emptyText="No losers could be ranked today."
        />
      </div>
    </section>
  );
}
