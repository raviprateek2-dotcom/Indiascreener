"use client";

import type { MarketBreadth } from "@/lib/types";

type MarketBreadthWidgetProps = {
  breadth: MarketBreadth;
};

export function MarketBreadthWidget({ breadth }: MarketBreadthWidgetProps) {
  const total = breadth.total_stocks || 500;
  const advPct = ((breadth.advances / total) * 100).toFixed(1);
  const decPct = ((breadth.declines / total) * 100).toFixed(1);

  // Sentiment color coding
  const sentimentColor =
    breadth.sentiment_label.includes("Bullish")
      ? "bg-emerald-950/50 text-emerald-400 border-emerald-700/50"
      : breadth.sentiment_label.includes("Bearish")
      ? "bg-rose-950/50 text-rose-400 border-rose-700/50"
      : "bg-amber-950/50 text-amber-400 border-amber-700/50";

  return (
    <div
      className="p-4 rounded-xl bg-surface-elevated/70 border border-border/80 shadow-xs"
      data-testid="market-breadth-widget"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-brand animate-pulse" />
          <h3 className="text-sm font-bold text-text-primary uppercase tracking-wider">
            Nifty 500 Market Breadth & Sentiment
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-text-secondary">Regime:</span>
          <span
            className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${sentimentColor}`}
          >
            {breadth.sentiment_label}
          </span>
        </div>
      </div>

      {/* Advance / Decline Split Bar */}
      <div className="space-y-1.5 mb-4">
        <div className="flex justify-between text-xs font-mono font-medium">
          <span className="text-emerald-400">
            Advances: {breadth.advances} ({advPct}%)
          </span>
          <span className="text-text-muted">A/D Ratio: {breadth.advance_decline_ratio}</span>
          <span className="text-rose-400">
            Declines: {breadth.declines} ({decPct}%)
          </span>
        </div>
        <div className="h-2.5 w-full bg-surface-subtle rounded-full overflow-hidden flex">
          <div
            className="h-full bg-emerald-500 transition-all duration-500"
            style={{ width: `${advPct}%` }}
          />
          <div
            className="h-full bg-rose-500 transition-all duration-500"
            style={{ width: `${decPct}%` }}
          />
        </div>
      </div>

      {/* Moving Average Health Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-border/50">
        <div className="p-2 rounded-lg bg-surface-subtle/50 text-center">
          <div className="text-[11px] text-text-secondary font-medium">Above 20 EMA</div>
          <div className="text-sm font-bold font-mono text-text-primary mt-0.5">
            {breadth.pct_above_20_dma}%
          </div>
          <div className="text-[10px] text-text-muted">Short-term</div>
        </div>

        <div className="p-2 rounded-lg bg-surface-subtle/50 text-center">
          <div className="text-[11px] text-text-secondary font-medium">Above 50 SMA</div>
          <div className="text-sm font-bold font-mono text-text-primary mt-0.5">
            {breadth.pct_above_50_dma}%
          </div>
          <div className="text-[10px] text-text-muted">Medium-term</div>
        </div>

        <div className="p-2 rounded-lg bg-surface-subtle/50 text-center">
          <div className="text-[11px] text-text-secondary font-medium">Above 200 SMA</div>
          <div className="text-sm font-bold font-mono text-text-primary mt-0.5">
            {breadth.pct_above_200_dma}%
          </div>
          <div className="text-[10px] text-text-muted">Long-term Trend</div>
        </div>

        <div className="p-2 rounded-lg bg-surface-subtle/50 text-center">
          <div className="text-[11px] text-text-secondary font-medium">52W Extremes</div>
          <div className="text-sm font-bold font-mono text-text-primary mt-0.5">
            <span className="text-emerald-400">{breadth.high_52wk_count}H</span>
            {" / "}
            <span className="text-rose-400">{breadth.low_52wk_count}L</span>
          </div>
          <div className="text-[10px] text-text-muted">Highs vs Lows</div>
        </div>
      </div>
    </div>
  );
}
