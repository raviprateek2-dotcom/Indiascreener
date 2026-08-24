"use client";

import React from "react";
import Link from "next/link";
import { IndexBenchmarkBar } from "../IndexBenchmarkBar";
import { MoversList } from "../MoversList";
import { QuickScreensGrid } from "../QuickScreensGrid";
import { MarketRegimeGauge } from "./MarketRegimeGauge";
import { VolumeSurgeBreakouts } from "./VolumeSurgeBreakouts";
import type { MarketIndicesResponse, Movers, QuickScreen } from "@/lib/types";

export interface PersonalizedDashboardProps {
  indices?: MarketIndicesResponse;
  movers?: Movers;
  quickScreens?: QuickScreen[];
}

export function PersonalizedDashboard({
  indices,
  movers,
  quickScreens = [],
}: PersonalizedDashboardProps) {
  return (
    <div className="flex flex-col gap-8 pb-12">
      {/* Dashboard Top Command Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/50 pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-text-primary">
            Market Dashboard
          </h1>
          <p className="text-xs text-text-secondary mt-0.5">
            Your personalized market overview, active watchlists, and algorithmic scans.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/watchlist"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-surface text-text-primary text-xs font-semibold hover:bg-elevated transition-colors press-scale"
          >
            <span>My Watchlist</span>
          </Link>
          <Link
            href="/portfolio"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-surface text-text-primary text-xs font-semibold hover:bg-elevated transition-colors press-scale"
          >
            <span>My Portfolio</span>
          </Link>
          <Link
            href="/screener"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-accent text-accent-contrast text-xs font-bold shadow-xs hover:opacity-90 transition-opacity press-scale"
          >
            <span>Launch Screener</span>
            <span>→</span>
          </Link>
        </div>
      </div>

      {/* Index Benchmark Bar */}
      {indices && (
        <IndexBenchmarkBar
          benchmarks={indices.benchmarks}
          sectorals={indices.sectorals}
        />
      )}

      {/* Market Sentiment & Volume Surge Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6">
          <MarketRegimeGauge />
        </div>
        <div className="lg:col-span-6">
          <VolumeSurgeBreakouts />
        </div>
      </div>

      {/* Market Movers */}
      {movers && (
        <MoversList
          gainers={movers.gainers}
          losers={movers.losers}
          rankedFrom={movers.ranked_from}
          total={movers.total}
        />
      )}

      {/* Quick Screens Grid */}
      {quickScreens.length > 0 && <QuickScreensGrid screens={quickScreens} />}
    </div>
  );
}
