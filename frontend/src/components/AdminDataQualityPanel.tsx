"use client";

/**
 * Data-quality review queue -- BUILD_PLAN.md Prompt 11. Defaults to
 * unreviewed flags (the actual work queue); marking one reviewed is the
 * only action here, matching app/services/admin.py's
 * list_data_quality_flags default.
 */

import { SkeletonLines } from "./Skeleton";
import { formatDate } from "@/lib/format";
import type { DataQualityFlag } from "@/lib/types";

export function AdminDataQualityPanel({
  flags,
  loading,
  error,
  reviewingId,
  onReview,
}: {
  flags: DataQualityFlag[] | null;
  loading: boolean;
  error: string | null;
  reviewingId: number | null;
  onReview: (flagId: number) => void;
}) {
  if (loading) return <SkeletonLines count={4} className="h-9 w-full" />;
  if (error) {
    return (
      <p
        role="alert"
        className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
      >
        {error}
      </p>
    );
  }
  if (!flags) return null;

  if (flags.length === 0) {
    return (
      <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
        No unreviewed data-quality flags.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-table-cell">
        <caption className="sr-only">Unreviewed data-quality flags, most recent first.</caption>
        <thead>
          <tr className="border-b border-border text-left">
            <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
              Company
            </th>
            <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
              Date
            </th>
            <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
              Field
            </th>
            <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
              Issue
            </th>
            <th scope="col" className="py-2 text-right text-label uppercase text-text-secondary">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {flags.map((flag) => (
            <tr key={flag.id} className="border-b border-border/40 last:border-b-0">
              <td className="py-3 pr-4 text-text-primary">{flag.symbol}</td>
              <td className="py-3 pr-4 tabular-nums text-text-secondary">
                {formatDate(flag.date)}
              </td>
              <td className="py-3 pr-4 text-text-primary">{flag.field}</td>
              <td className="py-3 pr-4 text-text-secondary">
                {flag.issue}
                {flag.raw_value ? (
                  <span className="text-text-secondary"> ({flag.raw_value})</span>
                ) : null}
              </td>
              <td className="py-3 text-right">
                <button
                  type="button"
                  onClick={() => onReview(flag.id)}
                  disabled={reviewingId === flag.id}
                  className="text-label uppercase text-text-secondary transition-colors hover:text-text-primary disabled:opacity-60"
                >
                  {reviewingId === flag.id ? "Marking…" : "Mark reviewed"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
