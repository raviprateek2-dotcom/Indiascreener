"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useWorkspaceTabs } from "./workspace/WorkspaceTabsContext";

const TRENDING_STOCKS = [
  { symbol: "TCS", name: "Tata Consultancy Services", href: "/stocks/tcs" },
  { symbol: "RELIANCE", name: "Reliance Industries", href: "/stocks/reliance" },
  { symbol: "HDFCBANK", name: "HDFC Bank", href: "/stocks/hdfcbank" },
  { symbol: "INFY", name: "Infosys Ltd", href: "/stocks/infy" },
  { symbol: "TATAMOTORS", name: "Tata Motors", href: "/stocks/tatamotors" },
  { symbol: "ICICIBANK", name: "ICICI Bank", href: "/stocks/icicibank" },
];

const POPULAR_SCREENS = [
  { label: "High ROCE Compounders", href: "/screens/high-roce-compounders", type: "screen" },
  { label: "Debt-Free Growth", href: "/screens/debt-free-growth", type: "screen" },
  { label: "Piotroski ≥ 8", href: "/screens/piotroski-high-score", type: "screen" },
  { label: "DuPont 5-Stage", href: "/learn/dupont-analysis-5-stage", type: "learn" },
];

export function HeroSearch({
  size = "lg",
  showChips = true,
}: {
  size?: "md" | "lg";
  showChips?: boolean;
} = {}) {
  const router = useRouter();
  const { openTab } = useWorkspaceTabs();
  const containerRef = useRef<HTMLDivElement>(null);
  const [isMac, setIsMac] = useState(false);

  useEffect(() => {
    setIsMac(typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/i.test(navigator.platform));
  }, []);

  const handleOpenSearch = (initialQuery?: string) => {
    document.dispatchEvent(
      new CustomEvent("open-command-palette", {
        detail: initialQuery ? { query: initialQuery } : undefined,
      })
    );
  };

  const handleQuickNavigate = (
    e: React.MouseEvent,
    href: string,
    title: string,
    symbol?: string
  ) => {
    e.preventDefault();
    openTab({
      href,
      title,
      symbol,
      iconType: href.startsWith("/stocks/") ? "stock" : "screen",
    });
  };

  return (
    <div
      ref={containerRef}
      id="hero-search-container"
      className="flex w-full flex-col items-center gap-3.5 max-w-2xl mx-auto"
      data-testid="hero-search-container"
    >
      {/* Big Search Bar Surface */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => handleOpenSearch()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleOpenSearch();
          }
        }}
        aria-label="Search 1,000+ Indian stocks, screens, sectors, super investors, and mutual funds"
        className={[
          "group relative flex w-full items-center gap-3.5 rounded-2xl border border-border/80 bg-surface/90 px-4 sm:px-5 py-3.5 sm:py-4 text-left shadow-lg backdrop-blur-md transition-all duration-200 cursor-pointer",
          "hover:border-accent/60 hover:bg-surface hover:shadow-xl focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none",
          size === "lg" ? "min-h-[52px]" : "min-h-[46px]",
        ].join(" ")}
      >
        {/* Glowing Left Search Icon */}
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-muted/90 border border-border/50 text-text-secondary transition-colors group-hover:border-accent/40 group-hover:text-accent">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
            className="h-4 w-4 sm:h-5 sm:w-5"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Z"
              clipRule="evenodd"
            />
          </svg>
        </div>

        {/* Search Placeholder Text */}
        <div className="flex flex-1 flex-col justify-center overflow-hidden">
          <span className="truncate text-sm sm:text-base font-medium text-text-secondary group-hover:text-text-primary transition-colors">
            Search 1,000+ Indian stocks, screens, sectors, funds…
          </span>
          <span className="text-[11px] text-text-secondary/70 hidden sm:block">
            e.g. TCS, Reliance, High ROCE, Piotroski, Radhakishan Damani
          </span>
        </div>

        {/* Hotkey Badges */}
        <div className="hidden sm:flex items-center gap-1.5 shrink-0">
          <kbd className="inline-flex items-center justify-center rounded-md border border-border bg-elevated px-2 py-1 font-mono text-[11px] font-semibold text-text-secondary shadow-xs">
            {isMac ? "⌘K" : "Ctrl+K"}
          </kbd>
          <span className="text-[10px] text-text-secondary">or</span>
          <kbd className="inline-flex items-center justify-center rounded-md border border-border bg-elevated px-1.5 py-1 font-mono text-[11px] font-semibold text-text-secondary shadow-xs">
            /
          </kbd>
        </div>
      </div>

      {/* Quick Search Trending Chips */}
      {showChips && (
        <div className="flex w-full flex-wrap items-center justify-center gap-1.5 sm:gap-2 pt-1 text-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary mr-1 hidden sm:inline">
            Trending:
          </span>
          {TRENDING_STOCKS.map((stock) => (
            <Link
              key={stock.symbol}
              href={stock.href}
              onClick={(e) => handleQuickNavigate(e, stock.href, stock.name, stock.symbol)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border/80 bg-surface/70 text-text-secondary hover:text-text-primary hover:border-accent/40 hover:bg-elevated transition-colors text-[11px] font-semibold press-scale"
            >
              <span className="text-accent font-bold">{stock.symbol}</span>
            </Link>
          ))}
          {POPULAR_SCREENS.map((screen) => (
            <Link
              key={screen.label}
              href={screen.href}
              onClick={(e) => handleQuickNavigate(e, screen.href, screen.label)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border/80 bg-surface/70 text-text-secondary hover:text-text-primary hover:border-accent/40 hover:bg-elevated transition-colors text-[11px] font-medium press-scale"
            >
              <span>{screen.label}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
