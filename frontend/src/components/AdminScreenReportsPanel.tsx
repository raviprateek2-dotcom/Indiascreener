"use client";

/**
 * Screen-report review queue -- Prompt 17 Slice C's admin moderation
 * half. Backend has been ready since that slice (admin.py's
 * screen-reports endpoints); this is the first frontend consumer.
 *
 * Takedown gets a plain inline "Are you sure?" reveal, not
 * AdminAccountsPanel's typed-confirmation -- takedown only sets
 * is_public=false (the screen and its data survive, and the owner can
 * re-publish later), a different risk class than account deletion,
 * which is the one action here that earns typing something out.
 * Dismiss changes nothing about the screen itself, so it's a plain
 * immediate click, same tier as Disable/Reactivate below.
 */

import { useState } from "react";

import { SkeletonLines } from "./Skeleton";
import { formatDate } from "@/lib/format";
import type { ScreenReport } from "@/lib/types";

export function AdminScreenReportsPanel({
  reports,
  loading,
  error,
  busyId,
  actionError,
  onTakedown,
  onDismiss,
}: {
  reports: ScreenReport[] | null;
  loading: boolean;
  error: string | null;
  busyId: number | null;
  actionError: string | null;
  onTakedown: (reportId: number) => void;
  onDismiss: (reportId: number) => void;
}) {
  const [confirmingId, setConfirmingId] = useState<number | null>(null);

  return (
    <div className="flex flex-col gap-4">
      {actionError ? (
        <p role="alert" className="text-label text-loss">
          {actionError}
        </p>
      ) : null}

      {loading ? (
        <SkeletonLines count={3} className="h-9 w-full" />
      ) : error ? (
        <p
          role="alert"
          className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
        >
          {error}
        </p>
      ) : reports ? (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-table-cell">
            <caption className="sr-only">Pending screen reports, most recent first.</caption>
            <thead>
              <tr className="border-b border-border text-left">
                <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
                  Screen
                </th>
                <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
                  Reason
                </th>
                <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
                  Reported
                </th>
                <th scope="col" className="py-2 text-right text-label uppercase text-text-secondary">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {reports.map((report) => (
                <tr key={report.id} className="border-b border-border/40 last:border-b-0">
                  <td className="py-3 pr-4 text-text-primary">
                    {report.screen_name ?? (
                      <span className="italic text-text-secondary">
                        (deleted — {report.screen_id})
                      </span>
                    )}
                  </td>
                  <td className="max-w-xs py-3 pr-4 text-text-secondary">{report.reason}</td>
                  <td className="py-3 pr-4 tabular-nums text-text-secondary">
                    {formatDate(report.created_at)}
                  </td>
                  <td className="py-3 text-right">
                    <div className="flex flex-wrap justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => onDismiss(report.id)}
                        disabled={busyId === report.id}
                        className="text-label uppercase text-text-secondary transition-colors hover:text-text-primary disabled:opacity-60"
                      >
                        Dismiss
                      </button>
                      {confirmingId === report.id ? (
                        <span className="flex items-center gap-2">
                          <span className="text-label text-text-secondary">Take down?</span>
                          <button
                            type="button"
                            onClick={() => {
                              onTakedown(report.id);
                              setConfirmingId(null);
                            }}
                            disabled={busyId === report.id}
                            className="rounded-md bg-loss px-2 py-1 text-label uppercase text-[color:theme(colors.base)] disabled:opacity-40"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmingId(null)}
                            className="text-label uppercase text-text-secondary"
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmingId(report.id)}
                          disabled={busyId === report.id}
                          className="text-label uppercase text-text-secondary transition-colors hover:text-loss disabled:opacity-60"
                        >
                          Take down
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {reports.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-3 text-body text-text-secondary">
                    No pending reports.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
