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
    <header className="relative flex flex-col gap-5 pb-6 pt-3 border-b border-border/80 mb-6 animate-fade-in">
      {/* Quick Nav Links */}
      <div className="flex items-center justify-end gap-2 text-xs">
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

      {/* Main Attention-Grabbing Hero & Typewriter Area */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl text-text-primary leading-tight font-extrabold tracking-tight whitespace-nowrap">
              Financial intelligence for{" "}
              <span className="inline-block text-accent underline decoration-accent/40 underline-offset-4 font-extrabold min-w-[130px]">
                {displayedText}
              </span>
              <span className="typewriter-cursor" aria-hidden="true" />
            </h1>
          </div>
        </div>

        {/* Global Big Hero Search Container */}
        <div className="w-full">
          <HeroSearch size="lg" showChips={true} />
        </div>
      </div>
    </header>
  );
}

