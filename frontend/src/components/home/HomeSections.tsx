import { Suspense } from "react";
import { CommoditiesWidget } from "@/components/CommoditiesWidget";
import { IpoTracker } from "@/components/IpoTracker";
import { MarketHeatmap } from "@/components/MarketHeatmap";
import { MarketPulse } from "@/components/MarketPulse";
import { MoversList } from "@/components/MoversList";
import { NewsBriefing } from "@/components/NewsBriefing";
import { QuickScreensGrid } from "@/components/QuickScreensGrid";
import { StaleDataBanner } from "@/components/StaleDataBanner";
import { Skeleton, SkeletonLines } from "@/components/Skeleton";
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
  try {
    const data = await fetchHeatmap();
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
  } catch {
    return <SectionUnavailable label="The heatmap" />;
  }
}

export async function MoversSection() {
  try {
    const data = await fetchMovers();
    return (
      <MoversList
        gainers={data.gainers}
        losers={data.losers}
        rankedFrom={data.ranked_from}
        total={data.total}
      />
    );
  } catch {
    return <SectionUnavailable label="Today's movers" />;
  }
}

export async function PulseSection() {
  try {
    const data = await fetchMarketPulse();
    return <MarketPulse pulse={data} />;
  } catch {
    return <SectionUnavailable label="Market pulse" />;
  }
}

export async function QuickScreensSection() {
  try {
    const data = await fetchQuickScreens();
    return <QuickScreensGrid screens={data} />;
  } catch {
    return <SectionUnavailable label="Quick screens" />;
  }
}

export async function NewsSection() {
  try {
    const data = await fetchBriefing();
    return (
      <NewsBriefing
        market={data.market}
        company={data.company}
        stale={data.stale}
        windowDays={data.window_days}
      />
    );
  } catch {
    return <SectionUnavailable label="News" />;
  }
}

export async function IpoSection() {
  try {
    const data = await fetchIpos();
    return <IpoTracker upcoming={data.upcoming} listed={data.listed} />;
  } catch {
    return <SectionUnavailable label="The IPO tracker" />;
  }
}

export async function CommoditiesSection() {
  try {
    const data = await fetchCommodities();
    return <CommoditiesWidget commodities={data.commodities} />;
  } catch {
    return <SectionUnavailable label="Commodities" />;
  }
}
