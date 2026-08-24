/**
 * Quick screens — Home-page preset screens with real live match count.
 */

import Link from "next/link";
import type { QuickScreen } from "@/lib/types";
import { Card } from "./Card";
import { Badge } from "./Badge";

function ScreenCard({ screen }: { screen: QuickScreen }) {
  return (
    <Link
      href={`/screener?share=${screen.slug}`}
      className="group block outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-lg"
    >
      <Card
        variant="interactive"
        padding="md"
        className="flex flex-col gap-2.5 h-full group-focus-visible:border-accent"
      >
        <div className="flex items-start justify-between gap-2">
          <span className="font-semibold text-sm text-text-primary group-hover:text-accent transition-colors">
            {screen.name}
          </span>
          {screen.match_count !== null ? (
            <Badge variant="accent" size="sm">
              {screen.match_count === 1 ? "1 match" : `${screen.match_count} matches`}
            </Badge>
          ) : (
            <span className="text-[10px] text-text-secondary">
              Match count unavailable
            </span>
          )}
        </div>

        <p className="text-xs text-text-secondary line-clamp-2 leading-relaxed">
          {screen.description}
        </p>

        <div className="mt-auto pt-2 flex items-center justify-between text-caption text-text-secondary">
          <span className="text-[11px] font-medium text-accent opacity-0 group-hover:opacity-100 transition-opacity">
            Run screen →
          </span>
          <span className="text-[10px] uppercase tracking-wider text-text-secondary/60">
            Preset
          </span>
        </div>
      </Card>
    </Link>
  );
}

export function QuickScreensGrid({ screens }: { screens: QuickScreen[] }) {
  if (screens.length === 0) return null;

  return (
    <section className="flex flex-col gap-4 pt-8" aria-labelledby="quick-screens-heading">
      <div className="flex items-baseline justify-between gap-4 border-b border-border/40 pb-3">
        <h2
          id="quick-screens-heading"
          className="font-display text-xl sm:text-2xl font-bold text-text-primary"
        >
          Quick screens
        </h2>
        <Link
          href="/screener"
          className="text-xs font-semibold text-accent hover:underline press-scale"
        >
          View all screener presets →
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {screens.map((screen) => (
          <ScreenCard key={screen.slug} screen={screen} />
        ))}
      </div>
    </section>
  );
}
