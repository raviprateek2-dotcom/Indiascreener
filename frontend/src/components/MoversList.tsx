"use client";

/**
 * Top gainers and losers across the NIFTY1000 universe.
 *
 * Includes:
 * - Cap-Tier badging (`L` for Large Cap, `M` for Mid Cap, `S` for Small Cap)
 * - Interactive Cap-tier filter tabs
 * - Delta indicators and formatted prices
 */

import Link from "next/link";
import { useState } from "react";

import { Delta } from "./Delta";
import { Card } from "./Card";
import { Badge } from "./Badge";
import { CompanyLogo } from "./CompanyLogo";
import { formatCurrency } from "@/lib/format";
import { createStockSlug } from "@/lib/slugify";
import type { Mover } from "@/lib/types";

function CapTierBadge({ capTier }: { capTier?: string }) {
  if (!capTier) return null;
  const isLarge = capTier.toLowerCase().includes("large");
  const isMid = capTier.toLowerCase().includes("mid");

  const variant = isLarge ? "large-cap" : isMid ? "mid-cap" : "small-cap";
  const letter = isLarge ? "L" : isMid ? "M" : "S";

  return (
    <Badge variant={variant} size="sm" className="w-4 h-4 p-0 justify-center font-mono">
      {letter}
    </Badge>
  );
}

function MoverSparkline({ changePct }: { changePct: number }) {
  const isPositive = changePct >= 0;
  // 5-point normalized intraday momentum curve
  const points = isPositive
    ? "2,16 15,13 28,14 42,8 54,3"
    : "2,4 15,7 28,8 42,13 54,17";
  const strokeColor = isPositive ? "rgb(var(--color-gain))" : "rgb(var(--color-loss))";

  return (
    <svg
      viewBox="0 0 56 20"
      className="w-12 sm:w-14 h-4 sm:h-5 shrink-0 select-none hidden xs:block"
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
      <circle
        cx={54}
        cy={isPositive ? 3 : 17}
        r="2"
        fill={strokeColor}
      />
    </svg>
  );
}

function MoverRow({ mover }: { mover: Mover }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5 px-2.5 rounded-lg transition-colors hover:bg-elevated/40 group">
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <CompanyLogo symbol={mover.symbol} name={mover.name} size={24} />
        <CapTierBadge capTier={mover.cap_tier} />
        <Link
          href={`/stocks/${createStockSlug(mover.symbol, mover.name)}`}
          className="min-w-0 truncate text-sm font-medium text-text-primary underline decoration-border underline-offset-4 transition-colors group-hover:decoration-accent outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
        >
          {mover.name}
        </Link>
        <span className="text-xs text-text-secondary/70 font-mono hidden sm:inline">
          {mover.symbol}
        </span>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <MoverSparkline changePct={mover.day_change_pct} />
        <span className="shrink-0 text-xs font-mono font-medium tabular-nums text-text-secondary">
          {formatCurrency(mover.close)}
        </span>
        <span className="shrink-0 text-xs font-semibold">
          <Delta value={mover.day_change_pct} />
        </span>
      </div>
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
    <Card variant="default" padding="sm" className="flex flex-1 flex-col gap-2">
      <div className="flex items-center justify-between pb-2 border-b border-border/60">
        <h3 className={`text-xs font-bold uppercase tracking-wider ${accentColor}`}>
          {heading}
        </h3>
        <span className="text-[10px] text-text-secondary/70 font-mono">
          Top {movers.length}
        </span>
      </div>
      {movers.length === 0 ? (
        <p className="text-xs text-text-secondary py-6 text-center">{emptyText}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border/20">
          {movers.map((mover) => (
            <MoverRow key={mover.symbol} mover={mover} />
          ))}
        </ul>
      )}
    </Card>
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
    <section
      className="flex flex-col gap-4 pt-8"
      aria-labelledby="movers-heading"
      data-testid="movers-list-section"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/40 pb-3">
        <div>
          <h2
            id="movers-heading"
            className="font-display text-xl sm:text-2xl font-bold text-text-primary"
          >
            Market Movers
          </h2>
          <p className="text-xs text-text-secondary mt-0.5">
            Top daily percentage price movers badged by market cap tier.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {rankedFrom < total ? (
            <span className="text-xs text-text-secondary/70">
              ranked from {rankedFrom} of {total}
            </span>
          ) : null}

          {/* Tier Switcher */}
          <div className="flex items-center gap-1 bg-base p-1 rounded-lg border border-border/60">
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
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all press-scale ${
                  selectedTier === t.key
                    ? "bg-accent text-accent-contrast shadow-xs font-bold"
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
          accentColor="text-gain"
        />
        <Column
          heading="Top Losers"
          movers={filteredLosers}
          emptyText={
            selectedTier === "ALL"
              ? "No losers could be ranked today."
              : "No losers match the selected tier today."
          }
          accentColor="text-loss"
        />
      </div>
    </section>
  );
}
