"use client";

import React, { memo } from "react";
import { ShieldCheck } from "lucide-react";

export interface EvidencePillProps {
  label?: string;
  onClick: () => void;
  className?: string;
  testId?: string;
}

export const EvidencePill = memo(function EvidencePill({
  label = "Evidence",
  onClick,
  className = "",
  testId = "evidence-pill-btn",
}: EvidencePillProps) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      title="Inspect deterministic calculation formula and filing source line items"
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-mono font-medium tracking-tight bg-elevated/80 hover:bg-elevated border border-border/80 hover:border-accent/40 text-text-secondary hover:text-accent transition-all cursor-pointer select-none group ${className}`}
    >
      <ShieldCheck className="w-3 h-3 text-accent transition-transform group-hover:scale-110" />
      <span>{label}</span>
    </button>
  );
});
