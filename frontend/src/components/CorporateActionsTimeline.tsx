/**
 * Corporate actions — BUILD_PLAN.md Prompt 5, section 6.
 *
 * A dated timeline rather than a table: these are discrete events with
 * an inherent chronology, and grouping by year makes "what happened
 * recently" and "how regularly does this company pay out" both readable
 * at a glance. Editorial layout per docs/DESIGN_SYSTEM.md — density
 * serves the financials table, not this.
 *
 * Newest first, which inverts the backend's ascending order. That's a
 * display choice: the API returns chronological order because that's the
 * natural storage order, but a reader arriving at this section wants the
 * most recent action first.
 *
 * `ratio_or_amount` is rendered exactly as reported. The source mixes
 * formats — a ratio like "1:1", a percentage, a rupee figure — and
 * coercing them into a single numeric type would invent precision that
 * isn't in the data.
 *
 * The price-chart overlay of these same events belongs with the
 * candlestick chart, not here.
 */

import { EM_DASH, formatDate } from "@/lib/format";
import type { CorporateAction } from "@/lib/types";

function yearOf(isoDate: string): string {
  // Slicing beats `new Date().getFullYear()` here: the API returns plain
  // ISO dates, and parsing them into a Date drags in timezone shifts
  // that can move a 1 January action into the previous year.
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

export function CorporateActionsTimeline({
  actions,
}: {
  actions: CorporateAction[];
}) {
  const groups = groupByYearDescending(actions);

  return (
    <section
      className="flex flex-col gap-5 pt-10"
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
        <div className="flex flex-col gap-6">
          {groups.map((group) => (
            <div key={group.year} className="flex flex-col gap-2">
              <h3 className="text-label uppercase tabular-nums text-text-secondary">
                {group.year}
              </h3>
              <ul className="flex flex-col border-l border-border">
                {group.actions.map((action) => (
                  <li
                    key={`${action.action_date}-${action.type}-${action.ratio_or_amount ?? ""}`}
                    className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-2.5 pl-4"
                  >
                    <span className="w-28 shrink-0 text-table-cell tabular-nums text-text-secondary">
                      {formatDate(action.action_date)}
                    </span>
                    <span className="rounded border border-border px-2 py-0.5 text-label uppercase text-text-secondary">
                      {action.type}
                    </span>
                    <span className="text-body tabular-nums text-text-primary">
                      {action.ratio_or_amount ?? EM_DASH}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
