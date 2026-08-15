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

import { useCallback, useEffect, useRef, useState } from "react";

import { trackMetricTooltip } from "@/lib/analytics";
import { fetchGlossaryTerm } from "@/lib/session";
import type { GlossaryTerm } from "@/lib/types";

import { Popover } from "./Popover";

function InfoGlyph() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="8" cy="4.8" r="0.9" fill="currentColor" />
      <rect x="7.25" y="7" width="1.5" height="5" rx="0.6" fill="currentColor" />
    </svg>
  );
}

type MetricLabelProps = {
  /** The METRICS registry key / glossary slug, e.g. "pe", "roe". */
  metric: string;
  /** The visible label text, e.g. "P/E". */
  label: string;
  className?: string;
  /**
   * Set false to render only the info affordance, with `label` used
   * solely for the accessible name — for RuleBuilder's metric `<select>`,
   * where the display name is already visible as the selected option and
   * repeating it beside the select would be redundant. A popover can't
   * live inside an `<option>` (per docs/PROMPT8_PLAN.md Slice C), so the
   * affordance sits beside the select instead, describing whichever
   * metric is currently chosen.
   */
  showLabel?: boolean;
};

export function MetricLabel({ metric, label, className = "", showLabel = true }: MetricLabelProps) {
  const [term, setTerm] = useState<GlossaryTerm | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Guards against a second concurrent fetch if the popover is closed
  // and reopened before the first request resolves -- state alone
  // (`term || loading`) can't do this because `loading` only updates on
  // the next render, one tick after the check would need it.
  const requestedRef = useRef(false);

  useEffect(() => {
    requestedRef.current = false;
    setTerm(null); // eslint-disable-line react-hooks/set-state-in-effect -- reset on metric change
    setError(null); // eslint-disable-line react-hooks/set-state-in-effect -- reset on metric change
  }, [metric]);

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open || requestedRef.current) return;
      trackMetricTooltip(metric);
      requestedRef.current = true;
      setError(null);
      fetchGlossaryTerm(metric)
        .then(setTerm)
        .catch(() => {
          requestedRef.current = false; // allow a retry on next open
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
