/**
 * Corporate actions — BUILD_PLAN.md Prompt 5, section 6.
 *
 * Compact horizontal table grouped by year, newest first. Each action
 * is a single row: date | type | value — dense enough that a 20-year
 * history fits without dominating the page.
 */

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

const TYPE_COLORS: Record<string, string> = {
  dividend: "text-gain",
  bonus: "text-accent",
  split: "text-accent",
  rights: "text-text-primary",
};

export function CorporateActionsTimeline({
  actions,
}: {
  actions: CorporateAction[];
}) {
  const groups = groupByYearDescending(actions);

  return (
    <section
      className="flex flex-col gap-4 pt-0"
      aria-labelledby="corporate-actions-heading"
    >
      <h2
        id="corporate-actions-heading"
        className="font-display text-section-heading text-text-primary"
      >
        Corporate actions
      </h2>

      {groups.length === 0 ? (
        <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
          No corporate actions have been ingested for this company yet.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-border bg-elevated text-label uppercase text-text-secondary">
                <th className="whitespace-nowrap px-4 py-2 font-semibold">Year</th>
                <th className="whitespace-nowrap px-4 py-2 font-semibold">Date</th>
                <th className="whitespace-nowrap px-4 py-2 font-semibold">Type</th>
                <th className="whitespace-nowrap px-4 py-2 font-semibold">Value</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((group) =>
                group.actions.map((action, idx) => (
                  <tr
                    // action_date+type+ratio_or_amount alone isn't always
                    // unique -- some companies have two real, distinct
                    // corporate actions recorded for the same date/type/
                    // amount (e.g. separate announcement/record rows for
                    // the same interim dividend), which produced a real
                    // "duplicate key" React warning. idx is a safe
                    // tiebreaker here since it's stable within the render
                    // and each group's actions correspond to a single
                    // year, so no cross-group collision risk.
                    key={`${action.action_date}-${action.type}-${action.ratio_or_amount ?? ""}-${idx}`}
                    className="border-b border-border last:border-0 hover:bg-elevated/50"
                  >
                    <td className="whitespace-nowrap px-4 py-2 tabular-nums text-table-cell text-text-secondary">
                      {idx === 0 ? group.year : ""}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 tabular-nums text-table-cell text-text-secondary">
                      {formatDate(action.action_date)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2">
                      <span
                        className={`text-table-cell font-medium uppercase ${TYPE_COLORS[action.type.toLowerCase()] ?? "text-text-secondary"}`}
                      >
                        {action.type}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 tabular-nums text-table-cell text-text-primary">
                      {action.ratio_or_amount ?? EM_DASH}
                    </td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
