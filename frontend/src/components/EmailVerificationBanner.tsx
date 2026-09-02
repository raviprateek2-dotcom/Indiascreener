"use client";

import { useState } from "react";
import { Mail } from "lucide-react";

import { useSession } from "@/components/SessionProvider";
import { resendVerification } from "@/lib/session";

const DISMISS_KEY = "ts-verify-banner-dismissed";

function wasDismissed(): boolean {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * A soft nudge for signed-in users who haven't verified their email yet.
 * Non-blocking (they can use the app), dismissible for the current session,
 * and it returns next session until they verify. The Pro checkout is the one
 * place that actually requires verification.
 */
export function EmailVerificationBanner() {
  const session = useSession();
  const [dismissed, setDismissed] = useState<boolean>(() => wasDismissed());
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  if (session.status !== "signed-in" || session.user.email_verified || dismissed) {
    return null;
  }

  async function resend() {
    setState("sending");
    try {
      await resendVerification();
      setState("sent");
    } catch {
      setState("error");
    }
  }

  function dismiss() {
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore — falls back to in-memory dismissal */
    }
    setDismissed(true);
  }

  return (
    <div
      role="status"
      className="fixed bottom-20 right-4 sm:bottom-6 sm:right-6 z-40 max-w-md rounded-2xl border border-border/80 bg-surface/95 backdrop-blur-md shadow-2xl p-3.5 animate-fade-in"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/10 text-accent shrink-0">
          <Mail className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1 text-xs">
          {state === "sent" ? (
            <p className="text-text-primary font-medium">
              Verification email sent, check your inbox (and spam).
            </p>
          ) : state === "error" ? (
            <p className="text-loss-strong font-medium">
              Couldn&rsquo;t send right now. Please try again in a minute.
            </p>
          ) : (
            <p className="text-text-secondary">
              Verify your email to secure your account and unlock Pro.
            </p>
          )}
        </div>
        {state !== "sent" ? (
          <button
            type="button"
            onClick={resend}
            disabled={state === "sending"}
            className="shrink-0 text-xs font-semibold px-2.5 py-1 rounded-lg bg-accent/10 border border-accent/30 text-accent hover:bg-accent hover:text-accent-contrast transition-colors disabled:opacity-60 press-scale"
          >
            {state === "sending" ? "Sending…" : "Resend"}
          </button>
        ) : null}
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss"
          className="shrink-0 rounded-lg p-1 text-text-secondary/70 hover:text-text-primary hover:bg-surface-elevated transition-colors text-xs"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
