/**
 * NAV history -- a plain SVG line, not the candlestick/OHLC machinery
 * in PriceChart.tsx. NAV is a single already-fetched close-only daily
 * series with no separate range-tab refetch needed (build_fund_detail
 * already returns up to 5y in one response), so a static polyline is
 * the honest match for what this data actually is — no live-charting
 * library, no client component needed at all.
 */

import { formatCurrency, formatDate } from "@/lib/format";

type NavPoint = { date: string; nav: number };

const WIDTH = 640;
const HEIGHT = 160;
const PADDING = 8;

export function NavChart({ history }: { history: NavPoint[] }) {
  if (history.length < 2) {
    return (
      <p className="text-body text-text-secondary">Not enough NAV history yet to chart.</p>
    );
  }

  const navs = history.map((p) => p.nav);
  const min = Math.min(...navs);
  const max = Math.max(...navs);
  const range = max - min || 1;

  const points = history
    .map((p, i) => {
      const x = PADDING + (i / (history.length - 1)) * (WIDTH - PADDING * 2);
      const y = HEIGHT - PADDING - ((p.nav - min) / range) * (HEIGHT - PADDING * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const first = history[0];
  const last = history[history.length - 1];

  return (
    <figure>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-40 w-full text-accent"
        role="img"
        aria-label={`NAV from ${formatCurrency(first.nav)} on ${formatDate(first.date)} to ${formatCurrency(last.nav)} on ${formatDate(last.date)}`}
      >
        <polyline
          points={points}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
      <figcaption className="flex justify-between pt-1 text-label text-text-secondary">
        <span>
          {formatDate(first.date)} · {formatCurrency(first.nav)}
        </span>
        <span>
          {formatDate(last.date)} · {formatCurrency(last.nav)}
        </span>
      </figcaption>
    </figure>
  );
}
