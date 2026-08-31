import type { Metadata } from "next";
import Link from "next/link";
import { Disclaimer } from "@/components/Disclaimer";
import { FounderNote } from "@/components/about/FounderNote";

export const metadata: Metadata = {
  title: "About the Project · TheScreener",
  description:
    "Why TheScreener was built, and the founder who built it — an uncompromising, high-speed, zero-clutter financial screening platform for Indian equity markets, engineered solo with discipline and rigor.",
};

export default function AboutPage() {
  return (
    <main id="main-content" className="mx-auto max-w-4xl px-6 py-10 lg:px-8 lg:py-16">
      <header className="flex flex-col gap-4 border-b border-border pb-10">
        <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-label uppercase text-accent w-fit">
          Engineering Manifesto & Journey
        </div>
        <h1 className="font-display text-hero text-text-primary">
          Building the Screen We Always Wanted
        </h1>
        <p className="text-body text-text-secondary leading-relaxed text-lg">
          TheScreener was born from a fundamental frustration with modern retail investing tools:
          bloated interfaces, algorithmic noise, hidden assumptions, and slow, ad-ridden platforms.
          We set out to build the antithesis: an uncompromising, high-speed terminal for Indian equities.
        </p>
      </header>

      <div className="flex flex-col gap-12 pt-10">
        <section aria-labelledby="origin-heading" className="flex flex-col gap-4">
          <h2 id="origin-heading" className="font-display text-section-heading text-text-primary">
            The Problem: Noise Over Signal
          </h2>
          <p className="text-body text-text-secondary leading-relaxed">
            Most financial screeners in India force investors to wade through sponsored stock tips,
            intrusive banner ads, gamified trading prompts, and sluggish spreadsheets. Vital ratios like
            DuPont ROE decompositions, ROCE stability, and pledged promoter share trends are either buried
            behind paywalls or obscured behind arbitrary scoring algorithms.
          </p>
          <p className="text-body text-text-secondary leading-relaxed">
            We believe that investors deserve raw, unmanipulated truth: exact mathematical definitions,
            transparent formulas, and instant execution.
          </p>
        </section>

        <section aria-labelledby="principles-heading" className="flex flex-col gap-6">
          <h2 id="principles-heading" className="font-display text-section-heading text-text-primary">
            Core Principles
          </h2>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-surface p-6 flex flex-col gap-2 card-hover">
              <h3 className="font-display text-card-heading text-text-primary">1. Pure Signal, Zero Clutter</h3>
              <p className="text-body text-text-secondary">
                No sponsored banners. No &ldquo;hot pick of the day&rdquo;. No speculative clickbait. Every pixel on
                screen earns its place by answering a specific question about business fundamentals.
              </p>
            </div>

            <div className="rounded-lg border border-border bg-surface p-6 flex flex-col gap-2 card-hover">
              <h3 className="font-display text-card-heading text-text-primary">2. Informational Integrity</h3>
              <p className="text-body text-text-secondary">
                We strictly adhere to an informational-only posture. We do not provide buy/sell signals or price
                predictions. We show you the audited financials, ratios, and trends; you make the decisions.
              </p>
            </div>

            <div className="rounded-lg border border-border bg-surface p-6 flex flex-col gap-2 card-hover">
              <h3 className="font-display text-card-heading text-text-primary">3. Speed at the Core</h3>
              <p className="text-body text-text-secondary">
                Built with a lean, server-rendered Next.js architecture, minimal dependencies, and instant Command
                Palette (⌘K) search. Everything responds at the speed of thought.
              </p>
            </div>

            <div className="rounded-lg border border-border bg-surface p-6 flex flex-col gap-2 card-hover">
              <h3 className="font-display text-card-heading text-text-primary">4. Design & Contrast Rigor</h3>
              <p className="text-body text-text-secondary">
                Every color token in our dual palette has mathematical WCAG contrast verification. Directional
                gain/loss indicators are paired with explicit textual signs (+ / −) for accessibility.
              </p>
            </div>
          </div>
        </section>

        <section aria-labelledby="architecture-heading" className="flex flex-col gap-4">
          <h2 id="architecture-heading" className="font-display text-section-heading text-text-primary">
            The Architecture Behind It
          </h2>
          <p className="text-body text-text-secondary leading-relaxed">
            TheScreener is engineered with a battle-tested stack:
          </p>
          <ul className="flex flex-col gap-3 pl-4 border-l-2 border-border text-body text-text-secondary">
            <li>
              <strong className="text-text-primary">FastAPI Backend:</strong> Deterministic screening DSL engine with
              syntactic AST validation, SQL query compilation, and millisecond execution.
            </li>
            <li>
              <strong className="text-text-primary">Strict Data Quality Pipelines:</strong> Daily ingestion checks,
              anomaly detection for corporate actions and stock splits, and snapshot freshness validation.
            </li>
            <li>
              <strong className="text-text-primary">Next.js & Design System:</strong> SSR-first rendering for public
              company dossiers, CSS-based micro-interactions, and command palette navigation.
            </li>
          </ul>
        </section>

        <FounderNote />

        <section aria-labelledby="methodology-heading" className="flex flex-col gap-6">
          <h2 id="methodology-heading" className="font-display text-section-heading text-text-primary">
            How We Calculate the Forensic Scores
          </h2>
          <p className="text-body text-text-secondary leading-relaxed">
            These are published, externally defined academic models (not proprietary
            scoring we invented), computed directly from each company&apos;s reported
            financials.
          </p>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            <div className="rounded-lg border border-border bg-surface p-6 flex flex-col gap-2 card-hover">
              <h3 className="font-display text-card-heading text-text-primary">Piotroski F-Score</h3>
              <p className="text-body text-text-secondary">
                A 0–9 checklist (Piotroski, 2000) across profitability, leverage/liquidity,
                and operating efficiency, with one point per criterion met. 7 or higher is
                considered fundamentally strong; 3 or lower, weak.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface p-6 flex flex-col gap-2 card-hover">
              <h3 className="font-display text-card-heading text-text-primary">Altman Z&rsquo;&rsquo;-Score</h3>
              <p className="text-body text-text-secondary">
                Altman&apos;s (1968) emerging-markets distress model, built from
                liquidity, retained earnings, profitability, and leverage ratios.
                Above 2.60 signals safety; below 1.10 signals bankruptcy risk.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface p-6 flex flex-col gap-2 card-hover">
              <h3 className="font-display text-card-heading text-text-primary">Beneish M-Score</h3>
              <p className="text-body text-text-secondary">
                An earnings-manipulation probability index built from accrual and
                growth ratios across consecutive annual reports. Below -1.78 signals
                low manipulation risk.
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-surface p-8 flex flex-col gap-4 text-center items-center">
          <h2 className="font-display text-card-heading text-text-primary">
            Experience the Difference
          </h2>
          <p className="text-body text-text-secondary max-w-xl">
            Start by screening 1,000 listed companies with your own custom criteria, or explore our curated fundamental presets.
          </p>
          <div className="flex flex-wrap gap-4 pt-2 justify-center">
            <Link
              href="/screener"
              className="rounded-md bg-accent text-[color:theme(colors.base)] px-5 py-2.5 text-body font-medium transition-opacity hover:opacity-90 active:scale-[0.98]"
            >
              Open Screener
            </Link>
            <Link
              href="/discover"
              className="rounded-md border border-border px-5 py-2.5 text-body text-text-primary transition-colors hover:bg-elevated active:scale-[0.98]"
            >
              Explore Community Screens
            </Link>
          </div>
        </section>
      </div>

      <div className="mt-16">
        <Disclaimer />
      </div>
    </main>
  );
}
