"use client";

/**
 * The label for any screener metric, everywhere one appears: screener
 * result headers, the financials/compare table row labels, watchlist
 * column headers. Wraps the metric's own display name (passed in, not
 * re-derived — callers already have it from ScreenerMetric.display_name
 * / METRICS) with a Popover affordance that fetches its glossary
 * definition on first open, per docs/PROMPT8_PLAN.md Slice C.
 *
 * `metric` doubles as the glossary slug — every app/services/screener/
 * metrics.py METRICS key is guaranteed a matching content.glossary_terms
 * row by backend/tests/test_metrics_glossary_coverage.py, so a failed
 * fetch here means a real backend problem, not a missing-content one,
 * and is shown as such rather than silently hidden.
 *
 * **No link to a full glossary-entry page.** docs/PROMPT8_PLAN.md's
 * Slice C spec calls for "links through to the full glossary entry,"
 * but Slice D — which owns the Learn section's routes — hasn't been
 * built yet, and its own spec only commits to `/learn/[slug]` for
 * *articles*, not individual glossary terms; a link today would 404.
 * Substituted with `long_explanation` rendered inline alongside
 * `short_definition` when present, which is short enough (a sentence
 * or two, per the content-review discipline in scripts/seed_glossary.py)
 * that this isn't a real loss of information — just not a separate
 * page. Revisit once Slice D defines a real glossary-term route.
 */

import { useCallback, useRef, useState } from "react";

import { trackMetricTooltip } from "@/lib/analytics";
import { fetchGlossaryTerm } from "@/lib/session";
import type { GlossaryTerm } from "@/lib/types";

import { Popover } from "./Popover";

function InfoGlyph() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  );
}

export type MetricLabelProps = {
  /** The METRICS registry key / glossary slug, e.g. "pe", "roe". */
  metric: string;
  /** The visible label text, e.g. "P/E". */
  label: string;
  className?: string;
  /**
   * Whether to render the label text itself (default true) or only the
   * (i) info affordance. The fundamental screener rule builder uses
   * `showLabel={false}` because the `<select>` already displays the
   * label text as its chosen option, but a nested `<Popover>` cannot
   * live inside an `<option>` (per docs/PROMPT8_PLAN.md Slice C), so the
   * affordance sits beside the select instead, describing whichever
   * metric is currently chosen.
   */
  showLabel?: boolean;
};

export function MetricLabel({ metric, label, className = "", showLabel = true }: MetricLabelProps) {
  const [term, setTerm] = useState<GlossaryTerm | null>(null);
  const [error, setError] = useState<string | null>(null);
  const requestedMetricRef = useRef<string | null>(null);

  const [prevMetric, setPrevMetric] = useState(metric);
  if (metric !== prevMetric) {
    setPrevMetric(metric);
    setTerm(null);
    setError(null);
  }

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open || requestedMetricRef.current === metric) return;
      trackMetricTooltip(metric);
      requestedMetricRef.current = metric;
      setError(null);
      fetchGlossaryTerm(metric)
        .then(setTerm)
        .catch(() => {
          requestedMetricRef.current = null; // allow a retry on next open
          setError("Couldn't load this definition.");
        });
    },
    [metric],
  );

  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      {showLabel ? <span>{label}</span> : null}
      <Popover
        trigger={<InfoGlyph />}
        triggerLabel={`Definition of ${label}`}
        onOpenChange={handleOpenChange}
      >
        {error ? (
          <p role="alert" className="text-body text-text-secondary">
            {error}
          </p>
        ) : term ? (
          <div className="flex flex-col gap-1.5">
            <p className="font-medium text-body text-text-primary">{term.term}</p>
            <p className="text-body text-text-secondary">{term.short_definition}</p>
            {term.long_explanation ? (
              <p className="text-body text-text-secondary">{term.long_explanation}</p>
            ) : null}
          </div>
        ) : (
          <p className="text-body text-text-secondary">Loading…</p>
        )}
      </Popover>
    </span>
  );
}
