"use client";

import { formatDate } from "@/lib/format";
import type { AnnouncementRecord } from "@/lib/types";

export function Announcements({ records }: { records: AnnouncementRecord[] }) {
  if (records.length === 0) return null;

  return (
    <section className="flex flex-col gap-4 pt-10" aria-labelledby="ann-heading">
      <h2
        id="ann-heading"
        className="font-display text-section-heading text-text-primary"
      >
        Announcements
      </h2>
      <ul className="flex flex-col gap-0">
        {records.map((r, i) => (
          <li
            key={i}
            className="flex items-baseline justify-between gap-4 border-b border-border/40 py-3 last:border-b-0"
          >
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              {r.source_url ? (
                <a
                  href={r.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="truncate text-body text-text-primary underline decoration-border underline-offset-4 transition-colors hover:decoration-accent"
                >
                  {r.title}
                </a>
              ) : (
                <span className="truncate text-body text-text-primary">{r.title}</span>
              )}
              <span className="text-label text-text-secondary">{r.category}</span>
            </div>
            <span className="shrink-0 tabular-nums text-label text-text-secondary">
              {formatDate(r.date)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
