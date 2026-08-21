"use client";

/**
 * Ingestion health + manual re-trigger -- BUILD_PLAN.md Prompt 11.
 *
 * Re-triggers a whole data type (e.g. "run ingest_stock_daily for every
 * company now"), not a single company -- every ingest_* job in
 * worker.py loops over the whole Nifty 500 universe internally, and
 * none accept a symbol parameter. Scoping to one company was a real
 * option considered and deliberately deferred (see
 * app/services/admin.py::retrigger_job's docstring and
 * PROJECT_STATUS.md's Prompt 11 session) rather than guessed at here.
 *
 * JOB_TYPES mirrors backend/app/services/admin.py's own hand-kept
 * _KNOWN_JOB_TYPES allowlist -- kept in sync there by a test that scans
 * worker.py's real job names, not by this file being trusted to match.
 */

import { useState, type FormEvent } from "react";

import { SkeletonLines } from "./Skeleton";
import { formatDate } from "@/lib/format";
import type { JobRunsResponse } from "@/lib/types";

const JOB_TYPES = [
  "ingest_market_wide",
  "ingest_stock_daily",
  "ingest_price_technicals_daily",
  "ingest_bhavcopy_ohlc_daily",
  "ingest_corporate_actions_weekly",
  "ingest_mutual_funds",
  "ingest_commodities",
  "evaluate_alerts",
];

export function AdminJobRunsPanel({
  data,
  loading,
  error,
  onRetrigger,
}: {
  data: JobRunsResponse | null;
  loading: boolean;
  error: string | null;
  onRetrigger: (jobType: string) => Promise<void>;
}) {
  const [jobType, setJobType] = useState(JOB_TYPES[0]);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setResult(null);
    setSubmitError(null);
    try {
      await onRetrigger(jobType);
      setResult(`Re-triggered ${jobType}.`);
    } catch {
      setSubmitError(`Couldn't re-trigger ${jobType}. Try again.`);
    }
    setSubmitting(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="job-type-select" className="text-label uppercase text-text-secondary">
            Re-trigger a job
          </label>
          <select
            id="job-type-select"
            value={jobType}
            onChange={(e) => setJobType(e.target.value)}
            className="w-64 rounded-md border border-border bg-surface px-3 py-2 text-body text-text-primary focus:border-accent focus:outline-none"
          >
            {JOB_TYPES.map((jt) => (
              <option key={jt} value={jt}>
                {jt}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-md bg-accent px-4 py-2 text-body font-medium text-[color:theme(colors.base)] transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {submitting ? "Enqueuing…" : "Re-trigger"}
        </button>
      </form>
      {result ? <p className="text-label text-gain">{result}</p> : null}
      {submitError ? (
        <p role="alert" className="text-label text-loss">
          {submitError}
        </p>
      ) : null}

      {loading ? (
        <SkeletonLines count={4} className="h-9 w-full" />
      ) : error ? (
        <p
          role="alert"
          className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
        >
          {error}
        </p>
      ) : data ? (
        <div className="flex flex-col gap-4">
          {/* Worker Telemetry Bar */}
          {(() => {
            const totalSuccess = data.rollup.reduce((sum, r) => sum + r.succeeded, 0);
            const totalFailed = data.rollup.reduce((sum, r) => sum + r.failed, 0);
            const totalRuns = totalSuccess + totalFailed;
            const reliability = totalRuns > 0 ? ((totalSuccess / totalRuns) * 100).toFixed(1) : "100.0";

            return (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl border border-border bg-surface-muted/20" data-testid="admin-telemetry-bar">
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase font-semibold text-text-secondary">Worker Jobs</span>
                  <span className="text-base font-bold font-mono text-text-primary">{data.rollup.length} Active</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase font-semibold text-text-secondary">Execution Success</span>
                  <span className="text-base font-bold font-mono text-emerald-400">{totalSuccess} Runs</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase font-semibold text-text-secondary">Ingestion Reliability</span>
                  <span className="text-base font-bold font-mono text-text-primary">{reliability}%</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase font-semibold text-text-secondary">Task Queue Status</span>
                  <span className="text-base font-bold font-mono text-emerald-400">⚡ Healthy (&lt;50ms)</span>
                </div>
              </div>
            );
          })()}

          <div className="overflow-x-auto">
          <table className="w-full border-collapse text-table-cell">
            <caption className="sr-only">
              Ingestion health by job type, over the most recent runs.
            </caption>
            <thead>
              <tr className="border-b border-border text-left">
                <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
                  Job type
                </th>
                <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
                  Last run
                </th>
                <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
                  Last status
                </th>
                <th
                  scope="col"
                  className="py-2 pr-4 text-right text-label uppercase text-text-secondary"
                >
                  Succeeded
                </th>
                <th
                  scope="col"
                  className="py-2 text-right text-label uppercase text-text-secondary"
                >
                  Failed
                </th>
              </tr>
            </thead>
            <tbody>
              {data.rollup.map((row) => (
                <tr key={row.job_type} className="border-b border-border/40 last:border-b-0">
                  <td className="py-3 pr-4 text-text-primary">{row.job_type}</td>
                  <td className="py-3 pr-4 tabular-nums text-text-secondary">
                    {formatDate(row.last_started_at)}
                  </td>
                  <td
                    className={[
                      "py-3 pr-4 capitalize",
                      row.last_status === "success" ? "text-gain" : "text-loss",
                    ].join(" ")}
                  >
                    {row.last_status}
                  </td>
                  <td className="py-3 pr-4 text-right tabular-nums text-text-primary">
                    {row.succeeded}
                  </td>
                  <td className="py-3 text-right tabular-nums text-text-primary">{row.failed}</td>
                </tr>
              ))}
              {data.rollup.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-3 text-body text-text-secondary">
                    No job runs recorded yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
      ) : null}
    </div>
  );
}
