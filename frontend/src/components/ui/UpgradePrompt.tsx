"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useSubscription } from "@/lib/subscription";
import { getButtonClassNames, Button } from "@/components/Button";

export interface UpgradePromptProps {
  id: string;
  title: string;
  description: string;
  ctaText?: string;
  className?: string;
}

export function UpgradePrompt({
  id,
  title,
  description,
  ctaText = "Upgrade to Pro",
  className = "",
}: UpgradePromptProps) {
  const { isPro } = useSubscription();
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === "undefined") return true;
    try {
      const stored = localStorage.getItem(`indiscreener_upgrade_dismiss_${id}`);
      if (stored) {
        const timestamp = parseInt(stored, 10);
        if (Date.now() - timestamp < 24 * 60 * 60 * 1000) {
          return true;
        }
      }
      return false;
    } catch {
      return false;
    }
  });

  const handleDismiss = () => {
    try {
      localStorage.setItem(`indiscreener_upgrade_dismiss_${id}`, String(Date.now()));
    } catch {}
    setDismissed(true);
  };

  if (isPro || dismissed) return null;

  return (
    <div
      role="region"
      aria-label="Pro upgrade recommendation"
      className={`rounded-2xl border border-border/80 bg-surface/90 backdrop-blur-md p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-fade-in shadow-sm ${className}`.trim()}
    >
      <div className="flex items-start gap-3 min-w-0">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/20 text-accent font-bold text-xs">
          PRO
        </div>
        <div className="flex flex-col gap-0.5">
          <h4 className="text-sm font-bold text-text-primary">{title}</h4>
          <p className="text-xs text-text-secondary leading-relaxed max-w-xl">
            {description}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
        <Button variant="ghost" size="xs" onClick={handleDismiss} aria-label="Dismiss upgrade prompt">
          Dismiss
        </Button>
        <Link
          href="/pricing"
          className={getButtonClassNames("primary", "sm")}
        >
          {ctaText}
        </Link>
      </div>
    </div>
  );
}
