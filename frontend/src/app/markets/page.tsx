import type { Metadata } from "next";
import { Suspense } from "react";

import {
  CommoditiesSection,
  CommoditiesSkeleton,
  HeatmapSection,
  HeatmapSkeleton,
  IpoSection,
  IpoSkeleton,
  MoversSection,
  MoversSkeleton,
  NewsSection,
  NewsSkeleton,
  PulseSection,
  PulseSkeleton,
  QuickScreensSection,
  QuickScreensSkeleton,
} from "@/components/home/HomeSections";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Markets Overview — IndiScreener",
  description:
    "Live snapshot of today's market health, movers, sector heatmap and company fundamentals. Informational only — not investment advice.",
};

export default function MarketsPage() {
  return (
    <main className="mx-auto max-w-6xl px-6 py-10 lg:px-8 lg:py-14">
      <header className="flex flex-col gap-2 pb-12 pt-6">
        <h1 className="font-display text-hero text-text-primary">
          Markets Overview
        </h1>
        <p className="max-w-2xl text-body text-text-secondary">
          Live snapshot of today's market health, movers, and new listings.
        </p>
      </header>

      <Suspense fallback={<HeatmapSkeleton />}>
        <HeatmapSection />
      </Suspense>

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
