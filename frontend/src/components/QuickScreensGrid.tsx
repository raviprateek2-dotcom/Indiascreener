/**
 * Quick screens — BUILD_PLAN_V2 Prompt 19's home-page order.
 *
 * Every preset, with a real live match count computed against the
 * current cached snapshot (GET /screener/presets/live) — "quick"
 * access to a real screen, not a name with an unverified promise
 * behind it. Clicking a card runs the same preset a person would get
 * by loading it in the screener itself, via the same `?share=` URL
 * scheme community screens and presets already use (a preset's
 * `share_slug` resolves identically either way — see
 * scripts/seed_presets.py's own docstring).
 *
 * Server component: nothing here is interactive, so it costs no
 * client JavaScript.
 */

import Link from "next/link";

import type { QuickScreen } from "@/lib/types";

function ScreenCard({ screen }: { screen: QuickScreen }) {
  return (
    <Link
      href={`/screener?share=${screen.slug}`}
      className="flex flex-col gap-2 rounded-md border border-border bg-surface p-4 transition-colors hover:border-accent"
    >
      <span className="text-body font-medium text-text-primary">{screen.name}</span>
      <span className="text-label text-text-secondary">{screen.description}</span>
      <span className="mt-auto pt-2 text-label uppercase tabular-nums text-text-secondary">
        {screen.match_count === null
          ? "Match count unavailable"
          : `${screen.match_count} match${screen.match_count === 1 ? "" : "es"}`}
      </span>
    </Link>
  );
}

export function QuickScreensGrid({ screens }: { screens: QuickScreen[] }) {
  if (screens.length === 0) return null;

  return (
    <section className="flex flex-col gap-5 pt-10" aria-labelledby="quick-screens-heading">
      <h2
        id="quick-screens-heading"
        className="font-display text-section-heading text-text-primary"
      >
        Quick screens
      </h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {screens.map((screen) => (
          <ScreenCard key={screen.slug} screen={screen} />
        ))}
      </div>
    </section>
  );
}
