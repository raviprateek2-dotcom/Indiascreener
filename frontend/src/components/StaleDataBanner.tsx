/**
 * Stale-cache banner — BUILD_PLAN_V2 Prompt 19's "degraded states over
 * error pages."
 *
 * Several responses already carry a real `snapshot_refreshed_at` /
 * `refreshed_at` timestamp (the screener snapshot, the heatmap, market
 * movers) that nothing in the UI has ever surfaced — the age was
 * computed and shipped to the client on every request, silently
 * unused. This makes it visible: if the cache is old enough to matter,
 * say so and say how old, rather than presenting a stale snapshot as
 * if it were live.
 *
 * Server-renderable (no client JS needed): the "now" it compares
 * against is computed once at render time, same as every other
 * server-rendered timestamp on this site.
 */

import { formatRelativeAge, isStale } from "@/lib/format";

const DEFAULT_STALE_AFTER_HOURS = 20;

export function StaleDataBanner({
  refreshedAt,
  staleAfterHours = DEFAULT_STALE_AFTER_HOURS,
}: {
  refreshedAt: string | null;
  staleAfterHours?: number;
}) {
  if (!isStale(refreshedAt, staleAfterHours)) return null;

  const age = formatRelativeAge(refreshedAt);

  return (
    <p
      role="note"
      className="rounded-md border-l-4 border-warning bg-surface px-4 py-3 text-body text-text-secondary"
    >
      This data was last refreshed {age} — it may not reflect the most
      recent trading session.
    </p>
  );
}
