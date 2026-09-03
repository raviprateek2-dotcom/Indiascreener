"use client";

import React, { useEffect, useState } from "react";
import { ArrowUpRight, ArrowDownRight, Star } from "lucide-react";
import { formatCurrency, formatPercent } from "@/lib/format";
import { triggerHaptic } from "@/lib/haptics";

interface StickyMobileTickerProps {
  symbol: string;
  companyName: string;
  currentPrice: number | null;
  changePercent: number;
  fairValue?: number | null;
  onWatchlistToggle?: () => void;
  isWatchlisted?: boolean;
}

/**
 * Mobile Sticky Morphing Ticker Pill.
 *
 * Smoothly appears when scrolling past the main company header on mobile viewports.
 * Gives immediate price awareness, valuation context, and 1-tap watchlist action.
 */
export function StickyMobileTicker({
  symbol,
  companyName,
  currentPrice,
  changePercent,
  fairValue,
  onWatchlistToggle,
  isWatchlisted = false,
}: StickyMobileTickerProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY || document.documentElement.scrollTop;
      setVisible(scrollY > 220);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  if (!visible) return null;

  const isPositive = changePercent >= 0;

  const handleWatchlistClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    triggerHaptic("light");
    onWatchlistToggle?.();
  };

  const scrollToTop = () => {
    triggerHaptic("selection");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <aside
      aria-label="Sticky stock price summary"
      className="fixed top-12 left-0 right-0 z-30 flex items-center justify-center px-3 py-1.5 pointer-events-none lg:hidden animate-fade-in"
    >
      <div
        onClick={scrollToTop}
        className="pointer-events-auto flex items-center justify-between gap-3 w-full max-w-md px-3.5 py-2 rounded-full bg-surface/90 dark:bg-surface/95 backdrop-blur-md border border-border/80 shadow-lg shadow-black/20 press-scale cursor-pointer"
      >
        {/* Symbol & Name */}
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono font-black text-xs text-text-primary uppercase tracking-tight">
            {symbol}
          </span>
          <span className="text-[11px] text-text-muted truncate max-w-[100px] hidden xs:inline">
            {companyName}
          </span>
        </div>

        {/* Live Price & Delta */}
        <div className="flex items-center gap-2 tabular-nums">
          <span className="font-sans font-bold text-xs text-text-primary">
            {formatCurrency(currentPrice)}
          </span>
          <span
            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold ${
              isPositive
                ? "bg-gain/15 text-gain"
                : "bg-loss/15 text-loss"
            }`}
          >
            {isPositive ? (
              <ArrowUpRight className="w-2.5 h-2.5" />
            ) : (
              <ArrowDownRight className="w-2.5 h-2.5" />
            )}
            {formatPercent(Math.abs(changePercent))}
          </span>
        </div>

        {/* Fair Value / Watchlist */}
        <div className="flex items-center gap-1.5 shrink-0">
          {fairValue != null && currentPrice != null && (
            <span
              className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                currentPrice < fairValue
                  ? "bg-gain/10 text-gain font-semibold"
                  : "bg-accent/10 text-accent font-semibold"
              }`}
            >
              {currentPrice < fairValue ? "UNDERVALUED" : "FAIR"}
            </span>
          )}

          {onWatchlistToggle && (
            <button
              type="button"
              onClick={handleWatchlistClick}
              aria-label={isWatchlisted ? `Remove ${symbol} from watchlist` : `Add ${symbol} to watchlist`}
              className={`p-1.5 rounded-full transition-colors ${
                isWatchlisted
                  ? "text-accent bg-accent/10"
                  : "text-text-muted hover:text-text-primary"
              }`}
            >
              <Star
                className="w-3.5 h-3.5"
                fill={isWatchlisted ? "currentColor" : "none"}
              />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
