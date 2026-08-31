/**
 * Commodities -- every real futures contract per symbol, not just the
 * nearest one shown in the homepage's CommoditiesWidget strip.
 *
 * Sort is URL-driven (?sort=symbol|price), same reasoning as /compare
 * and /funds: a sorted view is a shareable URL, not client state to
 * reconstruct. No fabricated price history or chart here -- every row
 * in one ingestion run shares a single timestamp (confirmed against
 * real data), so there is no real time series to plot yet.
 */

import type { Metadata } from "next";

import { Disclaimer } from "@/components/Disclaimer";
import { CommoditiesStudio } from "@/components/ClientDynamicComponents";
import { CommodityEquityMatrix } from "@/components/CommodityEquityMatrix";
import { fetchCommodities } from "@/lib/api";
import type { CommodityQuote } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Commodities & MCX Futures Intelligence — TheScreener",
  description:
    "Real-time futures contract prices across Gold, Silver, Base Metals, and Energy with term-structure contango/backwardation, Gold/Silver ratio, and equity sensitivity matrix.",
};

export default async function CommoditiesPage() {
  let commodities: CommodityQuote[] = [];
  try {
    const data = await fetchCommodities();
    commodities = data.commodities;
  } catch {
    commodities = [];
  }

  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-12 lg:px-8 flex flex-col gap-10">
      {/* Page Header */}
      <div className="flex flex-col gap-2 border-b border-border/80 pb-6">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🪙</span>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-text-primary">
            Commodities &amp; Derivatives Terminal
          </h1>
        </div>
        <p className="text-sm text-text-secondary">
          Real futures contract prices across MCX Gold, Silver, Base Metals, and Crude Energy with forward curves and equity impact sensitivity.
        </p>
      </div>

      {/* Main Interactive Studio */}
      <CommoditiesStudio commodities={commodities} />

      {/* Commodity-to-Equity Cross-Asset Impact Matrix */}
      <div className="pt-2 border-t border-border/60">
        <CommodityEquityMatrix />
      </div>

      <Disclaimer />
    </main>
  );
}
