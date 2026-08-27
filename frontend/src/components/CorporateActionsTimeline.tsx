"use client";

import { EM_DASH, formatDate } from "@/lib/format";
import type { CorporateAction } from "@/lib/types";

function yearOf(isoDate: string): string {
  return isoDate.slice(0, 4);
}

function groupByYearDescending(
  actions: CorporateAction[],
): { year: string; actions: CorporateAction[] }[] {
  const sorted = [...actions].sort((a, b) =>
    b.action_date.localeCompare(a.action_date),
  );

  const groups: { year: string; actions: CorporateAction[] }[] = [];
  for (const action of sorted) {
    const year = yearOf(action.action_date);
    const current = groups[groups.length - 1];
    if (current && current.year === year) {
      current.actions.push(action);
    } else {
      groups.push({ year, actions: [action] });
    }
  }
  return groups;
}

const TYPE_STYLES: Record<string, { bg: string; text: string; border: string }> = {
  dividend: { bg: "bg-gain/10", text: "text-gain-strong", border: "border-gain/30" },
  bonus: { bg: "bg-accent/15", text: "text-accent", border: "border-accent/30" },
  split: { bg: "bg-series-3/15", text: "text-series-3", border: "border-series-3/30" },
  rights: { bg: "bg-surface-elevated", text: "text-text-primary", border: "border-border" },
};

export function CorporateActionsTimeline({
  actions,
}: {
  actions: CorporateAction[];
}) {
  const groups = groupByYearDescending(actions);

  return (
    <div
      className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 sm:p-6 shadow-xs"
      aria-labelledby="corporate-actions-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3">
        <div>
          <h3
            id="corporate-actions-heading"
            className="font-display text-base font-bold text-text-primary"
          >
            Chronological Corporate Actions Registry
          </h3>
          <p className="text-xs text-text-secondary mt-0.5">
            Historical stock splits, bonus shares, rights issues, and corporate schemes
          </p>
        </div>
        <span className="text-xs font-mono text-text-secondary px-2 py-0.5 rounded bg-surface-muted border border-border">
          {actions.length} Total Events
        </span>
      </div>

      {groups.length === 0 ? (
        <p className="rounded-lg border border-border bg-surface-muted/30 p-4 text-xs text-text-secondary">
          No corporate actions or splits have been recorded for this company.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border/80">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-muted border-b border-border/80 text-text-secondary">
              <tr>
                <th className="whitespace-nowrap px-4 py-2.5 font-semibold uppercase">Year</th>
                <th className="whitespace-nowrap px-4 py-2.5 font-semibold uppercase">Execution Date</th>
                <th className="whitespace-nowrap px-4 py-2.5 font-semibold uppercase">Action Type</th>
                <th className="whitespace-nowrap px-4 py-2.5 font-semibold uppercase">Ratio / Term</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40 bg-surface">
              {groups.map((group) =>
                group.actions.map((action, idx) => {
                  const style = TYPE_STYLES[action.type.toLowerCase()] || {
                    bg: "bg-surface-muted",
                    text: "text-text-secondary",
                    border: "border-border",
                  };

                  return (
                    <tr
                      key={`${action.action_date}-${action.type}-${action.ratio_or_amount ?? ""}-${idx}`}
                      className="hover:bg-base/30 transition-colors"
                    >
                      <td className="whitespace-nowrap px-4 py-2.5 tabular-nums font-mono font-bold text-text-primary">
                        {idx === 0 ? group.year : ""}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-text-secondary">
                        {formatDate(action.action_date)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <span
                          className={`inline-flex items-center rounded px-2 py-0.5 text-[10px] font-bold uppercase border ${style.bg} ${style.text} ${style.border}`}
                        >
                          {action.type}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 tabular-nums font-mono font-semibold text-text-primary">
                        {action.ratio_or_amount ?? EM_DASH}
                      </td>
                    </tr>
                  );
                }),
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

