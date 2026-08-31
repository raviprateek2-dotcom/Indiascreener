"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { BarChart2 } from "lucide-react";
import { formatPercent } from "@/lib/format";
import { PastPerformanceRating } from "./PastPerformanceRating";
import type { FundSummary } from "@/lib/types";

interface ComparedFund extends FundSummary {
  category_comparison?: {
    metric: string;
    display_name: string;
    value: number;
    peer_median: number;
    percentile: number;
    peer_count: number;
  }[];
}

interface FundCompareWidgetProps {
  initialFunds?: FundSummary[];
}

export function FundCompareWidget({ initialFunds = [] }: FundCompareWidgetProps) {
  const [selectedIds, setSelectedIds] = useState<number[]>(() =>
    initialFunds.slice(0, 3).map((f) => f.id),
  );
  const [comparedData, setComparedData] = useState<ComparedFund[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    if (selectedIds.length === 0) {
      return;
    }

    const controller = new AbortController();
    fetch(`/api/backend/funds/compare?ids=${selectedIds.join(",")}`, {
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load fund comparison data");
        return res.json();
      })
      .then((data) => {
        if (isMounted) {
          setComparedData(data.funds || []);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (isMounted && (err as { name?: string })?.name !== "AbortError") {
          setError(err instanceof Error ? err.message : "Failed to compare funds");
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [selectedIds]);

  const activeComparedData = selectedIds.length === 0 ? [] : comparedData;

  const removeFund = (id: number) => {
    setSelectedIds((prev) => prev.filter((i) => i !== id));
  };

  const addFund = (fund: FundSummary) => {
    if (selectedIds.includes(fund.id)) return;
    if (selectedIds.length >= 4) {
      alert("You can compare up to 4 funds simultaneously.");
      return;
    }
    setSelectedIds((prev) => [...prev, fund.id]);
  };

  return (
    <div
      className="rounded-xl border border-border bg-surface p-6 flex flex-col gap-6 shadow-sm"
      data-testid="fund-compare-widget"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 rounded-full bg-accent animate-pulse" />
            <h3 className="text-base font-bold text-text-primary tracking-tight">
              Mutual Fund Side-by-Side Comparison X-Ray
            </h3>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            Compare multi-horizon returns (1Y, 3Y, 5Y), SEBI risk ratings, and peer percentiles
          </p>
        </div>

        {initialFunds.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-text-secondary text-[11px] font-semibold mr-1">Quick Add:</span>
            {initialFunds.slice(0, 4).map((f) => {
              const isAdded = selectedIds.includes(f.id);
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => (isAdded ? removeFund(f.id) : addFund(f))}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all border ${
                    isAdded
                      ? "bg-accent/15 text-accent border-accent/40"
                      : "bg-surface-muted/60 text-text-secondary border-border/60 hover:text-text-primary"
                  }`}
                >
                  {isAdded ? "✓ " : "+ "}
                  {f.scheme_name.split(" ")[0]}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Loading & Error States */}
      {loading && (
        <div className="flex items-center justify-center p-8 text-xs text-text-secondary animate-pulse">
          Loading fund comparison metrics...
        </div>
      )}

      {error && (
        <div className="p-4 rounded-lg bg-loss/10 border border-loss/30 text-loss text-xs">
          {error}
        </div>
      )}

      {/* Comparison Grid */}
      {!loading && !error && activeComparedData.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[550px]">
            <thead>
              <tr className="border-b border-border/60 text-text-secondary uppercase text-[10px] tracking-wider">
                <th className="py-3 px-3 w-1/4 font-semibold">Metric</th>
                {activeComparedData.map((f) => (
                  <th key={f.id} className="py-3 px-3 font-bold text-text-primary text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/funds/${f.id}`}
                        className="hover:text-accent transition-colors line-clamp-2"
                      >
                        {f.scheme_name}
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeFund(f.id)}
                        className="text-text-secondary hover:text-loss text-xs px-1"
                        title="Remove fund"
                      >
                        ✕
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              <tr>
                <td className="py-2.5 px-3 text-text-secondary font-medium">Category</td>
                {activeComparedData.map((f) => (
                  <td key={f.id} className="py-2.5 px-3 text-text-primary font-semibold">
                    {f.scheme_type || "—"}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 px-3 text-text-secondary font-medium">Rating</td>
                {activeComparedData.map((f) => (
                  <td key={f.id} className="py-2.5 px-3">
                    <PastPerformanceRating rating={f.star_rating} />
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 px-3 text-text-secondary font-medium">1Y Return</td>
                {activeComparedData.map((f) => (
                  <td
                    key={f.id}
                    className={`py-2.5 px-3 font-mono font-bold ${
                      f.return_1y !== null && f.return_1y >= 0 ? "text-gain" : "text-loss"
                    }`}
                  >
                    {formatPercent(f.return_1y)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 px-3 text-text-secondary font-medium">3Y Return (CAGR)</td>
                {activeComparedData.map((f) => (
                  <td
                    key={f.id}
                    className={`py-2.5 px-3 font-mono font-bold ${
                      f.return_3y !== null && f.return_3y >= 0 ? "text-gain" : "text-loss"
                    }`}
                  >
                    {formatPercent(f.return_3y)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 px-3 text-text-secondary font-medium">5Y Return (CAGR)</td>
                {activeComparedData.map((f) => (
                  <td
                    key={f.id}
                    className={`py-2.5 px-3 font-mono font-bold ${
                      f.return_5y !== null && f.return_5y >= 0 ? "text-gain" : "text-loss"
                    }`}
                  >
                    {formatPercent(f.return_5y)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {!loading && !error && activeComparedData.length === 0 && (
        <div className="p-6 rounded-xl border border-dashed border-border bg-surface-muted/30 text-center flex flex-col items-center justify-center gap-2">
          <BarChart2 className="w-8 h-8 text-text-secondary" />
          <p className="text-xs text-text-secondary">
            Select mutual funds to compare returns, risk ratings, and peer performance.
          </p>
        </div>
      )}
    </div>
  );
}
