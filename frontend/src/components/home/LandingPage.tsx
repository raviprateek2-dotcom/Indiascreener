"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck, Microscope, TrendingUp } from "lucide-react";
import { HeroSearch } from "../HeroSearch";
import { LandingScreenerPreview } from "./LandingScreenerPreview";
import { Card } from "../Card";
import { Disclaimer } from "../Disclaimer";
import { ScreenerLiveDemo, LiveStockCaseStudy } from "../ClientDynamicComponents";
import { CASE_STUDIES } from "../learn/learnData";

const DUPONT_CASE_STUDY = CASE_STUDIES["dupont-analysis-5-stage"];

const HERO_WORDS = [
  "Precision.",
  "Forensics.",
  "Alpha.",
  "Valuation.",
  "Clarity.",
  "Discipline.",
];

export function LandingPage({
  onExploreMarkets,
}: {
  onExploreMarkets?: () => void;
} = {}) {
  const [wordIdx, setWordIdx] = useState(0);
  const [displayedText, setDisplayedText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const fullWord = HERO_WORDS[wordIdx];
    const typingSpeed = isDeleting ? 25 : 45;

    const timer = setTimeout(() => {
      if (!isDeleting) {
        if (displayedText.length < fullWord.length) {
          setDisplayedText(fullWord.slice(0, displayedText.length + 1));
        } else {
          setTimeout(() => setIsDeleting(true), 1600);
        }
      } else {
        if (displayedText.length > 0) {
          setDisplayedText(fullWord.slice(0, displayedText.length - 1));
        } else {
          setIsDeleting(false);
          setWordIdx((prev) => (prev + 1) % HERO_WORDS.length);
        }
      }
    }, typingSpeed);

    return () => clearTimeout(timer);
  }, [displayedText, isDeleting, wordIdx]);

  const comparisonData = [
    {
      feature: "Fundamental Screener (50+ Ratios)",
      theScreener: "✓ Free & Pro",
      screenerIn: "✓ Free & Premium",
      tickertape: "✓ Pro Gated",
    },
    {
      feature: "Forensic Health & Scorecards",
      theScreener: "✓ Altman Z, Beneish, Piotroski",
      screenerIn: "Partial",
      tickertape: "Basic Red Flags",
    },
    {
      feature: "Wall St Cash Flow & FCF Waterfall",
      theScreener: "✓ Complete 3-Stage Cascade",
      screenerIn: "✗ Standard Grid Only",
      tickertape: "✗",
    },
    {
      feature: "DuPont 3/5-Stage ROE Deconstruction",
      theScreener: "✓ Interactive Simulator",
      screenerIn: "✗",
      tickertape: "✗",
    },
    {
      feature: "Sponsored Stock Tips / Broker Ads",
      theScreener: "✗ Zero Ads, Pure Signal",
      screenerIn: "✗ Few Ads",
      tickertape: "Heavy Broker Ads",
    },
    {
      feature: "10-Year Historical Financials & Excel",
      theScreener: "✓ Included",
      screenerIn: "✓ Included",
      tickertape: "Limited",
    },
  ];

  return (
    <div className="flex w-full flex-col gap-16 py-6 sm:py-10 max-w-6xl mx-auto px-4">
      {/* Hero Section */}
      <section className="flex flex-col items-center text-center gap-6 max-w-3xl mx-auto animate-fade-in pt-2">
        <h1 className="font-display text-2xl sm:text-4xl md:text-5xl font-extrabold text-text-primary tracking-tight leading-tight whitespace-nowrap">
          Financial intelligence for{" "}
          <span className="inline-block text-accent underline decoration-accent/40 underline-offset-8 font-extrabold min-w-[130px] text-left sm:text-center">
            {displayedText}
          </span>
          <span className="typewriter-cursor" aria-hidden="true" />
        </h1>

        {/* Big Hero Search Bar */}
        <div className="w-full my-1">
          <HeroSearch size="lg" showChips={true} />
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/screener"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-accent text-accent-contrast text-sm font-bold shadow-md hover:opacity-90 transition-opacity press-scale"
          >
            <span>Launch Screener</span>
            <span>→</span>
          </Link>
          <Link
            href="/signup"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-border bg-surface text-text-primary text-sm font-semibold hover:bg-elevated transition-colors press-scale"
          >
            Create Free Account
          </Link>
          {onExploreMarkets && (
            <button
              type="button"
              onClick={onExploreMarkets}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-semibold text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors press-scale"
            >
              Browse Markets Overview →
            </button>
          )}
        </div>
      </section>

      {/* Live Screener Preview Table */}
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg sm:text-xl font-bold text-text-primary">
            Live Fundamental Screening
          </h2>
          <span className="text-xs text-text-secondary">
            Updated daily from official NSE Bhavcopy & Filings
          </span>
        </div>
        <LandingScreenerPreview />
      </section>

      {/* Live Interactive Demo — no signup required */}
      <section className="flex flex-col gap-4">
        <h2 className="font-display text-lg sm:text-xl font-bold text-text-primary">
          Run a Real Filter · No Signup Required
        </h2>
        <ScreenerLiveDemo />
      </section>

      <Disclaimer />

      {/* 3 Pillars of Differentiation */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card variant="default" padding="lg" className="flex flex-col gap-3">
          <div className="w-10 h-10 rounded-lg bg-gain/10 text-gain flex items-center justify-center font-bold text-lg">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h3 className="font-display text-lg font-bold text-text-primary">
            Zero Sponsored Tips
          </h3>
          <p className="text-xs text-text-secondary leading-relaxed">
            We never accept brokerage affiliate deals or sponsored promotional stock
            lists. Every metric is computed mechanically from audited regulatory
            filings.
          </p>
        </Card>

        <Card variant="default" padding="lg" className="flex flex-col gap-3">
          <div className="w-10 h-10 rounded-lg bg-accent/10 text-accent flex items-center justify-center font-bold text-lg">
            <Microscope className="w-5 h-5" />
          </div>
          <h3 className="font-display text-lg font-bold text-text-primary">
            Institutional Forensic Audits
          </h3>
          <p className="text-xs text-text-secondary leading-relaxed">
            Uncover earnings manipulation, bankruptcy risks, and working capital
            red flags with built-in Altman Z-Score, Beneish M-Score, and Piotroski
            F-Score checks.
          </p>
        </Card>

        <Card variant="default" padding="lg" className="flex flex-col gap-3">
          <div className="w-10 h-10 rounded-lg bg-info/10 text-info flex items-center justify-center font-bold text-lg">
            <TrendingUp className="w-5 h-5" />
          </div>
          <h3 className="font-display text-lg font-bold text-text-primary">
            Sector Rotation Intelligence
          </h3>
          <p className="text-xs text-text-secondary leading-relaxed">
            Track Relative Strength (RRG) and sectoral momentum shifts across 20+
            NIFTY sectoral indices against NIFTY 500 benchmarks.
          </p>
        </Card>
      </section>

      {/* Competitor Benchmarking Matrix */}
      <section className="flex flex-col gap-5">
        <div className="text-center max-w-xl mx-auto flex flex-col gap-2">
          <h2 className="font-display text-2xl font-bold text-text-primary">
            Engineered for Serious Indian Investors
          </h2>
          <p className="text-xs text-text-secondary">
            How TheScreener compares with popular Indian retail platforms.
          </p>
          <Link
            href="/about#methodology-heading"
            className="text-xs font-semibold text-accent hover:underline"
          >
            How these scores are calculated →
          </Link>
        </div>

        <Card variant="default" padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-elevated/50 text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                <tr>
                  <th className="py-3 px-4">Analytical Feature</th>
                  <th className="py-3 px-4 text-accent font-bold">TheScreener</th>
                  <th className="py-3 px-4">Screener.in</th>
                  <th className="py-3 px-4">Tickertape</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40 text-xs">
                {comparisonData.map((row) => (
                  <tr key={row.feature} className="hover:bg-elevated/30">
                    <td className="py-3 px-4 font-medium text-text-primary">
                      {row.feature}
                    </td>
                    <td className="py-3 px-4 font-semibold text-accent">
                      {row.theScreener}
                    </td>
                    <td className="py-3 px-4 text-text-secondary">{row.screenerIn}</td>
                    <td className="py-3 px-4 text-text-secondary">{row.tickertape}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      {/* Real Case Study — substantiates the DuPont differentiator above */}
      {DUPONT_CASE_STUDY && (
        <section className="flex flex-col gap-2">
          <LiveStockCaseStudy data={DUPONT_CASE_STUDY} />
          <Link
            href="/learn/dupont-analysis-5-stage"
            className="text-xs font-semibold text-accent hover:underline self-start"
          >
            Read the full DuPont breakdown →
          </Link>
        </section>
      )}

      {/* Community Proof */}
      <section className="text-center">
        <Link
          href="/discover"
          className="text-sm font-semibold text-accent hover:underline"
        >
          Browse screens other investors have already built and shared →
        </Link>
      </section>

      {/* Final Call to Action */}
      <section className="rounded-xl border border-accent/30 bg-accent/5 p-8 sm:p-12 text-center flex flex-col items-center gap-4">
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-text-primary">
          Start Screening Indian Equities Today
        </h2>
        <p className="text-xs sm:text-sm text-text-secondary max-w-md">
          Screen 1,000+ NSE and BSE companies with the same fundamental, forensic, and
          DuPont tools used throughout this page, free to start.
        </p>
        <Link
          href="/signup"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-accent text-accent-contrast text-sm font-bold shadow-md hover:opacity-90 transition-opacity press-scale mt-2"
        >
          <span>Create Free Account</span>
          <span>→</span>
        </Link>
      </section>
    </div>
  );
}
