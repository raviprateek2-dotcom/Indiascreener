"use client";

import React from "react";
import Link from "next/link";
import { ShieldCheck, Microscope, TrendingUp, Zap, Sparkles } from "lucide-react";
import { HeroSearch } from "../HeroSearch";
import { LandingScreenerPreview } from "./LandingScreenerPreview";
import { Card } from "../Card";
import { Disclaimer } from "../Disclaimer";
import { ScreenerLiveDemo, LiveStockCaseStudy } from "../ClientDynamicComponents";
import { CASE_STUDIES } from "../learn/learnData";

const DUPONT_CASE_STUDY = CASE_STUDIES["dupont-analysis-5-stage"];

export function LandingPage({
  onExploreMarkets,
}: {
  onExploreMarkets?: () => void;
} = {}) {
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
    <div className="flex w-full flex-col gap-12 sm:gap-16 py-4 sm:py-8 max-w-6xl mx-auto px-4">
      {/* SECTION 1: SYMMETRIC HERO COMMAND DECK */}
      <section className="flex flex-col items-center text-center gap-6 pt-4 sm:pt-8 pb-4 max-w-4xl mx-auto w-full">
        {/* Eyebrow 1 of 2 allowed on page */}
        <div className="inline-flex items-center gap-2 text-[11px] font-mono tracking-widest text-accent font-semibold uppercase px-3 py-1 rounded-full bg-accent/10 border border-accent/20">
          <Sparkles className="w-3.5 h-3.5" />
          <span>NSE &amp; BSE FINANCIAL FORENSICS</span>
        </div>

        <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl font-extrabold text-text-primary tracking-tight leading-[1.15] max-w-3xl">
          Financial intelligence for{" "}
          <span className="text-accent underline decoration-accent/40 underline-offset-8 font-extrabold">
            Indian Equities.
          </span>
        </h1>

        <p className="text-sm sm:text-base text-text-secondary leading-relaxed max-w-2xl">
          Audited forensic accounting, 10-year cash flow reconstruction, and institutional factor analytics for Indian equities.
        </p>

        {/* Spacious Hero Search Bar */}
        <div className="w-full max-w-2xl my-1 text-left">
          <HeroSearch size="lg" showChips={true} />
        </div>

        {/* 1-Click Institutional Factor Radar Chips */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
          <span className="text-[11px] font-mono text-text-secondary uppercase tracking-wider font-semibold">
            Institutional Scans:
          </span>
          <Link
            href="/screener?preset=quality-compounders"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent/10 border border-accent/20 text-accent hover:bg-accent/20 transition-colors font-medium"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>High ROCE Compounders (&gt;20%)</span>
          </Link>
          <Link
            href="/screener?preset=debt-free-growth"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface border border-border/80 text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors font-medium"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-gain" />
            <span>Debt-Free Balance Sheets</span>
          </Link>
          <Link
            href="/market"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface border border-border/80 text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors font-medium"
          >
            <TrendingUp className="w-3.5 h-3.5 text-info" />
            <span>Sector Rotation Matrix</span>
          </Link>
        </div>

        {/* Standardized Canonical Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          {onExploreMarkets && (
            <button
              type="button"
              onClick={onExploreMarkets}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-accent-contrast text-xs sm:text-sm font-bold shadow-md hover:opacity-90 transition-all press-scale"
              aria-label="Browse Markets Overview"
            >
              <span>⚡ Browse Markets Overview</span>
              <span>→</span>
            </button>
          )}
          <Link
            href="/screener"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-border bg-surface text-text-primary text-xs sm:text-sm font-semibold hover:bg-elevated transition-colors press-scale"
          >
            <span>Launch Screener</span>
          </Link>
          <Link
            href="/signup"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors press-scale"
          >
            Get Started Free
          </Link>
        </div>

        {/* Macro Telemetry Ribbon */}
        <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-3 pt-6 border-t border-border/60 mt-2">
          <div className="flex flex-col p-3 rounded-xl bg-surface/60 border border-border/50 text-center">
            <span className="font-mono text-xl sm:text-2xl font-extrabold text-text-primary tabular-nums">1,000+</span>
            <span className="text-[11px] text-text-secondary uppercase tracking-wider font-medium mt-0.5">Listed Equities</span>
          </div>
          <div className="flex flex-col p-3 rounded-xl bg-surface/60 border border-border/50 text-center">
            <span className="font-mono text-xl sm:text-2xl font-extrabold text-text-primary tabular-nums">10Y</span>
            <span className="text-[11px] text-text-secondary uppercase tracking-wider font-medium mt-0.5">Audited Cash Flows</span>
          </div>
          <div className="flex flex-col p-3 rounded-xl bg-surface/60 border border-border/50 text-center">
            <span className="font-mono text-xl sm:text-2xl font-extrabold text-text-primary tabular-nums">Daily EOD</span>
            <span className="text-[11px] text-text-secondary uppercase tracking-wider font-medium mt-0.5">NSE Bhavcopy &amp; Filings</span>
          </div>
          <div className="flex flex-col p-3 rounded-xl bg-surface/60 border border-border/50 text-center">
            <span className="font-mono text-xl sm:text-2xl font-extrabold text-gain tabular-nums">0%</span>
            <span className="text-[11px] text-text-secondary uppercase tracking-wider font-medium mt-0.5">Broker Ads &amp; Tips</span>
          </div>
        </div>
      </section>

      {/* SECTION 2: SYMMETRIC INSTITUTIONAL FORENSICS PILLARS */}
      <section className="flex flex-col gap-6">
        <div className="flex flex-col gap-1.5 text-center max-w-xl mx-auto">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-text-primary tracking-tight">
            Institutional Forensics &amp; Balance Sheet Integrity
          </h2>
          <p className="text-xs sm:text-sm text-text-secondary">
            Engineered to uncover manipulation, working capital red flags, and hidden liabilities before retail investors get trapped.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1: Solvency & Manipulation Forensics */}
          <div className="rounded-2xl border border-border/80 bg-surface/90 p-6 flex flex-col justify-between gap-6 shadow-xs">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-accent/10 text-accent flex items-center justify-center font-bold">
                  <Microscope className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-full bg-accent/10 border border-accent/20 text-accent">
                  Triple Model
                </span>
              </div>
              <h3 className="font-display text-lg font-bold text-text-primary">
                Institutional Forensic Audits
              </h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                Uncover earnings manipulation and distress risks with built-in Altman Z-Score, Beneish M-Score, and Piotroski F-Score models.
              </p>
            </div>
            <div className="pt-3 border-t border-border/50 text-[11px] font-mono text-text-muted">
              Altman Z · Beneish M · Piotroski F
            </div>
          </div>

          {/* Card 2: Sector Rotation Intelligence */}
          <div className="rounded-2xl border border-border/80 bg-surface/90 p-6 flex flex-col justify-between gap-6 shadow-xs">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-info/10 text-info flex items-center justify-center font-bold">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-full bg-info/10 border border-info/20 text-info">
                  RRG Momentum
                </span>
              </div>
              <h3 className="font-display text-lg font-bold text-text-primary">
                Sector Rotation Matrix
              </h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                Track Relative Strength (RRG) and sectoral momentum shifts across 20+ NIFTY sectoral indices against NIFTY 500 benchmarks.
              </p>
            </div>
            <div className="pt-3 border-t border-border/50 text-[11px] font-mono text-text-muted">
              Leading vs. Lagging Quadrant Radar
            </div>
          </div>

          {/* Card 3: Zero Sponsored Noise Guarantee */}
          <div className="rounded-2xl border border-border/80 bg-surface/90 p-6 flex flex-col justify-between gap-6 shadow-xs">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-gain/10 text-gain flex items-center justify-center font-bold">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-full bg-gain/10 border border-gain/20 text-gain">
                  100% Independent
                </span>
              </div>
              <h3 className="font-display text-lg font-bold text-text-primary">
                Zero Sponsored Tips &amp; Ads
              </h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                We never accept brokerage affiliate deals or sponsored promotional stock lists. Every metric is computed mechanically from audited filings.
              </p>
            </div>
            <div className="pt-3 border-t border-border/50 text-[11px] font-mono text-text-muted">
              100% Algorithmic Independence
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: LIVE SCREENER STUDIO & INTERACTIVE TERMINAL */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-border/60 pb-3">
          <h2 className="font-display text-lg sm:text-xl font-bold text-text-primary">
            Live Fundamental Screening
          </h2>
          <span className="text-xs font-mono text-text-secondary">
            Updated daily from official NSE Bhavcopy &amp; Filings
          </span>
        </div>
        <LandingScreenerPreview />
      </section>

      {/* Live Interactive Demo: No Signup Required */}
      <section className="flex flex-col gap-4">
        <h2 className="font-display text-lg sm:text-xl font-bold text-text-primary">
          Run a Real Filter · No Signup Required
        </h2>
        <ScreenerLiveDemo />
      </section>

      {/* Single Compliance Disclaimer Required for Regulatory Compliance */}
      <Disclaimer />

      {/* SECTION 4: EDITORIAL COMPETITOR BENCHMARK MATRIX */}
      <section className="flex flex-col gap-5">
        <div className="text-center max-w-xl mx-auto flex flex-col gap-2">
          {/* Eyebrow 2 of 2 allowed on page */}
          <span className="text-[11px] font-mono tracking-widest text-accent font-semibold uppercase">
            COMPETITIVE FORENSIC AUDIT
          </span>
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

      {/* SECTION 5: REAL DUPONT CASE STUDY & COMMUNITY INTELLIGENCE */}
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

      {/* SECTION 6: TERMINAL CONVERSION DOCK */}
      <section className="rounded-2xl border border-accent/30 bg-accent/5 p-8 sm:p-12 text-center flex flex-col items-center gap-4">
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-text-primary">
          Start Screening Indian Equities Today
        </h2>
        <p className="text-xs sm:text-sm text-text-secondary max-w-md">
          Screen 1,000+ NSE and BSE companies with the same fundamental, forensic, and
          DuPont tools used throughout this page, free to start.
        </p>
        <Link
          href="/signup"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-accent text-accent-contrast text-sm font-bold shadow-md hover:opacity-90 transition-opacity press-scale mt-2"
        >
          <span>Get Started Free</span>
          <span>→</span>
        </Link>
      </section>
    </div>
  );
}
