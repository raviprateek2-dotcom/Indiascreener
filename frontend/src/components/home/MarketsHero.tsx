"use client";

import Link from "next/link";
import { HeroSearch } from "@/components/HeroSearch";
import { TrendingUp, ShieldCheck, Zap } from "lucide-react";

export function MarketsHero() {
  return (
    <header className="relative flex flex-col gap-5 pb-6 pt-3 border-b border-border/80 mb-6 animate-fade-in">
      {/* Quick Nav Links */}
      <div className="flex items-center justify-end gap-2 text-xs">
        <Link
          href="/screener"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-border bg-surface hover:bg-elevated text-text-secondary hover:text-text-primary transition-colors"
        >
          <span>Screener</span>
        </Link>
        <Link
          href="/compare"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-border bg-surface hover:bg-elevated text-text-secondary hover:text-text-primary transition-colors"
        >
          <span>Compare</span>
        </Link>
        <Link
          href="/commodities"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-border bg-surface hover:bg-elevated text-text-secondary hover:text-text-primary transition-colors"
        >
          <span>Commodities</span>
        </Link>
      </div>

      {/* Main Attention-Grabbing Hero Area */}
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl text-text-primary leading-tight font-extrabold tracking-tight">
            Financial intelligence for{" "}
            <span className="text-accent underline decoration-accent/40 underline-offset-4 font-extrabold">
              Indian Markets.
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-text-secondary mt-1">
            Audited financial forensics, 10-year cash flow reconstruction, and institutional factor analytics.
          </p>
        </div>

        {/* Global Big Hero Search Container */}
        <div className="w-full">
          <HeroSearch size="lg" showChips={true} />
        </div>

        {/* Institutional 1-Click Preset Radar Chips */}
        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <span className="text-[11px] font-mono text-text-secondary uppercase tracking-wider font-semibold">
            Institutional Scans:
          </span>
          <Link
            href="/screener?preset=quality-compounders"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-accent/10 border border-accent/20 text-accent hover:bg-accent/20 transition-colors font-medium"
          >
            <Zap className="w-3 h-3" />
            <span>High ROCE Compounders (&gt;20%)</span>
          </Link>
          <Link
            href="/screener?preset=debt-free-growth"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface border border-border/80 text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors font-medium"
          >
            <ShieldCheck className="w-3 h-3 text-gain" />
            <span>Debt-Free Growth</span>
          </Link>
          <Link
            href="/market"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface border border-border/80 text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors font-medium"
          >
            <TrendingUp className="w-3 h-3 text-info" />
            <span>Sector Rotation Matrix</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
