"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { HeroSearch } from "@/components/HeroSearch";

const WORDS = [
  "Precision.",
  "Forensics.",
  "Alpha.",
  "Valuation.",
  "Clarity.",
  "Discipline.",
];

export function MarketsHero() {
  const [wordIdx, setWordIdx] = useState(0);
  const [displayedText, setDisplayedText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const fullWord = WORDS[wordIdx];
    const typingSpeed = isDeleting ? 25 : 45;

    const timer = setTimeout(() => {
      if (!isDeleting) {
        if (displayedText.length < fullWord.length) {
          setDisplayedText(fullWord.slice(0, displayedText.length + 1));
        } else {
          // Pause at end of word
          setTimeout(() => setIsDeleting(true), 1600);
        }
      } else {
        if (displayedText.length > 0) {
          setDisplayedText(fullWord.slice(0, displayedText.length - 1));
        } else {
          setIsDeleting(false);
          setWordIdx((prev) => (prev + 1) % WORDS.length);
        }
      }
    }, typingSpeed);

    return () => clearTimeout(timer);
  }, [displayedText, isDeleting, wordIdx]);

  return (
    <header className="relative flex flex-col gap-6 pb-6 pt-3 border-b border-border/80 mb-6 animate-fade-in">
      {/* Top 5D Holographic Terminal Pill */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-muted/80 border border-accent/30 text-[11px] font-semibold text-text-primary shadow-xs backdrop-blur-md">
          <span className="h-2 w-2 rounded-full bg-accent animate-pulse" />
          <span className="bg-gradient-to-r from-accent via-series-2 to-series-4 bg-clip-text text-transparent uppercase tracking-wider font-bold">
            TheScreener 2.0 Terminal
          </span>
          <span className="text-text-secondary">·</span>
          <span className="text-text-secondary text-[10px] hidden sm:inline">Institutional Precision for Indian Equities</span>
        </div>

        {/* Quick Nav Links */}
        <div className="flex items-center gap-2 text-xs">
          <Link
            href="/screener"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-border bg-surface hover:bg-elevated text-text-secondary hover:text-text-primary transition-colors"
          >
            <span>Screener</span>
          </Link>
          <Link
            href="/compare"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-border bg-surface hover:bg-elevated text-text-secondary hover:text-text-primary transition-colors"
          >
            <span>Compare</span>
          </Link>
          <Link
            href="/commodities"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-border bg-surface hover:bg-elevated text-text-secondary hover:text-text-primary transition-colors"
          >
            <span>Commodities</span>
          </Link>
        </div>
      </div>

      {/* Main Attention-Grabbing Hero & Typewriter Area */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="max-w-2xl">
          <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl text-text-primary leading-tight font-extrabold tracking-tight whitespace-nowrap">
            Financial intelligence for{" "}
            <span className="inline-block text-accent underline decoration-accent/40 underline-offset-4 font-extrabold min-w-[130px]">
              {displayedText}
            </span>
            <span className="typewriter-cursor" aria-hidden="true" />
          </h1>
          <p className="mt-3 text-sm text-text-secondary leading-relaxed">
            Because relying on Telegram tips is not an investment strategy. Get institutional forensic screening, 10-year audited financials, and zero broker noise.
          </p>

          {/* Quick Pulse Stat Badges */}
          <div className="mt-4 flex flex-wrap items-center gap-2 sm:gap-3 text-[11px] font-medium text-text-secondary">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface border border-border/80">
              <span className="h-1.5 w-1.5 rounded-full bg-gain-strong" />
              1,000+ Active Stocks
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface border border-border/80">
              <span className="h-1.5 w-1.5 rounded-full bg-info" />
              10Y Audited Financials
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface border border-border/80">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              42 Forensic Quality Checks
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface border border-border/80">
              <span className="h-1.5 w-1.5 rounded-full bg-series-4" />
              100% Ad-Free Terminal
            </span>
          </div>
        </div>

        {/* Global Hero Search Container */}
        <div className="w-full lg:w-80 shrink-0 flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
            Instant Equity &amp; Sector Search
          </span>
          <HeroSearch />
          <span className="text-[10px] text-text-secondary/70">
            Press <kbd className="font-mono px-1 py-0.5 rounded bg-surface border border-border text-[9px]">⌘K</kbd> or <kbd className="font-mono px-1 py-0.5 rounded bg-surface border border-border text-[9px]">/</kbd> anywhere to search
          </span>
        </div>
      </div>
    </header>
  );
}

