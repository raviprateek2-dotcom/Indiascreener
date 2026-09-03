"use client";

import React from "react";
import { DATA_GOVERNANCE_SOURCES } from "@/lib/globalMarketsData";
import { ShieldCheck, X } from "lucide-react";

interface DataGovernanceDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DataGovernanceDrawer: React.FC<DataGovernanceDrawerProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in-50 duration-200">
      <div className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border border-surface-border bg-surface-bg-card p-6 shadow-2xl space-y-6">
        <div className="flex items-center justify-between border-b border-surface-border pb-4">
          <div className="flex items-center gap-2 text-brand-primary font-bold text-sm">
            <ShieldCheck className="h-5 w-5" />
            <span>Institutional Data Provenance & Methodology</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-surface-text-muted hover:text-surface-text-primary hover:bg-surface-bg-subtle transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          <p className="text-xs text-surface-text-secondary leading-relaxed">
            All data displayed across <strong>TheScreener Global Markets Intelligence</strong> platform is sourced from official global statistical bureaus, central banks, multilateral institutions, and registered stock exchanges under standardized financial accounting methodologies.
          </p>

          <div className="space-y-3">
            {DATA_GOVERNANCE_SOURCES.map((source) => (
              <div
                key={source.dataset}
                className="rounded-xl border border-surface-border bg-surface-bg-subtle/40 p-4 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-surface-text-primary">{source.dataset}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-gain/10 text-gain border border-gain/20">
                    Confidence Score: {source.confidenceScore}%
                  </span>
                </div>

                <div className="text-[11px] text-surface-text-secondary">
                  <strong className="text-surface-text-primary">Primary Authority:</strong> {source.authority}
                </div>

                <div className="text-[11px] text-surface-text-muted">
                  <strong className="text-surface-text-primary">Observation Frequency:</strong> {source.frequency} (Last sync: {source.lastObservation})
                </div>

                <p className="text-[11px] text-surface-text-secondary pt-1 border-t border-surface-border/40">
                  {source.methodology}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-surface-border flex items-center justify-between text-xs text-surface-text-muted">
          <span>TheScreener Research Engine • 2026</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-brand-primary text-white font-semibold hover:bg-brand-primary-hover transition-colors"
          >
            Close Audit View
          </button>
        </div>
      </div>
    </div>
  );
};
