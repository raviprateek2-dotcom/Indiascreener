"use client";

import React, { useState } from "react";
import { Card } from "./Card";
import { Badge } from "./Badge";

export interface MethodologyDisclosureProps {
  title: string;
  formula: string;
  source: string;
  threshold?: string;
  interpretation?: string;
  className?: string;
}

export function MethodologyDisclosure({
  title,
  formula,
  source,
  threshold,
  interpretation,
  className = "",
}: MethodologyDisclosureProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className={`relative inline-flex flex-col ${className}`.trim()}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="inline-flex items-center gap-1 text-xs text-accent hover:underline press-scale focus-visible:ring-2 focus-visible:ring-accent rounded outline-none"
        aria-expanded={isOpen}
      >
        <span className="font-mono">ⓘ</span>
        <span>How it&apos;s calculated</span>
      </button>

      {isOpen && (
        <Card
          variant="elevated"
          padding="sm"
          className="mt-2 text-xs flex flex-col gap-2 max-w-sm border-border/80 shadow-md animate-in fade-in"
        >
          <div className="flex items-center justify-between border-b border-border/40 pb-1.5">
            <span className="font-semibold text-text-primary">{title}</span>
            <Badge variant="neutral" size="sm">
              Methodology
            </Badge>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[10px] uppercase font-bold text-text-secondary">
              Formula
            </span>
            <code className="p-1.5 rounded bg-base border border-border/60 font-mono text-[11px] text-text-primary overflow-x-auto">
              {formula}
            </code>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-border/40 text-[11px]">
            <div>
              <span className="text-text-secondary block text-[10px] uppercase">
                Data Source
              </span>
              <span className="font-medium text-text-primary">{source}</span>
            </div>
            {threshold && (
              <div>
                <span className="text-text-secondary block text-[10px] uppercase">
                  Threshold
                </span>
                <span className="font-mono font-medium text-accent">
                  {threshold}
                </span>
              </div>
            )}
          </div>

          {interpretation && (
            <p className="text-[11px] text-text-secondary leading-relaxed pt-1 border-t border-border/40">
              {interpretation}
            </p>
          )}
        </Card>
      )}
    </div>
  );
}
