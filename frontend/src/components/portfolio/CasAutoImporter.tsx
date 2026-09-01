"use client";

import React, { useState, useId, useRef } from "react";
import {
  UploadCloud,
  FileText,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  ArrowRight,
  CheckSquare,
  Square,
  RefreshCw,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { importTransactionsCsv } from "@/lib/session";
import {
  parseCasStatementText,
  convertTransactionsToLedgerCsv,
  SAMPLE_CAMS_CDSL_STATEMENTS,
  type CasParseResult,
} from "@/lib/casImporter";

interface CasAutoImporterProps {
  onImportComplete: () => void;
  onCancel?: () => void;
}

export function CasAutoImporter({ onImportComplete, onCancel }: CasAutoImporterProps) {
  const fileInputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [parseResult, setParseResult] = useState<CasParseResult | null>(null);
  const [activeAssetFilter, setActiveAssetFilter] = useState<string>("ALL");
  const [isCommitting, setIsCommitting] = useState(false);
  const [commitError, setCommitError] = useState<string | null>(null);
  const [commitSuccess, setCommitSuccess] = useState<number | null>(null);

  const handleFileUpload = async (file: File) => {
    setCommitError(null);
    setCommitSuccess(null);
    try {
      const text = await file.text();
      const parsed = parseCasStatementText(text, file.name);
      setParseResult(parsed);
    } catch (err) {
      setCommitError(err instanceof Error ? err.message : "Failed to read statement file");
    }
  };

  const handleSampleLoad = (key: keyof typeof SAMPLE_CAMS_CDSL_STATEMENTS) => {
    const sample = SAMPLE_CAMS_CDSL_STATEMENTS[key];
    if (sample) {
      setCommitError(null);
      setCommitSuccess(null);
      const parsed = parseCasStatementText(sample.rawText, sample.label);
      setParseResult(parsed);
    }
  };

  const toggleTransaction = (id: string) => {
    if (!parseResult) return;
    setParseResult({
      ...parseResult,
      transactions: parseResult.transactions.map((t) =>
        t.id === id ? { ...t, selected: !t.selected } : t
      ),
    });
  };

  const toggleAll = (select: boolean) => {
    if (!parseResult) return;
    setParseResult({
      ...parseResult,
      transactions: parseResult.transactions.map((t) => ({ ...t, selected: select })),
    });
  };

  const handleCommitLedger = async () => {
    if (!parseResult || parseResult.transactions.length === 0) return;

    const selectedTxns = parseResult.transactions.filter((t) => t.selected);
    if (selectedTxns.length === 0) {
      setCommitError("Please select at least one transaction to import.");
      return;
    }

    setIsCommitting(true);
    setCommitError(null);

    try {
      const csvContent = convertTransactionsToLedgerCsv(parseResult.transactions);
      const res = await importTransactionsCsv(csvContent);

      if (res.errors && res.errors.length > 0) {
        setCommitError(res.errors.join(", "));
      } else {
        setCommitSuccess(res.imported);
        setTimeout(() => {
          onImportComplete();
        }, 1500);
      }
    } catch (err) {
      setCommitError(err instanceof Error ? err.message : "Failed to commit transactions to ledger");
    } finally {
      setIsCommitting(false);
    }
  };

  const filteredTransactions = parseResult?.transactions.filter((t) => {
    if (activeAssetFilter === "ALL") return true;
    if (activeAssetFilter === "EQUITY") return t.asset_class === "Equity";
    if (activeAssetFilter === "ETF") return t.asset_class === "ETF";
    if (activeAssetFilter === "MF") return t.asset_class === "Mutual Fund";
    return true;
  }) || [];

  const selectedCount = parseResult?.transactions.filter((t) => t.selected).length || 0;

  return (
    <div
      className="flex flex-col gap-6 rounded-2xl border border-border/80 bg-surface p-5 sm:p-6 shadow-xs"
      data-testid="cas-auto-importer"
    >
      {/* Header & Statutory Privacy Guarantee */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/60 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-section-heading text-text-primary">
              1-Click CAMS &amp; CDSL CAS Auto-Importer
            </h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-gain/15 text-gain-strong border border-gain/30">
              <ShieldCheck className="w-3.5 h-3.5" /> 100% Client-Side Privacy
            </span>
          </div>
          <p className="text-xs text-text-secondary mt-1 max-w-2xl">
            Import demat equities &amp; mutual fund folios from CAMS, KFintech, CDSL, NSDL, or broker tradebooks.
            Parsed entirely in memory in your browser — zero bytes of your statement or PAN are transmitted to any remote server.
          </p>
        </div>

        {/* 1-Click Sample Pre-load Pills */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-text-secondary font-semibold hidden md:inline">
            Try Demo Statement:
          </span>
          <button
            type="button"
            onClick={() => handleSampleLoad("SAMPLE_CDSL_DEMAT")}
            className="px-2.5 py-1 rounded-lg text-xs font-semibold border border-border/80 bg-surface hover:bg-elevated text-text-primary transition-colors press-scale"
          >
            CDSL Demat Sample
          </button>
          <button
            type="button"
            onClick={() => handleSampleLoad("SAMPLE_ZERODHA_TRADEBOOK")}
            className="px-2.5 py-1 rounded-lg text-xs font-semibold border border-border/80 bg-surface hover:bg-elevated text-text-primary transition-colors press-scale"
          >
            Zerodha Sample
          </button>
        </div>
      </div>

      {/* Upload Drop Zone (if no file parsed yet) */}
      {!parseResult && (
        <div className="flex flex-col items-center justify-center p-8 sm:p-12 rounded-2xl border-2 border-dashed border-border/80 bg-elevated/20 hover:bg-elevated/40 transition-colors text-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-accent/10 flex items-center justify-center text-accent">
            <UploadCloud className="w-7 h-7" />
          </div>

          <div>
            <h3 className="text-sm sm:text-base font-bold text-text-primary">
              Drag &amp; drop your CAS Statement or Tradebook
            </h3>
            <p className="text-xs text-text-secondary mt-1">
              Supports CAMS / KFintech (.txt / .csv / .pdf), CDSL / NSDL statements, or Zerodha / Groww / Angel trade logs
            </p>
          </div>

          <input
            id={fileInputId}
            ref={fileInputRef}
            type="file"
            accept=".csv,.txt,.tsv,.json,.pdf"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileUpload(file);
            }}
            className="hidden"
          />

          <label
            htmlFor={fileInputId}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-accent text-accent-contrast text-xs font-bold shadow-xs hover:opacity-90 transition-opacity cursor-pointer press-scale"
          >
            <FileText className="w-4 h-4" /> Browse Statement File
          </label>
        </div>
      )}

      {/* Reconciliation & Pre-Import Studio */}
      {parseResult && (
        <div className="flex flex-col gap-5 animate-fade-in">
          {/* Format Identification Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-accent/5 border border-accent/20">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-accent" />
              <div>
                <span className="text-xs font-bold text-text-primary">
                  {parseResult.statement_title}
                </span>
                <span className="text-[11px] text-text-secondary block">
                  Identified {parseResult.transactions.length} transactions across {parseResult.holdings.length} unique assets
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setParseResult(null);
                setCommitError(null);
              }}
              className="text-xs font-semibold text-accent hover:underline flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" /> Upload Another File
            </button>
          </div>

          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl border border-border/70 bg-elevated/30 flex flex-col gap-1">
              <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider">
                Invested Capital
              </span>
              <span className="text-base sm:text-lg font-bold font-mono text-text-primary">
                {formatCurrency(parseResult.total_invested_value)}
              </span>
            </div>

            <div className="p-3.5 rounded-xl border border-border/70 bg-elevated/30 flex flex-col gap-1">
              <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider">
                Est. Current Value
              </span>
              <span className="text-base sm:text-lg font-bold font-mono text-gain-strong">
                {formatCurrency(parseResult.total_current_value)}
              </span>
            </div>

            <div className="p-3.5 rounded-xl border border-border/70 bg-elevated/30 flex flex-col gap-1">
              <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider">
                Holdings Found
              </span>
              <span className="text-base sm:text-lg font-bold font-mono text-accent">
                {parseResult.holdings.length} Assets
              </span>
            </div>

            <div className="p-3.5 rounded-xl border border-border/70 bg-elevated/30 flex flex-col gap-1">
              <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider">
                Selected for Import
              </span>
              <span className="text-base sm:text-lg font-bold font-mono text-text-primary">
                {selectedCount} / {parseResult.transactions.length}
              </span>
            </div>
          </div>

          {/* Filter Strip & Selection Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
              {(
                [
                  { id: "ALL", label: "All Items" },
                  { id: "EQUITY", label: "Equities" },
                  { id: "ETF", label: "ETFs & Index" },
                  { id: "MF", label: "Mutual Funds" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveAssetFilter(tab.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    activeAssetFilter === tab.id
                      ? "bg-accent text-accent-contrast shadow-xs"
                      : "border border-border/80 bg-surface text-text-secondary hover:text-text-primary"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => toggleAll(true)}
                className="text-accent font-semibold hover:underline"
              >
                Select All
              </button>
              <span className="text-border">|</span>
              <button
                type="button"
                onClick={() => toggleAll(false)}
                className="text-text-secondary font-semibold hover:underline"
              >
                Deselect All
              </button>
            </div>
          </div>

          {/* Transaction Reconciliation Table */}
          <div className="overflow-x-auto rounded-xl border border-border/70 max-h-72 overflow-y-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 bg-elevated/95 backdrop-blur-xs z-10">
                <tr className="border-b border-border text-text-secondary">
                  <th className="py-2.5 px-3 w-8">
                    <span className="sr-only">Select</span>
                  </th>
                  <th className="py-2.5 px-3 font-semibold">Security / Scheme</th>
                  <th className="py-2.5 px-3 font-semibold">Asset Class</th>
                  <th className="py-2.5 px-3 font-semibold text-center">Type</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Qty / Units</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Trade Price / NAV</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Total Amount</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {filteredTransactions.map((t) => {
                  const amount = t.quantity * t.price;
                  return (
                    <tr
                      key={t.id}
                      onClick={() => toggleTransaction(t.id)}
                      className={`hover:bg-elevated/40 cursor-pointer transition-colors ${
                        t.selected ? "" : "opacity-50 bg-base/30"
                      }`}
                    >
                      <td className="py-2.5 px-3">
                        {t.selected ? (
                          <CheckSquare className="w-4 h-4 text-accent" />
                        ) : (
                          <Square className="w-4 h-4 text-text-secondary" />
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-text-primary">
                        {t.symbol}
                        <span className="text-[10px] text-text-secondary block font-normal truncate max-w-[180px]">
                          {t.name}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold border border-border/80 bg-surface-elevated">
                          {t.asset_class}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                            t.transaction_type === "buy"
                              ? "bg-gain/15 text-gain-strong"
                              : "bg-loss/15 text-loss-strong"
                          }`}
                        >
                          {t.transaction_type}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {t.quantity.toLocaleString("en-IN")}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {formatCurrency(t.price)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold">
                        {formatCurrency(amount)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-text-secondary whitespace-nowrap">
                        {formatDate(t.transaction_date)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Feedback & Error alerts */}
          {commitError && (
            <div
              role="alert"
              className="p-3 rounded-xl border border-loss/30 bg-loss/10 text-loss-strong text-xs flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{commitError}</span>
            </div>
          )}

          {commitSuccess !== null && (
            <div
              role="status"
              className="p-3 rounded-xl border border-gain/30 bg-gain/10 text-gain-strong text-xs flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Successfully committed {commitSuccess} transactions to your live portfolio ledger!</span>
            </div>
          )}

          {/* Action Commit Button */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
            <span className="text-xs text-text-secondary">
              Transactions will be imported with FIFO realized capital gains matching.
            </span>

            <div className="flex items-center gap-3">
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-text-secondary hover:text-text-primary"
                >
                  Cancel
                </button>
              )}
              <button
                type="button"
                onClick={handleCommitLedger}
                disabled={isCommitting || selectedCount === 0}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-accent-contrast text-xs font-bold shadow-xs hover:opacity-90 disabled:opacity-50 transition-opacity press-scale"
              >
                {isCommitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" /> Committing to Ledger…
                  </>
                ) : (
                  <>
                    Commit {selectedCount} Transactions <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
