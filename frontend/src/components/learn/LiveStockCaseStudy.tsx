"use client";

import Link from "next/link";
import type { LiveStockCaseStudyData } from "./learnData";

export function LiveStockCaseStudy({ data }: { data: LiveStockCaseStudyData }) {
  return (
    <div className="my-8 rounded-xl border border-accent/30 bg-surface p-6 flex flex-col gap-6 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-border/50 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-accent/10 px-2.5 py-0.5 text-label uppercase text-accent font-semibold">
              Live Market Case Study
            </span>
            <span className="text-label text-text-secondary">Nifty 500 Fundamentals</span>
          </div>
          <h3 className="font-display text-section-heading text-text-primary mt-1.5">
            {data.title}
          </h3>
          <p className="text-body text-text-secondary text-sm mt-0.5">
            {data.subtitle}
          </p>
        </div>
      </div>

      {/* Companies Comparison Deck */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {data.companies.map((comp) => (
          <div
            key={comp.symbol}
            className="flex flex-col justify-between rounded-lg border border-border/80 bg-elevated/40 p-5 gap-4"
          >
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="font-display text-card-heading text-text-primary">
                    {comp.name}
                  </h4>
                  <span className="text-caption text-text-secondary font-mono">
                    NSE: {comp.symbol}
                  </span>
                </div>
                <span className="rounded bg-accent/10 px-2 py-0.5 text-label font-medium text-accent">
                  {comp.badge}
                </span>
              </div>

              {/* Metric Chips */}
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/40">
                {comp.metrics.map((m) => (
                  <div key={m.label} className="flex flex-col">
                    <span className="text-caption text-text-secondary text-xs">{m.label}</span>
                    <span
                      className={`text-body font-semibold tabular-nums ${
                        m.isHighlight ? "text-accent" : "text-text-primary"
                      }`}
                    >
                      {m.value}
                    </span>
                  </div>
                ))}
              </div>

              <p className="text-caption text-text-secondary text-xs leading-relaxed border-t border-border/40 pt-2">
                {comp.verdict}
              </p>
            </div>

            <Link
              href={`/stocks/${comp.symbol.toLowerCase()}`}
              className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-caption font-medium text-text-primary hover:border-accent/40 hover:text-accent transition-colors"
            >
              <span>View {comp.symbol} Full Dossier</span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="9 18 15 12 9 6"></polyline>
              </svg>
            </Link>
          </div>
        ))}
      </div>

      {/* 1-Click Screener Bridge */}
      {data.screenerDsl && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-accent/5 rounded-lg p-4 border border-accent/20">
          <div className="flex items-center gap-2">
            <span className="text-accent text-lg">⚡</span>
            <div>
              <span className="text-body font-medium text-text-primary block text-sm">
                {data.screenerTitle || "Run this Screen Live"}
              </span>
              <span className="text-caption text-text-secondary text-xs font-mono">
                Query: {data.screenerDsl}
              </span>
            </div>
          </div>
          <Link
            href={`/screener?q=${encodeURIComponent(data.screenerDsl)}`}
            className="shrink-0 rounded-md bg-accent px-4 py-2 text-label font-medium text-accent-contrast hover:bg-accent-muted transition-colors press-scale"
          >
            Launch Screener →
          </Link>
        </div>
      )}
    </div>
  );
}
