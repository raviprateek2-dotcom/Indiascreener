import type { Metadata } from "next";
import { Suspense } from "react";

import {
  CommoditiesSection,
  CommoditiesSkeleton,
  HeatmapSection,
  HeatmapSkeleton,
  IpoSection,
  IpoSkeleton,
  MarketRegimeSection,
  MoversSection,
  MoversSkeleton,
  NewsSection,
  NewsSkeleton,
  PulseSection,
  PulseSkeleton,
  QuickScreensSection,
  QuickScreensSkeleton,
  VolumeSurgeSection,
} from "@/components/home/HomeSections";
import { MarketsHero } from "@/components/home/MarketsHero";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Markets Overview — IndiScreener",
  description:
    "Live snapshot of today's market health, movers, sector heatmap and company fundamentals. Informational only — not investment advice.",
};

export default function MarketsPage() {
  return (
    <main id="main-content" className="mx-auto max-w-6xl px-6 py-10 lg:px-8 lg:py-14 flex flex-col gap-2">
      <MarketsHero />

      <Suspense fallback={<HeatmapSkeleton />}>
        <MarketRegimeSection />
      </Suspense>

      <Suspense fallback={<HeatmapSkeleton />}>
        <HeatmapSection />
      </Suspense>

      <VolumeSurgeSection />

      <Suspense fallback={<MoversSkeleton />}>
        <MoversSection />
      </Suspense>

      <Suspense fallback={<PulseSkeleton />}>
        <PulseSection />
      </Suspense>

      <Suspense fallback={<QuickScreensSkeleton />}>
        <QuickScreensSection />
      </Suspense>

      <Suspense fallback={<NewsSkeleton />}>
        <NewsSection />
      </Suspense>

      <Suspense fallback={<IpoSkeleton />}>
        <IpoSection />
      </Suspense>

      <Suspense fallback={<CommoditiesSkeleton />}>
        <CommoditiesSection />
      </Suspense>
    </main>
  );
}
