"use client";

/**
 * Top gainers and losers across the Nifty 500 universe.
 *
 * Includes:
 * - Cap-Tier badging (`L` for Large Cap, `M` for Mid Cap, `S` for Small Cap)
 * - Interactive Cap-tier filter tabs
 * - Delta indicators and formatted prices
 */

import Link from "next/link";
import { useState } from "react";

import { Delta } from "./Delta";
import { formatCurrency } from "@/lib/format";
import { createStockSlug } from "@/lib/slugify";
import type { Mover } from "@/lib/types";

function CapTierBadge({ capTier }: { capTier?: string }) {
  if (!capTier) return null;
  const isLarge = capTier.toLowerCase().includes("large");
  const isMid = capTier.toLowerCase().includes("mid");

  const badgeStyle = isLarge
    ? "bg-indigo-950/70 text-indigo-300 border-indigo-700/40"
    : isMid
    ? "bg-teal-950/70 text-teal-300 border-teal-700/40"
    : "bg-amber-950/70 text-amber-300 border-amber-700/40";

  const letter = isLarge ? "L" : isMid ? "M" : "S";

  return (
    <span
      title={capTier}
      className={`shrink-0 inline-flex items-center justify-center w-4 h-4 rounded text-[9px] font-bold font-mono border ${badgeStyle}`}
    >
      {letter}
    </span>
  );
}

function MoverRow({ mover }: { mover: Mover }) {
  return (
    <li className="flex items-center justify-between gap-3 border-b border-border/40 py-2.5 last:border-b-0 group hover:bg-surface-elevated/40 px-2 rounded-lg transition-colors">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <CapTierBadge capTier={mover.cap_tier} />
        <Link
          href={`/stocks/${createStockSlug(mover.symbol, mover.name)}`}
          className="min-w-0 truncate text-sm font-medium text-text-primary underline decoration-border underline-offset-4 transition-colors group-hover:decoration-brand"
        >
          {mover.name}
        </Link>
        <span className="text-xs text-text-muted font-mono hidden sm:inline">
          {mover.symbol}
        </span>
      </div>
      <span className="shrink-0 text-xs font-mono font-medium tabular-nums text-text-secondary">
        {formatCurrency(mover.close)}
      </span>
      <span className="shrink-0 text-xs font-semibold">
        <Delta value={mover.day_change_pct} />
      </span>
    </li>
  );
}

function Column({
  heading,
  movers,
  emptyText,
  accentColor,
}: {
  heading: string;
  movers: Mover[];
  emptyText: string;
  accentColor: string;
}) {
  return (
    <div className="flex flex-1 flex-col gap-2 p-3.5 rounded-xl bg-surface-elevated/50 border border-border/70 shadow-xs">
      <div className="flex items-center justify-between pb-2 border-b border-border/60">
        <h3 className={`text-xs font-bold uppercase tracking-wider ${accentColor}`}>
          {heading}
        </h3>
        <span className="text-[10px] text-text-muted font-mono">Top {movers.length}</span>
      </div>
      {movers.length === 0 ? (
        <p className="text-xs text-text-secondary py-4 text-center">{emptyText}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border/20">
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
  const [selectedTier, setSelectedTier] = useState<string>("ALL");

  const filterMovers = (list: Mover[]) => {
    if (selectedTier === "ALL") return list;
    return list.filter((m) => m.cap_tier?.toUpperCase() === selectedTier);
  };

  const filteredGainers = filterMovers(gainers);
  const filteredLosers = filterMovers(losers);

  return (
    <section className="flex flex-col gap-4 pt-10" aria-labelledby="movers-heading" data-testid="movers-list-section">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="movers-heading" className="font-display text-section-heading text-text-primary">
            Nifty 500 Market Movers
          </h2>
          <p className="text-xs text-text-secondary mt-0.5">
            Top daily percentage price movers badged by market cap tier.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {rankedFrom < total ? (
            <span className="text-xs text-text-muted">
              ranked from {rankedFrom} of {total}
            </span>
          ) : null}

          {/* Tier Switcher */}
          <div className="flex items-center gap-1 bg-surface-subtle p-1 rounded-lg border border-border/60">
            {[
              { key: "ALL", label: "All 500" },
              { key: "LARGE CAP", label: "Large" },
              { key: "MID CAP", label: "Mid" },
              { key: "SMALL CAP", label: "Small" },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setSelectedTier(t.key)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all ${
                  selectedTier === t.key
                    ? "bg-surface-elevated text-text-primary shadow-xs font-semibold"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Column
          heading="Top Gainers"
          movers={filteredGainers}
          emptyText={
            selectedTier === "ALL"
              ? "No gainers could be ranked today."
              : "No gainers match the selected tier today."
          }
          accentColor="text-emerald-400"
        />
        <Column
          heading="Top Losers"
          movers={filteredLosers}
          emptyText={
            selectedTier === "ALL"
              ? "No losers could be ranked today."
              : "No losers match the selected tier today."
          }
          accentColor="text-rose-400"
        />
      </div>
    </section>
  );
}
