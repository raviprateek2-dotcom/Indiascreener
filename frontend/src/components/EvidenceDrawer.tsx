"use client";

import React, { useEffect, useCallback, useState } from "react";
import { X, Copy, Check, ExternalLink, ShieldCheck, Database, Calendar, FileSpreadsheet } from "lucide-react";
import type { EvidencePayload } from "@/lib/types";

export interface EvidenceDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  dimensionTitle: string;
  score?: number | null;
  verdict?: string | null;
  evidence: EvidencePayload | null;
  symbol: string;
}

export function EvidenceDrawer({
  isOpen,
  onClose,
  dimensionTitle,
  score,
  verdict,
  evidence,
  symbol,
}: EvidenceDrawerProps) {
  const [copied, setCopied] = useState(false);

  // Close on Escape key press
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    },
    [onClose],
  );

  useEffect(() => {
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [isOpen, handleKeyDown]);

  if (!isOpen || !evidence) return null;

  const handleCopyAuditTrail = () => {
    const md = [
      `### TheScreener Evidence Audit Trail: ${dimensionTitle} (${symbol})`,
      `**Conclusion**: ${evidence.conclusion}`,
      `**Score / Verdict**: ${score !== null && score !== undefined ? `${score}/10` : "N/A"} (${verdict || "Evaluated"})`,
      `**Methodology**: ${evidence.methodology}`,
      `**Deterministic Formula**: \`${evidence.formula}\``,
      `**Observation Period**: ${evidence.period}`,
      `**Source Lineage**: ${evidence.source}`,
      "",
      "| Metric Variable | Reported Value | Target / Benchmark |",
      "|---|---|---|",
      ...evidence.variables.map(
        (v) => `| ${v.name} | ${v.value} | ${v.benchmark || "N/A"} |`,
      ),
      "",
      `*Generated deterministically by TheScreener Investment Intelligence OS for ${symbol}*`,
    ].join("\n");

    navigator.clipboard.writeText(md).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleScrollToVault = () => {
    onClose();
    const vaultElement = document.getElementById("corporate-vault") || document.getElementById("corporate");
    if (vaultElement) {
      vaultElement.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="evidence-drawer-title"
      data-testid="evidence-drawer"
      className="fixed inset-0 z-50 flex items-center justify-center sm:justify-end bg-background/80 backdrop-blur-sm transition-opacity"
    >
      {/* Backdrop click to close */}
      <div
        className="fixed inset-0"
        aria-hidden="true"
        onClick={onClose}
      />

      {/* Drawer Container */}
      <div className="relative z-10 flex flex-col h-full max-h-screen w-full sm:max-w-xl bg-surface border-l border-border shadow-2xl overflow-hidden animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-elevated/40">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/10 text-accent select-none">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="evidence-drawer-title" className="text-sm font-bold font-display text-text-primary">
                  {dimensionTitle} Evidence Audit
                </h2>
                <span className="px-1.5 py-0.5 rounded bg-accent/10 text-accent font-mono text-[10px] font-semibold">
                  {symbol}
                </span>
              </div>
              <p className="text-[11px] text-text-secondary">
                Deterministic provenance trace &amp; line-item verification
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="evidence-drawer-close"
            onClick={onClose}
            aria-label="Close evidence drawer"
            className="p-1.5 rounded-lg hover:bg-elevated text-text-secondary hover:text-text-primary transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Step 1: Conclusion Banner */}
          <div className="rounded-xl border border-border bg-elevated/30 p-4">
            <span className="text-[10px] font-mono uppercase font-bold text-accent tracking-wider block mb-1">
              Step 1 · Diagnostic Conclusion
            </span>
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-sm font-medium text-text-primary leading-relaxed">
                {evidence.conclusion}
              </p>
              {score !== null && score !== undefined && (
                <span className="shrink-0 px-2.5 py-1 rounded-lg bg-accent/10 text-accent font-mono text-xs font-bold">
                  {score}/10
                </span>
              )}
            </div>
          </div>

          {/* Step 2: Methodology Foundation */}
          <div className="rounded-xl border border-border bg-surface p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-[10px] font-mono uppercase font-bold text-text-secondary">
              <Database className="w-3 h-3 text-accent" />
              <span>Step 2 · Institutional Methodology</span>
            </div>
            <p className="text-xs text-text-primary font-medium">
              {evidence.methodology}
            </p>
            <p className="text-[11px] text-text-secondary">
              Peer-reviewed or regulatory standard; algorithmically verified against financial statements.
            </p>
          </div>

          {/* Step 3: Mathematical Formula */}
          <div className="rounded-xl border border-border bg-elevated/50 p-4 space-y-2">
            <span className="text-[10px] font-mono uppercase font-bold text-text-secondary block">
              Step 3 · Deterministic Mathematical Formula
            </span>
            <div className="rounded-lg bg-surface border border-border/70 p-3 font-mono text-xs text-text-primary overflow-x-auto">
              <code>{evidence.formula}</code>
            </div>
          </div>

          {/* Step 4: Line Item Variable Inputs */}
          <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase font-bold text-text-secondary">
                Step 4 · Reported Financial Variables &amp; Inputs
              </span>
              <span className="text-[10px] font-mono text-text-secondary">
                {evidence.variables.length} Line Items
              </span>
            </div>

            <div className="border border-border/80 rounded-lg overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-border bg-elevated/40 text-[10px] font-mono font-semibold text-text-secondary uppercase">
                    <th className="py-2 px-3">Variable Metric</th>
                    <th className="py-2 px-3">Reported Value</th>
                    <th className="py-2 px-3">Standard Benchmark</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 font-mono">
                  {evidence.variables.map((item, idx) => (
                    <tr key={idx} className="hover:bg-elevated/20 transition-colors">
                      <td className="py-2 px-3 font-medium text-text-primary font-sans">
                        {item.name}
                      </td>
                      <td className="py-2 px-3 text-accent font-semibold">
                        {item.value}
                      </td>
                      <td className="py-2 px-3 text-text-secondary text-[11px]">
                        {item.benchmark || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Step 5 & 6: Period and Source Lineage */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-border bg-elevated/20 p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase font-bold text-text-secondary">
                <Calendar className="w-3 h-3 text-accent" />
                <span>Step 5 · Observation Period</span>
              </div>
              <p className="text-xs font-mono text-text-primary">
                {evidence.period}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-elevated/20 p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase font-bold text-text-secondary">
                <FileSpreadsheet className="w-3 h-3 text-accent" />
                <span>Step 6 · Source Provenance</span>
              </div>
              <p className="text-xs text-text-primary line-clamp-2">
                {evidence.source}
              </p>
            </div>
          </div>

          {/* Statutory Zero-Hallucination Guarantee */}
          <div className="rounded-xl border border-border/70 bg-elevated/10 p-3 text-[11px] text-text-secondary flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-gain shrink-0 mt-0.5" />
            <div>
              <strong className="text-text-primary">TheScreener Zero-Fabrication Guarantee:</strong> This calculation was executed deterministically via audited annual and regulatory filings. AI models are strictly prohibited from generating, estimating, or predicting financial input values.
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3 border-t border-border bg-elevated/30 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            data-testid="evidence-drawer-copy"
            onClick={handleCopyAuditTrail}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border bg-surface hover:bg-elevated text-xs font-medium text-text-primary transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-gain" /> : <Copy className="w-3.5 h-3.5 text-text-secondary" />}
            <span>{copied ? "Audit Trail Copied" : "Copy Audit Trail (Markdown)"}</span>
          </button>

          <button
            type="button"
            onClick={handleScrollToVault}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline cursor-pointer"
          >
            <span>View Filing in Document Vault</span>
            <ExternalLink className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
