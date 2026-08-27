"use client";

/**
 * ProGate — wraps Pro-only content. For free users, renders children
 * with a blur overlay and an upgrade CTA. Content is still rendered
 * (visible but blurred) so users can see what they're missing.
 *
 * Prompt 21 monetization.
 */

import Link from "next/link";
import { useSubscription } from "@/lib/subscription";
import type { ReactNode } from "react";

interface ProGateProps {
  children: ReactNode;
  feature?: string;
}

export default function ProGate({ children, feature }: ProGateProps) {
  const { isPro } = useSubscription();

  if (isPro) return <>{children}</>;

  return (
    <div className="relative">
      <div className="pointer-events-none select-none blur-sm opacity-60">
        {children}
      </div>
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="rounded-lg border border-border bg-surface/95 px-6 py-4 text-center shadow-lg backdrop-blur-sm">
          <svg
            className="mx-auto mb-2 h-6 w-6 text-text-secondary"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
            />
          </svg>
          <p className="text-sm font-medium text-heading">
            {feature ? `${feature} requires` : "This feature requires"} Pro
          </p>
          <Link
            href="/pricing"
            className="mt-2 inline-block rounded-md bg-accent px-4 py-1.5 text-xs font-semibold text-black transition-colors hover:bg-accent/90"
          >
            Upgrade to Pro
          </Link>
        </div>
      </div>
    </div>
  );
}
