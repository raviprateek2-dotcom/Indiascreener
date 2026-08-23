import {
  CommoditiesSkeleton,
  HeatmapSkeleton,
  IpoSkeleton,
  MoversSkeleton,
  NewsSkeleton,
  PulseSkeleton,
  QuickScreensSkeleton,
} from "@/components/home/HomeSections";
import { OnboardingBanner } from "@/components/OnboardingBanner";

export default function HomeLoading() {
  return (
    <main className="mx-auto max-w-6xl px-6 py-10 lg:px-8 lg:py-14">
      {/* Hero Redesign Skeleton / Fallback */}
      <header className="flex flex-col items-center gap-4 pb-12 pt-6 text-center">
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-hero text-text-primary">
            IndiScreener
          </h1>
          <p className="text-body text-text-secondary max-w-2xl">
            Fundamental and technical screening for 1,000 listed companies.
            <br className="hidden sm:block" /> Use{" "}
            <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-sm text-text-primary">
              ⌘K
            </kbd>{" "}
            to search stocks, screens, and features instantly.
          </p>
        </div>
      </header>

      <OnboardingBanner />

      <HeatmapSkeleton />
      <MoversSkeleton />
      <PulseSkeleton />
      <QuickScreensSkeleton />
      <NewsSkeleton />
      <IpoSkeleton />
      <CommoditiesSkeleton />
    </main>
  );
}
