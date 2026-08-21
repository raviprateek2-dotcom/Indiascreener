"use client";

import React from "react";
import { LEARNING_TRACKS } from "@/components/learn/learnData";

export function LearningJourneyHero({ totalArticles }: { totalArticles: number }) {
  return (
    <div className="rounded-xl border border-border bg-gradient-to-br from-surface via-surface to-elevated/30 p-6 sm:p-8 shadow-sm">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-3 max-w-2xl">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gain-strong/10 border border-gain-strong/20 px-3 py-0.5 text-label font-semibold text-gain-strong">
              <span className="h-2 w-2 rounded-full bg-gain-strong animate-pulse" />
              100% Free · Pure Signal Academy
            </span>
            <span className="text-label text-text-secondary">· Zero Speculative Noise</span>
          </div>
          <h2 className="font-display text-hero text-text-primary">
            Master Institutional Equity Research & Valuation
          </h2>
          <p className="text-body text-text-secondary leading-relaxed">
            Deconstruct 10-year balance sheets, compute 5-stage DuPont ROE breakdowns, audit forensic accounting health (Beneish & Altman), and model intrinsic DCF fair value across the Nifty 500 universe.
          </p>
        </div>

        {/* 4 Stat Badges */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3 shrink-0">
          <div className="rounded-lg border border-border bg-base/80 p-4 text-center">
            <span className="font-display text-hero font-bold text-accent block">5</span>
            <span className="text-label text-text-secondary text-xs uppercase font-medium">Curated Tracks</span>
          </div>
          <div className="rounded-lg border border-border bg-base/80 p-4 text-center">
            <span className="font-display text-hero font-bold text-text-primary block">{totalArticles}</span>
            <span className="text-label text-text-secondary text-xs uppercase font-medium">Masterclass Guides</span>
          </div>
          <div className="rounded-lg border border-border bg-base/80 p-4 text-center">
            <span className="font-display text-hero font-bold text-gain-strong block">4</span>
            <span className="text-label text-text-secondary text-xs uppercase font-medium">Interactive Labs</span>
          </div>
          <div className="rounded-lg border border-border bg-base/80 p-4 text-center">
            <span className="font-display text-hero font-bold text-series-4 block">86+</span>
            <span className="text-label text-text-secondary text-xs uppercase font-medium">Glossary Terms</span>
          </div>
        </div>
      </div>

      {/* Quick Track Jump Pills */}
      <div className="mt-8 pt-6 border-t border-border/60 flex flex-wrap items-center gap-2">
        <span className="text-label text-text-secondary text-xs font-semibold uppercase mr-1">Quick Track Jump:</span>
        {LEARNING_TRACKS.map((track) => (
          <a
            key={track.id}
            href={`#track-${track.id}`}
            className="rounded-full border border-border bg-base px-3 py-1 text-label text-text-secondary hover:text-text-primary hover:border-accent hover:bg-accent/5 transition-all text-xs press-scale"
          >
            {track.title}
          </a>
        ))}
      </div>
    </div>
  );
}
