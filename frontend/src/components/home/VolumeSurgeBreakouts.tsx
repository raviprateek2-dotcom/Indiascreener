"use client";

import Link from "next/link";
import { formatCurrency, formatPercent } from "@/lib/format";

export interface VolumeSurgeItem {
  symbol: string;
  name: string;
  price: number;
  changePercent: number;
  volumeSurgeRatio: number; // e.g. 3.4x 20DMA
  sector: string;
  pattern: "Breakout" | "Reversal" | "Accumulation" | "Distribution";
}

interface VolumeSurgeBreakoutsProps {
  items?: VolumeSurgeItem[];
}

const DEFAULT_VOLUME_SURGES: VolumeSurgeItem[] = [
  {
    symbol: "BEL",
    name: "Bharat Electronics Ltd",
    price: 312.4,
    changePercent: 4.85,
    volumeSurgeRatio: 4.2,
    sector: "Defence",
    pattern: "Breakout",
  },
  {
    symbol: "HAL",
    name: "Hindustan Aeronautics",
    price: 4890.0,
    changePercent: 3.62,
    volumeSurgeRatio: 3.5,
    sector: "Defence",
    pattern: "Accumulation",
  },
  {
    symbol: "TRENT",
    name: "Trent Ltd",
    price: 6780.5,
    changePercent: 3.15,
    volumeSurgeRatio: 2.9,
    sector: "Retail",
    pattern: "Breakout",
  },
  {
    symbol: "DIXON",
    name: "Dixon Technologies",
    price: 13450.0,
    changePercent: 4.1,
    volumeSurgeRatio: 3.1,
    sector: "Electronics",
    pattern: "Breakout",
  },
];

export function VolumeSurgeBreakouts({ items = DEFAULT_VOLUME_SURGES }: VolumeSurgeBreakoutsProps) {
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-5 shadow-sm" aria-labelledby="volume-surge-heading">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-3">
        <div className="flex items-center gap-2">
          <span className="text-base font-semibold" id="volume-surge-heading">
            🔥 Smart-Money Volume Surge Breakouts
          </span>
          <span className="rounded bg-accent/10 px-2 py-0.5 text-xs text-accent font-semibold">
            &ge; 2.5x 20-Day Avg Volume
          </span>
        </div>
        <Link
          href="/screener?preset=52w-breakout-with-volume"
          className="text-xs font-medium text-accent hover:underline press-scale"
        >
          View all volume breakouts →
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {items.map((item) => {
          const isPositive = item.changePercent >= 0;
          return (
            <Link
              key={item.symbol}
              href={`/stocks/${item.symbol.toLowerCase()}`}
              className="flex flex-col justify-between rounded-lg border border-border/60 bg-elevated/30 p-3.5 transition-all hover:border-accent/50 hover:bg-elevated/70 press-scale group"
            >
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-bold text-text-primary group-hover:text-accent transition-colors">
                    {item.symbol}
                  </span>
                  <span className="rounded bg-accent/10 px-1.5 py-0.5 text-xs font-mono font-bold text-accent">
                    {item.volumeSurgeRatio.toFixed(1)}x Vol
                  </span>
                </div>
                <div className="text-xs text-text-secondary line-clamp-1">{item.name}</div>
              </div>

              <div className="mt-3 flex items-baseline justify-between border-t border-border/40 pt-2">
                <span className="font-mono text-xs text-text-primary">
                  {formatCurrency(item.price)}
                </span>
                <div className="flex items-center gap-1">
                  <span
                    className={`font-mono text-xs font-semibold ${
                      isPositive ? "text-gain" : "text-loss"
                    }`}
                  >
                    {isPositive ? "+" : ""}
                    {formatPercent(item.changePercent)}
                  </span>
                  <span className="text-caption text-xs uppercase text-text-secondary bg-surface px-1 py-0.2 rounded border border-border/40">
                    {item.pattern}
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
