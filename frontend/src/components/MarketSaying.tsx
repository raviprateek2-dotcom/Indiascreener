"use client";

import { useEffect, useState } from "react";

import { MARKET_SAYINGS, sayingAt } from "@/lib/marketSayings";

interface MarketSayingProps {
  /** "centered" for loaders/empty states, "inline" for a quiet corner. */
  variant?: "centered" | "inline";
  /** Rotate to a new saying every N ms (loaders). Omit to keep one. */
  rotateMs?: number;
  className?: string;
}

/**
 * A single market aphorism, rendered subtly. Renders a stable saying on the
 * server (index 0) and picks a random one after hydration, so it never causes
 * an SSR mismatch. Purely decorative — never announced to screen readers as
 * anything more than the quiet quote it is.
 */
export function MarketSaying({ variant = "inline", rotateMs, className = "" }: MarketSayingProps) {
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(true);

  useEffect(() => {
    // Intentional: render a deterministic saying on the server (index 0) and
    // pick a random one only after hydration, so this never causes an SSR
    // mismatch. The one extra client render is the whole point.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIndex(Math.floor(Math.random() * MARKET_SAYINGS.length));
    if (!rotateMs) return;
    const id = setInterval(() => {
      // brief fade so the swap feels gentle, not a jump
      setShown(false);
      window.setTimeout(() => {
        setIndex((i) => (i + 1) % MARKET_SAYINGS.length);
        setShown(true);
      }, 320);
    }, rotateMs);
    return () => clearInterval(id);
  }, [rotateMs]);

  const s = sayingAt(index);

  if (variant === "centered") {
    return (
      <figure
        className={`mx-auto max-w-md text-center transition-opacity duration-300 ${
          shown ? "opacity-100" : "opacity-0"
        } ${className}`}
      >
        <blockquote className="font-display text-body italic text-text-secondary text-balance leading-relaxed">
          &ldquo;{s.quote}&rdquo;
        </blockquote>
        <figcaption className="mt-2 font-mono text-[11px] uppercase tracking-widest text-text-secondary/60">
          — {s.author}
        </figcaption>
      </figure>
    );
  }

  return (
    <figure
      className={`flex flex-col gap-1 border-l-2 border-accent/40 pl-4 ${className}`}
    >
      <blockquote className="font-display text-sm italic text-text-secondary leading-relaxed">
        &ldquo;{s.quote}&rdquo;
      </blockquote>
      <figcaption className="font-mono text-[10px] uppercase tracking-widest text-text-secondary/60">
        — {s.author}
      </figcaption>
    </figure>
  );
}
