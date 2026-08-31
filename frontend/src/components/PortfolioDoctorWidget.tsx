"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Download, AlertTriangle, CheckCircle2, AlertCircle } from "lucide-react";
import type { PortfolioDoctorResponse } from "@/lib/types";
import { fetchPortfolioDoctor } from "@/lib/api";
import { createStockSlug } from "@/lib/slugify";

interface PortfolioDoctorWidgetProps {
  initialData?: PortfolioDoctorResponse | null;
}

export function PortfolioDoctorWidget({ initialData }: PortfolioDoctorWidgetProps) {
  const [data, setData] = useState<PortfolioDoctorResponse | null>(initialData || null);
  const [loading, setLoading] = useState(!initialData);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialData) return;
    let isMounted = true;

    fetchPortfolioDoctor()
      .then((res) => {
        if (isMounted) {
          setData(res);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (isMounted) {
          setError(err instanceof Error ? err.message : "Failed to load diagnostic report");
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [initialData]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-6 animate-pulse flex flex-col gap-4">
        <div className="h-6 w-1/3 bg-surface-muted rounded" />
        <div className="h-20 w-full bg-surface-muted rounded-xl" />
      </div>
    );
  }

  if (error || !data) {
    return null;
  }

  if (!data.has_holdings) {
    return (
      <div
        className="rounded-2xl border border-dashed border-border bg-surface p-6 flex flex-col items-center justify-center text-center gap-3 shadow-sm"
        data-testid="portfolio-doctor-empty"
      >
        <div className="h-10 w-10 rounded-full bg-accent/10 flex items-center justify-center text-accent font-bold text-lg">
          🩺
        </div>
        <div className="flex flex-col gap-1">
          <h3 className="text-base font-bold text-text-primary">Portfolio Doctor Diagnostic</h3>
          <p className="text-xs text-text-secondary max-w-md">{data.summary}</p>
        </div>
        <Link
          href="/portfolio"
          className="mt-2 px-4 py-2 rounded-lg bg-accent text-accent-contrast text-xs font-bold hover:brightness-110 transition-all press-scale"
        >
          Add Transactions
        </Link>
      </div>
    );
  }

  const getScoreColor = (score: number) => {
    if (score >= 80) return { text: "text-gain", bg: "bg-gain/10", border: "border-gain/30" };
    if (score >= 65) return { text: "text-info", bg: "bg-info/15", border: "border-info/30" };
    if (score >= 50) return { text: "text-accent", bg: "bg-accent/15", border: "border-accent/30" };
    return { text: "text-loss", bg: "bg-loss/10", border: "border-loss/30" };
  };

  const badge = getScoreColor(data.health_score);

  const handleExportCsv = () => {
    const headers = ["Pillar", "Score"];
    const rows = [
      ["Overall Health Score", data.health_score],
      ["Diversification", data.pillar_scores.diversification],
      ["Forensic Quality", data.pillar_scores.forensic_quality],
      ["Solvency & Health", data.pillar_scores.solvency_health],
      ["Valuation Balance", data.pillar_scores.valuation_balance],
      ["Risk Flags Count", data.risk_flags.length],
      ["Prescriptions Count", data.prescriptions.length],
    ];

    const csvContent =
      "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `portfolio-health-diagnostic-${data.health_score}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div
      className="rounded-2xl border border-border bg-surface p-5 sm:p-6 flex flex-col gap-6 shadow-sm"
      data-testid="portfolio-doctor-widget"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/70 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-lg">🩺</span>
            <h3 className="font-display text-base sm:text-lg font-bold text-text-primary tracking-tight">
              Portfolio Doctor 360° Health Diagnostic
            </h3>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            Automated institutional risk audit: Concentration stress, forensic distress, and prescriptive rebalancing
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-surface text-xs font-semibold text-text-secondary hover:text-text-primary hover:border-text-secondary/40 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Report</span>
          </button>

          <div className="flex flex-col text-right">
            <span className="text-[10px] font-semibold text-text-secondary uppercase tracking-wider">
              Health Status
            </span>
            <span className={`text-xs font-bold ${badge.text}`}>
              {data.rating}
            </span>
          </div>
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-xl border font-mono text-base font-black ${badge.bg} ${badge.text} ${badge.border}`}
          >
            {data.health_score}
          </div>
        </div>
      </div>

      {/* Summary Box */}
      <div className="p-4 rounded-xl bg-surface-muted/30 border border-border/70 flex flex-col gap-2">
        <span className="text-xs font-bold text-text-primary">Diagnostic Assessment</span>
        <p className="text-xs text-text-secondary leading-relaxed">{data.summary}</p>
      </div>

      {/* 4 Pillar Meters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Diversification", score: data.pillar_scores.diversification },
          { label: "Forensic Quality", score: data.pillar_scores.forensic_quality },
          { label: "Solvency & Health", score: data.pillar_scores.solvency_health },
          { label: "Valuation Balance", score: data.pillar_scores.valuation_balance },
        ].map((pillar) => {
          const pBadge = getScoreColor(pillar.score);
          return (
            <div
              key={pillar.label}
              className="p-3.5 rounded-xl bg-surface-muted/30 border border-border/70 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-text-secondary">{pillar.label}</span>
                <span className={`text-xs font-black font-mono ${pBadge.text}`}>
                  {pillar.score}/100
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-surface overflow-hidden border border-border/40">
                <div
                  style={{ width: `${pillar.score}%` }}
                  className={`h-full rounded-full transition-all duration-300 ${
                    pillar.score >= 80
                      ? "bg-gain"
                      : pillar.score >= 65
                      ? "bg-info"
                      : pillar.score >= 50
                      ? "bg-accent"
                      : "bg-loss"
                  }`}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Risk Flags Section */}
      <div className="flex flex-col gap-3">
        <span className="text-xs font-bold text-text-primary uppercase tracking-wider">
          Risk Flags &amp; Vulnerabilities ({data.risk_flags.length})
        </span>
        <div className="flex flex-col gap-2.5">
          {data.risk_flags.map((flag) => {
            const isCritical = flag.severity === "CRITICAL";
            const isPass = flag.severity === "PASS";

            return (
              <div
                key={flag.id}
                className={`p-3.5 rounded-xl border flex flex-col gap-1.5 transition-all ${
                  isCritical
                    ? "bg-loss/10 border-loss/30"
                    : isPass
                    ? "bg-gain/10 border-gain/30"
                    : "bg-accent/5 border-accent/30"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-bold ${
                        isCritical ? "text-loss" : isPass ? "text-gain" : "text-accent"
                      }`}
                    >
                      {isCritical ? (
                        <>
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Critical Risk</span>
                        </>
                      ) : isPass ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Clean Pass</span>
                        </>
                      ) : (
                        <>
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>Warning</span>
                        </>
                      )}
                    </span>
                    <span className="text-xs font-bold text-text-primary">{flag.title}</span>
                  </div>
                </div>
                <p className="text-[11px] text-text-secondary leading-relaxed">{flag.description}</p>
                {flag.affected_symbols.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[10px] text-text-secondary font-medium">Affects:</span>
                    {flag.affected_symbols.map((sym) => (
                      <Link
                        key={sym}
                        href={`/stocks/${createStockSlug(sym, sym)}`}
                        className="px-2 py-0.5 rounded bg-surface border border-border text-[10px] font-mono font-bold text-accent hover:underline"
                      >
                        {sym}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Prescriptive Rebalancing Actions */}
      {data.prescriptions.length > 0 && (
        <div className="flex flex-col gap-3 border-t border-border/60 pt-4">
          <span className="text-xs font-bold text-text-primary uppercase tracking-wider">
            Prescriptive Rebalancing Recommendations ({data.prescriptions.length})
          </span>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {data.prescriptions.map((rx) => (
              <div
                key={rx.id}
                className="p-4 rounded-xl bg-surface-muted/30 border border-border/70 flex flex-col justify-between gap-3"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-text-primary">{rx.title}</span>
                    <span className="px-2.5 py-0.5 rounded text-[10px] font-bold bg-accent/10 text-accent border border-accent/20">
                      {rx.action_type}
                    </span>
                  </div>
                  <p className="text-[11px] text-text-secondary leading-relaxed">{rx.recommendation}</p>
                </div>
                <div className="flex items-center justify-between border-t border-border/40 pt-2.5 text-[11px]">
                  <span className="text-text-secondary font-medium">Target: {rx.target_metric}</span>
                  <Link
                    href="/screener"
                    className="font-bold text-accent hover:underline flex items-center gap-1"
                  >
                    Open Screener →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
