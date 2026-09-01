"use client";

import { useState } from "react";
import {
  evaluateClientVectorQuery,
  getGlobalClientVectorCache,
} from "@/lib/vectorCache";

interface ScreenerUniverseStatsProps {
  totalMatches?: number;
  activeFilterCount?: number;
  className?: string;
}

export function ScreenerUniverseStats({
  totalMatches,
  activeFilterCount = 0,
  className = "",
}: ScreenerUniverseStatsProps) {
  const cache = getGlobalClientVectorCache();
  const totalUniverse = cache.totalEquities;

  const [benchmarkResult, setBenchmarkResult] = useState<{
    runs: number;
    avgLatencyMs: number;
    totalMatches: number;
  } | null>(null);
  const [isRunningBenchmark, setIsRunningBenchmark] = useState(false);

  function runBenchmark() {
    setIsRunningBenchmark(true);
    setTimeout(() => {
      const runs = 100;
      const t0 = performance.now();
      let lastMatches = 0;

      for (let r = 0; r < runs; r++) {
        const res = evaluateClientVectorQuery(
          cache,
          [
            { metric: "roce", operator: "gte", value: 20.0 },
            { metric: "pe", operator: "lte", value: 35.0 },
            { metric: "delivery_pct", operator: "gte", value: 50.0 },
          ],
          "AND",
        );
        lastMatches = res.totalMatches;
      }

      const totalElapsed = performance.now() - t0;
      const avgLatencyMs = Math.round((totalElapsed / runs) * 100) / 100;

      setBenchmarkResult({
        runs,
        avgLatencyMs,
        totalMatches: lastMatches,
      });
      setIsRunningBenchmark(false);
    }, 50);
  }

  return (
    <div
      className={`flex flex-col gap-3 rounded-xl border border-border bg-elevated/20 p-4 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Universe Size & Engine Badges */}
        <div className="flex flex-wrap items-center gap-2 text-caption">
          <div className="flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 font-semibold text-text-primary">
            <span className="h-2 w-2 rounded-full bg-gain animate-pulse" />
            <span>{totalUniverse.toLocaleString("en-IN")} Equities Indexed</span>
          </div>

          <div className="flex items-center gap-1.5 rounded-md border border-accent/20 bg-accent/10 px-2.5 py-1 font-medium text-accent">
            <span>⚡</span>
            <span>Vectorized In-Memory Cache Active</span>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-text-secondary">
            <span>📅</span>
            <span>EOD Bhavcopy Synced</span>
          </div>
        </div>

        {/* Action: Run SIMD Benchmark */}
        <div className="flex items-center gap-2">
          {activeFilterCount > 0 && totalMatches !== undefined ? (
            <span className="text-caption font-bold text-text-primary">
              Matches:{" "}
              <span className="text-accent">{totalMatches.toLocaleString("en-IN")}</span> /{" "}
              {totalUniverse.toLocaleString("en-IN")}
            </span>
          ) : null}

          <button
            type="button"
            onClick={runBenchmark}
            disabled={isRunningBenchmark}
            className="rounded border border-border bg-surface px-2.5 py-1 text-caption font-medium text-text-secondary hover:bg-elevated hover:text-text-primary transition-colors disabled:opacity-50"
            title="Benchmark 100 iterations of complex multi-condition filtering"
          >
            {isRunningBenchmark ? "Benchmarking..." : "🚀 Test 100x SIMD Speed"}
          </button>
        </div>
      </div>

      {/* Benchmark Output Strip */}
      {benchmarkResult ? (
        <div className="flex items-center justify-between rounded-lg border border-gain/30 bg-gain/5 px-3 py-2 text-caption">
          <div className="flex items-center gap-2 text-gain">
            <span className="font-semibold">✓ SIMD Benchmark Complete:</span>
            <span>
              {benchmarkResult.runs} queries executed across {totalUniverse} stocks
            </span>
          </div>
          <div className="flex items-center gap-3 font-semibold">
            <span className="text-text-primary">
              Matched: {benchmarkResult.totalMatches} stocks
            </span>
            <span className="rounded bg-gain/20 px-2 py-0.5 font-mono text-gain tabular-nums">
              Avg: {benchmarkResult.avgLatencyMs} ms / query
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
