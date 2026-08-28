"use client";

import { MarketSaying } from "./MarketSaying";
import { TheScreenerMark } from "./TheScreenerMark";

interface BrandLoaderProps {
  /** Announced to screen readers; not shown visually. */
  label?: string;
  /** Show a rotating market saying beneath the mark. */
  saying?: boolean;
  /** Pixel size of the logo mark. */
  size?: number;
  className?: string;
}

/**
 * The branded loading indicator: the TheScreener logo mark inside a slowly
 * rotating accent ring, with an optional market aphorism. Motion is gated
 * behind `motion-safe:` so it holds still for reduced-motion users.
 */
export function BrandLoader({
  label = "Loading",
  saying = true,
  size = 46,
  className = "",
}: BrandLoaderProps) {
  const ring = size + 22;
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-6 py-16 ${className}`}
    >
      <div className="relative flex items-center justify-center" style={{ width: ring, height: ring }}>
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full border-2 border-accent/15 border-t-accent motion-safe:animate-spin"
        />
        <TheScreenerMark sizePx={size} />
      </div>
      <span className="sr-only">{label}…</span>
      {saying ? <MarketSaying variant="centered" rotateMs={4200} /> : null}
    </div>
  );
}
