import type { Metadata } from "next";

import { HeroTyping } from "@/components/home/HeroTyping";
import { HeroSearch } from "@/components/home/HeroSearch";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "IndiScreener — Nifty 100 stock screening",
  description:
    "Fundamental and technical screening for Nifty 100 Indian listed companies. Navigate markets at the speed of thought. Informational only — not investment advice.",
};

export default function Home() {
  return (
    <main className="flex flex-col items-center">
      {/* Section A: Minimal Hero & Search */}
      <section className="flex w-full flex-col items-center justify-center px-6 py-20 lg:py-32 bg-gradient-to-b from-base to-surface/30">
        <div className="flex w-full max-w-4xl flex-col items-center gap-8 text-center">
          <h1 className="font-display text-4xl leading-tight text-text-primary sm:text-5xl lg:text-6xl">
            <HeroTyping />
            <br />
            at the speed of thought.
          </h1>
          
          <p className="max-w-2xl text-lg text-text-secondary">
            Zero clutter. Zero noise. Just signal. The fastest fundamental screener for Indian equities.
          </p>

          <HeroSearch />

          <div className="mt-4 flex items-center justify-center gap-2 text-label text-text-secondary">
            <span>100% Free</span>
            <span>&bull;</span>
            <span>No credit card required</span>
            <span>&bull;</span>
            <span>Data powered by NSE/BSE</span>
          </div>
        </div>
      </section>

      {/* Section B: Product Preview */}
      <section className="w-full px-6 py-12 lg:px-8 max-w-6xl -mt-8 relative z-10">
        <div className="rounded-xl border border-border bg-surface p-2 shadow-2xl backdrop-blur-sm">
          <div className="rounded-lg border border-border/50 bg-base p-6 md:p-12 aspect-[16/9] flex items-center justify-center relative overflow-hidden">
            {/* Minimal mockup illustration */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-accent/10 via-base to-base" />
            <div className="relative flex flex-col gap-4 w-full max-w-3xl">
              <div className="h-8 w-1/3 rounded bg-elevated" />
              <div className="h-64 w-full rounded border border-border bg-surface" />
              <div className="flex gap-4">
                <div className="h-24 w-1/4 rounded bg-elevated" />
                <div className="h-24 w-1/4 rounded bg-elevated" />
                <div className="h-24 w-1/4 rounded bg-elevated" />
                <div className="h-24 w-1/4 rounded bg-elevated" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section C: Feature Showcase */}
      <section className="w-full max-w-6xl px-6 py-20 lg:px-8 lg:py-32">
        <div className="flex flex-col items-center gap-4 text-center pb-16">
          <h2 className="font-display text-3xl text-text-primary sm:text-4xl">Why IndiScreener?</h2>
          <p className="max-w-xl text-body text-text-secondary">
            Built for power users who demand speed, accuracy, and beauty.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
          <div className="flex flex-col gap-3 items-center text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/10 text-accent mb-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
            </div>
            <h3 className="text-xl font-medium text-text-primary">Lightning Fast</h3>
            <p className="text-body text-text-secondary">
              Navigate markets instantly. Press <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-sm text-text-primary">⌘K</kbd> to jump anywhere in milliseconds.
            </p>
          </div>

          <div className="flex flex-col gap-3 items-center text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/10 text-accent mb-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12V7H5a2 2 0 0 1-2-2 2 2 0 0 1 2-2h14v4"/><path d="M3 15h18v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6Z"/></svg>
            </div>
            <h3 className="text-xl font-medium text-text-primary">Deep Fundamentals</h3>
            <p className="text-body text-text-secondary">
              Access 10+ years of pristine financial data, ratios, and peer comparisons for Nifty 100 stocks.
            </p>
          </div>

          <div className="flex flex-col gap-3 items-center text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/10 text-accent mb-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>
            </div>
            <h3 className="text-xl font-medium text-text-primary">Beautifully Ad-Free</h3>
            <p className="text-body text-text-secondary">
              Zero flashing banners. Zero popups. Just a meticulously crafted dark/light mode interface.
            </p>
          </div>
        </div>
      </section>

      {/* Section D: Final CTA */}
      <section className="w-full max-w-4xl px-6 py-20 text-center">
        <div className="rounded-2xl border border-border bg-surface p-10 md:p-16 flex flex-col items-center gap-6 shadow-sm">
          <h2 className="font-display text-3xl text-text-primary sm:text-4xl">Ready to find your next winner?</h2>
          <p className="text-body text-text-secondary max-w-lg">
            Join thousands of investors using IndiScreener to cut through the noise and make data-driven decisions.
          </p>
          <a href="/signup" className="mt-4 rounded-lg bg-accent px-8 py-3 font-medium text-base text-black transition-transform hover:scale-105 active:scale-95">
            Create your free account
          </a>
        </div>
      </section>
    </main>
  );
}
