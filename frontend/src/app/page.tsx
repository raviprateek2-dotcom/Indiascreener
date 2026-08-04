/**
 * Home page -- BUILD_PLAN.md Prompt 6.
 *
 * Server-rendered, per BUILD_PLAN: this is the page most likely to be a
 * new visitor's first touchpoint from search or a shared link.
 *
 * Sections are fetched with `allSettled`, not `all`. They come from
 * different ingestion paths with different cadences and can fail
 * independently -- a stale commodities feed shouldn't blank the heatmap.
 * A section that rejects renders its own failure state and the rest of
 * the page stands.
 */

import type { Metadata } from "next";

import { CommoditiesWidget } from "@/components/CommoditiesWidget";
import { Disclaimer } from "@/components/Disclaimer";
import { IpoTracker } from "@/components/IpoTracker";
import { MarketHeatmap } from "@/components/MarketHeatmap";
import { MarketPulse } from "@/components/MarketPulse";
import { MoversList } from "@/components/MoversList";
import {
  fetchCommodities,
  fetchHeatmap,
  fetchIpos,
  fetchMarketPulse,
  fetchMovers,
} from "@/lib/api";

export const metadata: Metadata = {
  title: "IndiScreener — Nifty 100 stock screening",
  description:
    "Fundamental and technical screening for Nifty 100 Indian listed companies. Today's movers, sector heatmap and company fundamentals. Informational only — not investment advice.",
};

function SectionUnavailable({ label }: { label: string }) {
  return (
    <section className="pt-10">
      <p className="rounded-md border-l-4 border-warning bg-surface px-4 py-3 text-body text-text-secondary">
        {label} couldn&apos;t be loaded right now. The rest of the page is
        unaffected.
      </p>
    </section>
  );
}

export default async function Home() {
  const [heatmap, movers, pulse, ipos, commodities] = await Promise.allSettled([
    fetchHeatmap(),
    fetchMovers(),
    fetchMarketPulse(),
    fetchIpos(),
    fetchCommodities(),
  ]);

  return (
    <main className="mx-auto max-w-6xl px-6 py-10 lg:px-8 lg:py-14">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-hero text-text-primary">IndiScreener</h1>
        <p className="text-body text-text-secondary">
          Fundamental and technical screening for Nifty 100 companies.
        </p>
      </header>

      {heatmap.status === "fulfilled" ? (
        <MarketHeatmap
          tiles={heatmap.value.tiles}
          priced={heatmap.value.priced}
          count={heatmap.value.count}
        />
      ) : (
        <SectionUnavailable label="The heatmap" />
      )}

      {movers.status === "fulfilled" ? (
        <MoversList
          gainers={movers.value.gainers}
          losers={movers.value.losers}
          rankedFrom={movers.value.ranked_from}
          total={movers.value.total}
        />
      ) : (
        <SectionUnavailable label="Today's movers" />
      )}

      {pulse.status === "fulfilled" ? (
        <MarketPulse pulse={pulse.value} />
      ) : (
        <SectionUnavailable label="Market pulse" />
      )}

      {ipos.status === "fulfilled" ? (
        <IpoTracker upcoming={ipos.value.upcoming} listed={ipos.value.listed} />
      ) : (
        <SectionUnavailable label="The IPO tracker" />
      )}

      {commodities.status === "fulfilled" ? (
        <CommoditiesWidget commodities={commodities.value.commodities} />
      ) : (
        <SectionUnavailable label="Commodities" />
      )}

      <Disclaimer />
    </main>
  );
}
