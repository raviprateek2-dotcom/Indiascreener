"use client";

import Link from "next/link";
import { useState } from "react";
import { LEARNING_TRACKS } from "./learnData";

export function LearningTracksDeck() {
  const [selectedTrackId, setSelectedTrackId] = useState<string>(LEARNING_TRACKS[0].id);

  const activeTrack =
    LEARNING_TRACKS.find((t) => t.id === selectedTrackId) || LEARNING_TRACKS[0];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-section-heading text-text-primary">
          Structured Learning Tracks
        </h2>
        <p className="text-body text-text-secondary text-sm">
          Follow curated curricula designed by quantitative researchers and fundamental analysts.
        </p>
      </div>

      {/* Track Selector Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {LEARNING_TRACKS.map((track) => {
          const isSelected = track.id === selectedTrackId;
          return (
            <button
              key={track.id}
              type="button"
              onClick={() => setSelectedTrackId(track.id)}
              className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-all press-scale ${
                isSelected
                  ? "border-accent bg-accent/5 ring-1 ring-accent shadow-sm"
                  : "border-border bg-surface hover:border-border/80 hover:bg-elevated/40"
              }`}
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase text-accent font-mono">
                    {track.badge}
                  </span>
                  <span className="text-caption text-text-secondary text-xs">
                    {track.level}
                  </span>
                </div>
                <h3 className="font-display text-sm font-bold text-text-primary line-clamp-2">
                  {track.title}
                </h3>
              </div>
              <span className="text-caption text-text-secondary text-xs mt-3 pt-2 border-t border-border/40">
                {track.duration}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Track Detail Deck */}
      <div id={`track-${activeTrack.id}`} className="rounded-xl border border-border bg-surface p-6 flex flex-col gap-6 scroll-mt-24">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/50 pb-4">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="rounded bg-accent/10 px-2.5 py-0.5 text-label uppercase text-accent font-semibold">
                {activeTrack.badge} · {activeTrack.level}
              </span>
              <span className="text-label text-text-secondary">{activeTrack.duration}</span>
            </div>
            <h3 className="font-display text-section-heading text-text-primary mt-1">
              {activeTrack.title}
            </h3>
            <p className="text-body text-text-secondary text-sm max-w-2xl">
              {activeTrack.description}
            </p>
          </div>

          <div className="rounded-lg bg-elevated/60 p-3.5 border border-border/60 shrink-0 max-w-xs">
            <span className="text-label uppercase text-text-secondary text-xs font-medium block">
              Core Competency
            </span>
            <span className="text-caption text-text-primary text-xs font-medium mt-1 block">
              {activeTrack.competency}
            </span>
          </div>
        </div>

        {/* Modules List */}
        <div className="flex flex-col gap-3">
          <span className="text-label uppercase text-text-secondary font-semibold">
            Track Curriculum ({activeTrack.moduleSlugs.length} Modules)
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {activeTrack.moduleSlugs.map((slug, idx) => {
              const formattedTitle = slug
                .split("-")
                .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
                .join(" ");

              return (
                <Link
                  key={slug}
                  href={`/learn/${slug}`}
                  className="flex items-center justify-between rounded-lg border border-border/70 bg-elevated/30 p-4 transition-all hover:border-accent/40 hover:bg-elevated/70 group press-scale"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent/10 text-xs font-bold text-accent font-mono">
                      0{idx + 1}
                    </span>
                    <div className="flex flex-col">
                      <span className="text-body font-medium text-text-primary group-hover:text-accent transition-colors text-sm">
                        {formattedTitle}
                      </span>
                      <span className="text-caption text-text-secondary text-xs">
                        Educational Masterclass
                      </span>
                    </div>
                  </div>

                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    className="text-text-secondary group-hover:text-accent group-hover:translate-x-1 transition-all"
                  >
                    <polyline points="9 18 15 12 9 6"></polyline>
                  </svg>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
