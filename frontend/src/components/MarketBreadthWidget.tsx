"use client";

import type { MarketBreadth } from "@/lib/types";

type MarketBreadthWidgetProps = {
  breadth: MarketBreadth;
};

export function MarketBreadthWidget({ breadth }: MarketBreadthWidgetProps) {
  const total = breadth.total_stocks || 500;
  const advPct = ((breadth.advances / total) * 100).toFixed(1);
  const decPct = ((breadth.declines / total) * 100).toFixed(1);

  // 52W Breakout ratio
  const total52W = (breadth.high_52wk_count || 0) + (breadth.low_52wk_count || 0);
  const high52WPct = total52W > 0 ? (((breadth.high_52wk_count || 0) / total52W) * 100).toFixed(1) : "50.0";

  // Sentiment color coding
  const sentimentColor =
    breadth.sentiment_label.includes("Bullish")
      ? "bg-gain/10 text-gain border-gain/30"
      : breadth.sentiment_label.includes("Bearish")
      ? "bg-loss/10 text-loss border-loss/30"
      : "bg-accent/15 text-accent border-accent/30";

  return (
    <div
      className="p-5 sm:p-6 rounded-2xl bg-surface border border-border shadow-sm flex flex-col gap-5"
      data-testid="market-breadth-widget"
    >
      {/* Header & Sentiment Regime */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-2.5 w-2.5 rounded-full bg-accent animate-pulse" />
          <h3 className="font-display text-sm sm:text-base font-bold text-text-primary uppercase tracking-wider">
            Live Market Breadth &amp; Sentiment Speedometer
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-text-secondary">Macro Sentiment:</span>
          <span
            className={`text-xs font-bold px-3 py-1 rounded-full border ${sentimentColor}`}
          >
            {breadth.sentiment_label}
          </span>
        </div>
      </div>

      {/* Advance / Decline Split Bar & Ratio */}
      <div className="flex flex-col gap-2 p-4 rounded-xl border border-border/60 bg-surface-muted/20">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono font-medium">
          <span className="text-gain font-bold">
            ▲ Advances: {breadth.advances} ({advPct}%)
          </span>
          <span className="text-text-primary font-bold px-2 py-0.5 rounded bg-surface border border-border">
            A/D Ratio: {breadth.advance_decline_ratio.toFixed(2)}
          </span>
          <span className="text-loss font-bold">
            ▼ Declines: {breadth.declines} ({decPct}%)
          </span>
        </div>
        <div className="h-3 w-full bg-surface-muted rounded-full overflow-hidden flex">
          <div
            className="h-full bg-gain transition-all duration-500"
            style={{ width: `${advPct}%` }}
          />
          <div
            className="h-full bg-loss transition-all duration-500"
            style={{ width: `${decPct}%` }}
          />
        </div>
      </div>

      {/* Moving Average Health & 52W Extremes Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
        <div className="p-3.5 rounded-xl bg-surface-muted/30 border border-border/70 text-center flex flex-col gap-1">
          <span className="text-xs text-text-secondary font-semibold">Above 20 EMA</span>
          <span className="text-base sm:text-lg font-bold font-mono text-text-primary">
            {breadth.pct_above_20_dma}%
          </span>
          <span className="text-[11px] text-text-secondary font-medium">Short-Term Momentum</span>
        </div>

        <div className="p-3.5 rounded-xl bg-surface-muted/30 border border-border/70 text-center flex flex-col gap-1">
          <span className="text-xs text-text-secondary font-semibold">Above 50 SMA</span>
          <span className="text-base sm:text-lg font-bold font-mono text-text-primary">
            {breadth.pct_above_50_dma}%
          </span>
          <span className="text-[11px] text-text-secondary font-medium">Medium-Term Trend</span>
        </div>

        <div className="p-3.5 rounded-xl bg-surface-muted/30 border border-border/70 text-center flex flex-col gap-1">
          <span className="text-xs text-text-secondary font-semibold">Above 200 SMA</span>
          <span className="text-base sm:text-lg font-bold font-mono text-text-primary">
            {breadth.pct_above_200_dma}%
          </span>
          <span className="text-[11px] text-text-secondary font-medium">Long-Term Structural</span>
        </div>

        <div className="p-3.5 rounded-xl bg-surface-muted/30 border border-border/70 text-center flex flex-col gap-1">
          <span className="text-xs text-text-secondary font-semibold">52W Extremes</span>
          <div className="text-base sm:text-lg font-bold font-mono mt-0.5">
            <span className="text-gain">{breadth.high_52wk_count}H</span>
            <span className="text-text-secondary mx-1">/</span>
            <span className="text-loss">{breadth.low_52wk_count}L</span>
          </div>
          <span className="text-[11px] text-text-secondary font-medium">
            {high52WPct}% Highs Dominance
          </span>
        </div>
      </div>
    </div>
  );
}
