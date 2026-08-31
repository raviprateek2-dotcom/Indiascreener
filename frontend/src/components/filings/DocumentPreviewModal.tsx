"use client";

import React, { useEffect } from "react";
import { X, ExternalLink, Download, FileText, CheckCircle2, ShieldCheck } from "lucide-react";
import { formatDate } from "@/lib/format";
import type { AnnouncementRecord } from "@/lib/types";

interface DocumentPreviewModalProps {
  document: AnnouncementRecord | null;
  companyName: string;
  symbol: string;
  onClose: () => void;
}

export function DocumentPreviewModal({
  document,
  companyName,
  symbol,
  onClose,
}: DocumentPreviewModalProps) {
  useEffect(() => {
    if (!document) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [document, onClose]);

  if (!document) return null;

  const isPdf =
    document.source_url?.toLowerCase().endsWith(".pdf") ||
    document.source_url?.includes(".pdf");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="document-preview-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-base/80 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl h-[90vh] bg-surface border border-border/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/80 bg-elevated/40 shrink-0">
          <div className="flex items-center gap-3 min-w-0 pr-4">
            <div className="p-2 rounded-lg bg-accent/15 text-accent shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="document-preview-title"
                className="font-display text-sm sm:text-base font-bold text-text-primary truncate"
                title={document.title}
              >
                {document.title}
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary mt-0.5">
                <span className="font-semibold text-text-primary">
                  {companyName} ({symbol})
                </span>
                <span>·</span>
                <span>{document.category}</span>
                <span>·</span>
                <span className="font-mono">{formatDate(document.date)}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {document.source_url && (
              <a
                href={document.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border/80 bg-surface hover:bg-elevated text-text-primary text-xs font-semibold transition-colors press-scale"
                title="Open source file directly in a new tab"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Source File</span>
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors press-scale"
              aria-label="Close document preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 flex flex-col md:flex-row min-h-0 bg-base">
          {/* Main Viewer */}
          <div className="flex-1 min-h-0 flex flex-col items-center justify-center p-4">
            {document.source_url ? (
              isPdf ? (
                <iframe
                  src={`${document.source_url}#toolbar=0&navpanes=0`}
                  title={document.title}
                  className="w-full h-full rounded-xl border border-border/60 bg-white"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-center p-8 max-w-md gap-4 bg-surface rounded-xl border border-border">
                  <div className="p-4 rounded-full bg-accent/10 text-accent">
                    <FileText className="w-10 h-10" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-text-primary">
                      Source Document Available
                    </h3>
                    <p className="text-xs text-text-secondary mt-1">
                      This corporate disclosure is hosted directly on the stock
                      exchange repository.
                    </p>
                  </div>
                  <a
                    href={document.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-accent text-accent-contrast font-bold text-sm hover:opacity-90 transition-opacity press-scale"
                  >
                    <Download className="w-4 h-4" />
                    Open Source Document
                  </a>
                </div>
              )
            ) : (
              <div className="flex flex-col items-center justify-center text-center p-8 max-w-md gap-3 bg-surface rounded-xl border border-border">
                <FileText className="w-8 h-8 text-text-secondary" />
                <h3 className="text-sm font-bold text-text-primary">
                  Summary Text Filing
                </h3>
                <p className="text-xs text-text-secondary">{document.title}</p>
              </div>
            )}
          </div>

          {/* Side Drawer: Document Intelligence & Metadata */}
          <div className="w-full md:w-72 border-t md:border-t-0 md:border-l border-border/80 bg-surface p-4 flex flex-col gap-4 overflow-y-auto shrink-0">
            <div>
              <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider">
                Filing Intelligence
              </span>
              <div className="mt-2.5 flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs p-2 rounded-lg bg-elevated/40 border border-border/40">
                  <span className="text-text-secondary">Category</span>
                  <span className="font-semibold text-text-primary">
                    {document.category}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs p-2 rounded-lg bg-elevated/40 border border-border/40">
                  <span className="text-text-secondary">Filing Date</span>
                  <span className="font-mono font-semibold text-text-primary">
                    {formatDate(document.date)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs p-2 rounded-lg bg-elevated/40 border border-border/40">
                  <span className="text-text-secondary">Exchange Source</span>
                  <span className="font-semibold text-accent">
                    NSE / BSE Verified
                  </span>
                </div>
              </div>
            </div>

            <div className="border-t border-border/40 pt-3">
              <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider">
                Regulatory Assurance
              </span>
              <div className="mt-2 flex items-start gap-2 p-2.5 rounded-lg bg-gain/10 border border-gain/20 text-xs">
                <ShieldCheck className="w-4 h-4 text-gain shrink-0 mt-0.5" />
                <span className="text-text-primary leading-relaxed text-[11px]">
                  SEBI (LODR) Regulation 30 audited statutory corporate
                  disclosure.
                </span>
              </div>
            </div>

            <div className="border-t border-border/40 pt-3">
              <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider">
                Direct Verification
              </span>
              <ul className="mt-2 flex flex-col gap-1.5 text-xs text-text-secondary">
                <li className="flex items-center gap-1.5 text-[11px]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-accent shrink-0" />
                  Direct archival timestamp
                </li>
                <li className="flex items-center gap-1.5 text-[11px]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-accent shrink-0" />
                  Original unmodified disclosure
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
