import { Suspense } from "react";
import { CommoditiesWidget } from "@/components/CommoditiesWidget";
import { IpoTracker } from "@/components/IpoTracker";
import { MarketHeatmap } from "@/components/MarketHeatmap";
import { MarketPulse } from "@/components/MarketPulse";
import { MoversList } from "@/components/MoversList";
import { NewsBriefing } from "@/components/NewsBriefing";
import { QuickScreensGrid } from "@/components/QuickScreensGrid";
import { StaleDataBanner } from "@/components/StaleDataBanner";
import { Skeleton } from "@/components/Skeleton";
import {
  fetchBriefing,
  fetchCommodities,
  fetchHeatmap,
  fetchIpos,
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
      <div className="flex justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-6 w-32" />
      </div>
      <Skeleton className="h-96 w-full" />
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
  let data;
  try {
    data = await fetchHeatmap();
  } catch {
    return <SectionUnavailable label="The heatmap" />;
  }
  
  return (
    <>
      <StaleDataBanner refreshedAt={data.snapshot_refreshed_at} />
      <MarketHeatmap
        tiles={data.tiles}
        priced={data.priced}
        count={data.count}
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
