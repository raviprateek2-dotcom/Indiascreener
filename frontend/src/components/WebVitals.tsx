"use client";

/**
 * Reports Core Web Vitals to Umami as custom events (Prompt 12).
 *
 * Next.js exposes `useReportWebVitals` which fires for every CWV metric
 * (LCP, FID, CLS, FCP, TTFB, INP). We forward each to Umami so they
 * appear in the analytics dashboard alongside feature-usage events.
 *
 * Only fires in production (the Umami script isn't loaded in dev, so
 * the track calls no-op anyway — but this also avoids noise in the
 * console from the `useReportWebVitals` hook during development).
 *
 * Renders nothing; exists solely for the side-effect.
 */

import { useReportWebVitals } from "next/web-vitals";

export function WebVitals() {
  useReportWebVitals((metric) => {
    // Only report if Umami is loaded.
    if (typeof window === "undefined" || !window.umami) return;

    try {
      window.umami.track("web_vital", {
        name: metric.name,
        value: Math.round(metric.value),
        // metric.rating ("good" | "needs-improvement" | "poor") may not
        // exist on all Next.js versions' Metric type — cast defensively.
        rating: String((metric as Record<string, unknown>).rating ?? "unknown"),
      });
    } catch {
      // Analytics must never break the app.
    }
  });

  return null;
}
