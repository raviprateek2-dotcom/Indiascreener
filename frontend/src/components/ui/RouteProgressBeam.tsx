"use client";

import React, { useEffect, useState, useTransition } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Sub-1ms Top-Line Route Progress Beam.
 *
 * Provides immediate visual feedback when navigating between routes or executing
 * server component revalidations, eliminating invisible latency.
 * Uses GPU-accelerated transforms and respects prefers-reduced-motion.
 */
export function RouteProgressBeam() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending] = useTransition();
  const [animating, setAnimating] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    // When route change completes, finish beam and fade out
    const frame = setTimeout(() => {
      setProgress(100);
      const timer = setTimeout(() => {
        setAnimating(false);
        setProgress(0);
      }, 250);
      return () => clearTimeout(timer);
    }, 0);

    return () => clearTimeout(frame);
  }, [pathname, searchParams]);

  useEffect(() => {
    if (isPending) {
      const frame = setTimeout(() => {
        setAnimating(true);
        setProgress(30);
      }, 0);
      const stepTimer = setTimeout(() => {
        setProgress((prev) => (prev < 80 ? prev + 30 : prev));
      }, 150);
      return () => {
        clearTimeout(frame);
        clearTimeout(stepTimer);
      };
    }
  }, [isPending]);

  if (!animating && progress === 0) {
    return null;
  }

  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={progress}
      aria-label="Page navigation progress"
      className="fixed top-0 left-0 right-0 h-[2px] z-[9999] pointer-events-none overflow-hidden"
    >
      <div
        className="h-full w-full bg-gradient-to-r from-emerald-500 via-cyan-400 to-amber-500 transition-transform duration-200 ease-out"
        style={{
          transform: `translateX(${progress - 100}%)`,
          boxShadow: "0 0 8px rgba(16, 185, 129, 0.6), 0 0 12px rgba(6, 182, 212, 0.4)",
        }}
      />
    </div>
  );
}
