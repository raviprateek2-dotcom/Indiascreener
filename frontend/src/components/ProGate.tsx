"use client";

/**
 * ProGate — wraps Pro-only content. For free users, renders children
 * with a blur overlay and an upgrade CTA. Content is still rendered
 * (visible but blurred) so users can see what they're missing.
 *
 * Prompt 21 monetization.
 */

import Link from "next/link";
import { useEffect } from "react";
import { useSubscription } from "@/lib/subscription";
import { trackProGateImpression } from "@/lib/analytics";
import { getButtonClassNames } from "@/components/Button";
import type { ReactNode } from "react";

interface ProGateProps {
  children: ReactNode;
  feature?: string;
  variant?: "soft" | "hard";
}

export default function ProGate({ children, feature = "Pro Feature", variant = "soft" }: ProGateProps) {
  const { isPro } = useSubscription();

  useEffect(() => {
    if (!isPro) {
      trackProGateImpression({ feature, action: "view" });
    }
  }, [isPro, feature]);

  if (isPro) return <>{children}</>;

  if (variant === "hard") {
    return (
      <div className="rounded-xl border border-accent/20 bg-surface/90 p-8 text-center shadow-lg backdrop-blur-sm max-w-md mx-auto my-6 flex flex-col items-center gap-3">
        <div className="w-12 h-12 rounded-full bg-accent/10 flex items-center justify-center text-accent">
          <svg
            className="h-6 w-6"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
            />
          </svg>
        </div>
        <h3 className="font-display text-lg font-bold text-text-primary">
          Unlock {feature}
        </h3>
        <p className="text-sm text-text-secondary leading-relaxed max-w-sm">
          Access institutional-grade valuation models, forensic accounting audits, and unlimited custom screeners.
        </p>
        <Link
          href="/pricing"
          className={getButtonClassNames("primary", "md")}
        >
          Upgrade to Pro
        </Link>
      </div>
    );
  }

  return (
    <div className="relative">
      <div className="pointer-events-none select-none blur-sm opacity-60">
        {children}
      </div>
      <div className="absolute inset-0 flex items-center justify-center p-4">
        <div className="rounded-xl border border-border bg-surface/95 px-6 py-5 text-center shadow-xl backdrop-blur-md max-w-sm">
          <svg
            className="mx-auto mb-2 h-6 w-6 text-accent"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
            />
          </svg>
          <p className="text-sm font-semibold text-text-primary">
            {feature} requires Pro
          </p>
          <p className="text-xs text-text-secondary mt-1 mb-3">
            Upgrade to view unlimited models, backtests, and real-time alerts.
          </p>
          <Link
            href="/pricing"
            className={getButtonClassNames("primary", "sm")}
          >
            Upgrade to Pro
          </Link>
        </div>
      </div>
    </div>
  );
}
