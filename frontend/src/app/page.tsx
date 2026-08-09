/**
 * Home page -- BUILD_PLAN.md Prompt 6; reordered in Prompt 19 per
 * BUILD_PLAN_V2's "Home order: palette -> index ribbon -> treemap ->
 * Market Pulse -> quick-screens grid with live match counts -> results
 * calendar -> news -> IPOs."
 *
 * Two items from that order are deliberately absent, not silently
 * dropped:
 * - **Index ribbon**: no genuine Nifty-index-level data source exists
 *   (see market_data.py's IndexHistory docstring -- a decision from
 *   Prompt 3, re-confirmed rather than re-litigated here). Flagged for
 *   a fresh check as a follow-up task rather than faked with a proxy.
 * - **Results calendar**: no data model or ingestion for earnings/
 *   results dates exists anywhere in this codebase. Also flagged as a
 *   follow-up rather than built on invented data.
 * The command palette itself lives in SiteHeader (global, in every
 * page's header), not here.
 *
 * Two sections that were fully built on the backend but never actually
 * called by this app are wired in for the first time: the quick-screens
 * grid (GET /screener/presets/live, Prompt 19's own new endpoint) and
 * the news briefing (GET /market/briefing, built in Prompt 7 and never
 * consumed until now).
 *
 * Movers and Commodities aren't named in BUILD_PLAN_V2's order list but
 * were already real, working sections -- kept rather than dropped,
 * placed where they read naturally (movers beside the heatmap they
 * summarise; commodities last, as the supporting widget its own
 * docstring already calls it).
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
import { NewsBriefing } from "@/components/NewsBriefing";
import { OnboardingBanner } from "@/components/OnboardingBanner";
import { QuickScreensGrid } from "@/components/QuickScreensGrid";
import { StaleDataBanner } from "@/components/StaleDataBanner";
import {
  fetchBriefing,
  fetchCommodities,
  fetchHeatmap,
  fetchIpos,
  fetchMarketPulse,
  fetchMovers,
  fetchQuickScreens,
} from "@/lib/api";

/**
 * Rendered per request, not prerendered at build time.
 *
 * Without this the page builds as static (ISR). During `docker build`
 * the backend isn't running, so every section's fetch rejects,
 * `allSettled` catches them, and the HTML baked into the image is one
 * where all five sections read "couldn't be loaded" -- served to the
 * first visitors after each deploy until revalidation replaces it. The
 * build passes precisely *because* the error handling works, which is
 * what makes it easy to miss.
 *
 * This is live market data on the page most likely to be a first
 * impression, so per-request is correct anyway. The upstream calls keep
 * their own `revalidate: 300`, so the backend isn't hit on every view.
 */
export const dynamic = "force-dynamic";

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
  const [heatmap, movers, pulse, quickScreens, briefing, ipos, commodities] =
    await Promise.allSettled([
      fetchHeatmap(),
      fetchMovers(),
      fetchMarketPulse(),
      fetchQuickScreens(),
      fetchBriefing(),
      fetchIpos(),
      fetchCommodities(),
    ]);

  return (
    <main className="mx-auto max-w-6xl px-6 py-10 lg:px-8 lg:py-14">
      <header className="flex flex-col gap-2 pb-6">
        <h1 className="font-display text-hero text-text-primary">IndiScreener</h1>
        <p className="text-body text-text-secondary">
          Fundamental and technical screening for Nifty 100 companies.
        </p>
      </header>

      <OnboardingBanner />

      {heatmap.status === "fulfilled" ? (
        <StaleDataBanner refreshedAt={heatmap.value.snapshot_refreshed_at} />
      ) : null}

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

      {quickScreens.status === "fulfilled" ? (
        <QuickScreensGrid screens={quickScreens.value} />
      ) : (
        <SectionUnavailable label="Quick screens" />
      )}

      {briefing.status === "fulfilled" ? (
        <NewsBriefing
          market={briefing.value.market}
          company={briefing.value.company}
          stale={briefing.value.stale}
          windowDays={briefing.value.window_days}
        />
      ) : (
        <SectionUnavailable label="News" />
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
