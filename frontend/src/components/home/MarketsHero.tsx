"use client";

/**
 * Markets page hero header — V2 Platform Upgrade.
 *
 * Automatically compacts on return visits to prioritize live market data
 * (Sector Heatmap, Movers, Pulse) above the fold, with a toggle to expand.
 *
 * Uses useSyncExternalStore with getServerSnapshot to prevent SSR hydration mismatches.
 */

import { useEffect, useState, useSyncExternalStore } from "react";
import { HeroSearch } from "@/components/HeroSearch";

const VISITED_KEY = "indiscreener_markets_visited";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function getSnapshot(): boolean {
  try {
    return localStorage.getItem(VISITED_KEY) === "true";
  } catch {
    return false;
  }
}

function getServerSnapshot(): boolean {
  return false;
}

export function MarketsHero() {
  const initialVisited = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [overrideCollapsed, setOverrideCollapsed] = useState<boolean | null>(null);

  const collapsed = overrideCollapsed ?? initialVisited;

  useEffect(() => {
    try {
      localStorage.setItem(VISITED_KEY, "true");
    } catch {
      // Ignore storage errors in private browsing modes
    }
  }, []);

  if (collapsed) {
    return (
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 pt-2 border-b border-border mb-8 animate-fade-in">
        <div>
          <h1 className="font-display text-section-heading text-text-primary">
            Markets Overview
          </h1>
          <p className="text-label text-text-secondary">
            Live snapshot of Nifty 500 sector health, movers, and trends.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-64 sm:w-80">
            <HeroSearch />
          </div>
          <button
            type="button"
            onClick={() => setOverrideCollapsed(false)}
            aria-label="Expand hero banner"
            title="Expand hero banner"
            className="rounded-md border border-border p-2 text-text-secondary hover:text-text-primary hover:bg-surface transition-colors press-scale"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="6 9 12 15 18 9"></polyline>
            </svg>
          </button>
        </div>
      </header>
    );
  }

  return (
    <header className="flex flex-col items-center gap-4 pb-8 pt-4 text-center animate-fade-in">
      <div className="flex flex-col items-center gap-2">
        <h1 className="font-display text-hero text-text-primary">
          Markets Overview
        </h1>
        <p className="max-w-2xl text-body text-text-secondary">
          Live snapshot of today&apos;s market health, movers, and new listings.
        </p>
      </div>
      <div className="w-full max-w-xl">
        <HeroSearch />
      </div>
      <button
        type="button"
        onClick={() => setOverrideCollapsed(true)}
        className="text-label text-text-secondary hover:text-text-primary transition-colors flex items-center gap-1 mt-1 press-scale"
      >
        <span>Compact view</span>
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="18 15 12 9 6 15"></polyline>
        </svg>
      </button>
    </header>
  );
}
