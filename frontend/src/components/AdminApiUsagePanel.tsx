"use client";

/**
 * IndianAPI budget usage this month vs. the configured monthly limit --
 * BUILD_PLAN.md Prompt 11. The same figures app/services/indianapi/
 * budget.py's governor already acts on (Prompt 3), surfaced here rather
 * than only being visible via ops.api_usage_log itself.
 */

import { SkeletonLines } from "./Skeleton";
import { formatPercent } from "@/lib/format";
import type { ApiUsageResponse } from "@/lib/types";

export function AdminApiUsagePanel({
  data,
  loading,
  error,
}: {
  data: ApiUsageResponse | null;
  loading: boolean;
  error: string | null;
}) {
  if (loading) return <SkeletonLines count={3} className="h-9 w-full" />;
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
  if (!data) return null;

  const overSoftLimit =
    data.budget_used_pct !== null && data.budget_used_pct >= data.soft_limit_pct;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
        <span className="text-label uppercase text-text-secondary">{data.month}</span>
        <span className="tabular-nums text-body text-text-primary">
          {data.total_requests.toLocaleString("en-IN")} / {data.monthly_budget.toLocaleString("en-IN")}{" "}
          requests
        </span>
        <span
          className={[
            "tabular-nums text-body font-medium",
            overSoftLimit ? "text-loss" : "text-text-primary",
          ].join(" ")}
        >
          {data.budget_used_pct === null ? "—" : formatPercent(data.budget_used_pct, 1)} used
        </span>
      </div>
      {overSoftLimit ? (
        <p
          role="alert"
          className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
        >
          Past the {formatPercent(data.soft_limit_pct, 0)} soft limit -- the budget governor has
          started degrading lower-priority refreshes (app/services/indianapi/budget.py).
        </p>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-table-cell">
          <caption className="sr-only">Requests this month by endpoint.</caption>
          <thead>
            <tr className="border-b border-border text-left">
              <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
                Endpoint
              </th>
              <th
                scope="col"
                className="py-2 text-right text-label uppercase text-text-secondary"
              >
                Requests
              </th>
            </tr>
          </thead>
          <tbody>
            {data.by_endpoint.map((row) => (
              <tr key={row.endpoint} className="border-b border-border/40 last:border-b-0">
                <td className="py-3 pr-4 text-text-primary">{row.endpoint}</td>
                <td className="py-3 text-right tabular-nums text-text-primary">
                  {row.request_count.toLocaleString("en-IN")}
                </td>
              </tr>
            ))}
            {data.by_endpoint.length === 0 ? (
              <tr>
                <td colSpan={2} className="py-3 text-body text-text-secondary">
                  No requests logged this month yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
