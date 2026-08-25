"use client";

import React, { useState } from "react";
import { toast } from "sonner";

interface ExportExcelButtonProps {
  symbol: string;
  className?: string;
  variant?: "compact" | "full";
}

export function ExportExcelButton({
  symbol,
  className = "",
  variant = "compact",
}: ExportExcelButtonProps) {
  const [loading, setLoading] = useState(false);

  const handleExport = async () => {
    if (loading) return;
    setLoading(true);

    try {
      const res = await fetch(`/api/backend/companies/${encodeURIComponent(symbol.toUpperCase())}/export/excel`, {
        method: "GET",
      });

      if (!res.ok) {
        throw new Error(`Failed to generate financial model (${res.status})`);
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${symbol.toUpperCase()}_10Y_Financial_Model.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      toast.success(`10Y Financial Model for ${symbol.toUpperCase()} downloaded successfully`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to download Excel model");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleExport}
      disabled={loading}
      aria-label={`Download 10-Year Financial Model for ${symbol} in Excel format`}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-surface text-text-primary text-xs font-semibold hover:bg-elevated transition-colors press-scale select-none disabled:opacity-60 disabled:cursor-not-allowed ${className}`}
    >
      {loading ? (
        <svg
          className="w-3.5 h-3.5 animate-spin text-accent"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
      ) : (
        <svg
          className="w-3.5 h-3.5 text-gain"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <path d="M8 13h2" />
          <path d="M8 17h2" />
          <path d="M14 13h2" />
          <path d="M14 17h2" />
        </svg>
      )}
      <span>{loading ? "Generating..." : variant === "full" ? "10Y Financial Model (.xlsx)" : "Excel Model (.xlsx)"}</span>
    </button>
  );
}
