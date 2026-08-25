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
import { HomeView } from "@/components/home/HomeView";
import { getHomeJsonLd } from "./homeJsonLd";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "IndiScreener — Financial Intelligence for Indian Markets",
  description:
    "Screen 1,000+ Indian listed companies with deep financial forensics, 10-year financials, and zero broker noise.",
};

export default function MarketsPage() {
  const { organizationLd, webAppLd } = getHomeJsonLd();

  return (
    <main id="main-content" className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-10 lg:px-8 lg:py-12 flex flex-col gap-2">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationLd).replace(/</g, "\\u003c") }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppLd).replace(/</g, "\\u003c") }}
      />
      <HomeView>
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
      </HomeView>
    </main>
  );
}
