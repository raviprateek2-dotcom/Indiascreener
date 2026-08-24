"use client";

/**
 * Markets page hero header.
 *
 * Single compact layout: Fraunces title on the left, HeroSearch on the
 * right. The previous "compact/expanded" toggle driven by localStorage
 * has been removed — it added complexity and UX confusion for no clear
 * benefit (the page is already compact enough to show data above the fold).
 */

import { HeroSearch } from "@/components/HeroSearch";

export function MarketsHero() {
  return (
    <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 pt-2 border-b border-border mb-8 animate-fade-in">
      <div>
        <h1 className="font-display text-section-heading text-text-primary">
          Markets Overview
        </h1>
        <p className="text-label text-text-secondary">
          Live snapshot of market sector health, movers, and trends.
        </p>
      </div>
      <div className="w-64 sm:w-80 shrink-0">
        <HeroSearch />
      </div>
    </header>
  );
}
