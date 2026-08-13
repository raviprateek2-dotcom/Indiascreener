"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export function HeroSearch() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  function triggerSearch() {
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "k", metaKey: true })
    );
  }

  return (
    <div className="flex w-full flex-col items-center gap-6">
      <div
        className="group flex w-full max-w-2xl cursor-text items-center gap-3 rounded-full border border-border/60 bg-surface/80 px-6 py-4 shadow-sm transition-all hover:border-accent hover:shadow-md backdrop-blur-sm"
        onClick={triggerSearch}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-6 w-6 text-text-secondary group-hover:text-accent transition-colors"
        >
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <span className="flex-1 text-left text-lg text-text-secondary">
          Search for companies, screens, or features...
        </span>
        {mounted && (
          <kbd className="hidden rounded-md border border-border bg-base px-2 py-1 font-mono text-sm text-text-secondary sm:inline-block">
            {navigator.userAgent.includes("Mac") ? "⌘K" : "Ctrl K"}
          </kbd>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <span className="text-label text-text-secondary">Trending:</span>
        <div className="flex gap-2">
          {["TCS", "RELIANCE", "INFY", "HDFCBANK"].map((ticker) => (
            <button
              key={ticker}
              type="button"
              onClick={triggerSearch}
              className="rounded-full border border-border bg-surface px-3 py-1 text-sm text-text-primary transition-colors hover:border-accent hover:text-accent"
            >
              {ticker}
            </button>
          ))}
        </div>
      </div>
      
      <p className="text-sm text-text-secondary mt-2">
        <Link href="/signup" className="text-accent hover:underline">Create a free account</Link> to save your favorite screens and track your portfolio.
      </p>
    </div>
  );
}
