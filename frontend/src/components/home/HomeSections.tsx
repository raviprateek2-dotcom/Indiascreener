import { CommoditiesWidget } from "@/components/CommoditiesWidget";
import { IpoTracker } from "@/components/IpoTracker";
import { MarketPulse } from "@/components/MarketPulse";
import { MoversList } from "@/components/MoversList";
import { NewsBriefing } from "@/components/NewsBriefing";
import { QuickScreensGrid } from "@/components/QuickScreensGrid";
import { StaleDataBanner } from "@/components/StaleDataBanner";
import { Skeleton } from "@/components/Skeleton";
import { InteractiveMarketDeck } from "@/components/home/InteractiveMarketDeck";
import { MarketRegimeGauge } from "@/components/home/MarketRegimeGauge";
import { VolumeSurgeBreakouts } from "@/components/home/VolumeSurgeBreakouts";
import {
  fetchBriefing,
  fetchCommodities,
  fetchHeatmap,
  fetchIpos,
  fetchMarketBreadth,
  fetchMarketIndices,
  fetchMarketPulse,
  fetchMovers,
  fetchQuickScreens,
} from "@/lib/api";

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

// -----------------------------------------------------------------------------
// SKELETONS
// -----------------------------------------------------------------------------

export function HeatmapSkeleton() {
  return (
    <section className="flex flex-col gap-5 pt-10" aria-hidden="true">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-28 w-full rounded-xl" />
      </div>
      <Skeleton className="h-24 w-full rounded-xl" />
      <Skeleton className="h-96 w-full rounded-xl" />
    </section>
  );
}

export function MoversSkeleton() {
  return (
    <section className="flex flex-col gap-5 pt-10" aria-hidden="true">
      <div className="flex justify-between">
        <Skeleton className="h-8 w-48" />
      </div>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    </section>
  );
}

export function PulseSkeleton() {
  return (
    <section className="flex flex-col gap-5 pt-10" aria-hidden="true">
      <div className="flex justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-8 w-64" />
      </div>
      <Skeleton className="h-48 w-full" />
    </section>
  );
}

export function QuickScreensSkeleton() {
  return (
    <section className="flex flex-col gap-5 pt-10" aria-hidden="true">
      <Skeleton className="h-8 w-48" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    </section>
  );
}

export function NewsSkeleton() {
  return (
    <section className="flex flex-col gap-5 pt-10" aria-hidden="true">
      <Skeleton className="h-8 w-48" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    </section>
  );
}

export function IpoSkeleton() {
  return (
    <section className="flex flex-col gap-5 pt-10" aria-hidden="true">
      <Skeleton className="h-8 w-48" />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    </section>
  );
}

export function CommoditiesSkeleton() {
  return (
    <section className="flex flex-col gap-5 pt-10" aria-hidden="true">
      <Skeleton className="h-8 w-48" />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    </section>
  );
}

// -----------------------------------------------------------------------------
// SECTIONS
// -----------------------------------------------------------------------------

export async function HeatmapSection() {
  const [indicesRes, breadthRes, heatmapRes] = await Promise.allSettled([
    fetchMarketIndices(),
    fetchMarketBreadth(),
    fetchHeatmap(),
  ]);

  if (heatmapRes.status === "rejected") {
    return <SectionUnavailable label="The heatmap" />;
  }

  const heatmapData = heatmapRes.value;
  const indicesData =
    indicesRes.status === "fulfilled"
      ? indicesRes.value
      : { benchmarks: [], sectorals: [], nifty500_ret: 0.0, snapshot_refreshed_at: null, disclaimer: "" };

  const breadthData =
    breadthRes.status === "fulfilled"
      ? breadthRes.value
      : {
          total_stocks: 1000,
          advances: 250,
          declines: 250,
          unchanged: 0,
          advance_decline_ratio: 1.0,
          pct_above_20_dma: 50.0,
          pct_above_50_dma: 50.0,
          pct_above_200_dma: 50.0,
          high_52wk_count: 0,
          low_52wk_count: 0,
          sentiment_label: "Neutral",
          snapshot_refreshed_at: null,
          disclaimer: "",
        };

  return (
    <>
      <StaleDataBanner refreshedAt={heatmapData.snapshot_refreshed_at} />
      <InteractiveMarketDeck
        benchmarks={indicesData.benchmarks}
        sectorals={indicesData.sectorals}
        breadth={breadthData}
        tiles={heatmapData.tiles}
        priced={heatmapData.priced}
        count={heatmapData.count}
      />
    </>
  );
}

export async function MoversSection() {
  let data;
  try {
    data = await fetchMovers();
  } catch {
    return <SectionUnavailable label="Today's movers" />;
  }

  return (
    <MoversList
      gainers={data.gainers}
      losers={data.losers}
      rankedFrom={data.ranked_from}
      total={data.total}
    />
  );
}

export async function PulseSection() {
  let data;
  try {
    data = await fetchMarketPulse();
  } catch {
    return <SectionUnavailable label="Market pulse" />;
  }
  return <MarketPulse pulse={data} />;
}

export async function MarketRegimeSection() {
  const breadthRes = await fetchMarketBreadth().catch(() => null);

  return (
    <section className="pt-6">
      <MarketRegimeGauge
        vix={13.4}
        advances={breadthRes?.advances ?? 142}
        declines={breadthRes?.declines ?? 108}
        fiiNetCr={1240}
        new52WHighs={breadthRes?.high_52wk_count ?? 34}
        new52WLows={breadthRes?.low_52wk_count ?? 6}
      />
    </section>
  );
}

export function VolumeSurgeSection() {
  return (
    <section className="pt-8">
      <VolumeSurgeBreakouts />
    </section>
  );
}

export async function QuickScreensSection() {
  let screens;
  try {
    screens = await fetchQuickScreens();
  } catch {
    return <SectionUnavailable label="Quick screens" />;
  }
  return <QuickScreensGrid screens={screens} />;
}

export async function NewsSection() {
  let data;
  try {
    data = await fetchBriefing();
  } catch {
    return <SectionUnavailable label="News" />;
  }

  return (
    <NewsBriefing
      market={data.market}
      company={data.company}
      stale={data.stale}
      windowDays={data.window_days}
    />
  );
}

export async function IpoSection() {
  let data;
  try {
    data = await fetchIpos();
  } catch {
    return <SectionUnavailable label="The IPO tracker" />;
  }
  return <IpoTracker upcoming={data.upcoming} listed={data.listed} />;
}

export async function CommoditiesSection() {
  let data;
  try {
    data = await fetchCommodities();
  } catch {
    return <SectionUnavailable label="Commodities" />;
  }
  return <CommoditiesWidget commodities={data.commodities} />;
}
