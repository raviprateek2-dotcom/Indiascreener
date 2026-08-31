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
      className="border-b border-accent/25 bg-accent/10 text-text-primary"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-6 py-2.5 text-sm lg:px-8">
        <Mail className="h-4 w-4 text-accent shrink-0" />
        <p className="min-w-0 flex-1 text-text-secondary">
          {state === "sent" ? (
            <span className="text-text-primary">
              Verification email sent, check your inbox (and spam).
            </span>
          ) : state === "error" ? (
            <span className="text-loss-strong">
              Couldn&rsquo;t send right now. Please try again in a minute.
            </span>
          ) : (
            <>
              Verify your email to secure your account and unlock Pro checkout.
            </>
          )}
        </p>
        {state !== "sent" ? (
          <button
            type="button"
            onClick={resend}
            disabled={state === "sending"}
            className="shrink-0 rounded-md border border-accent/40 px-3 py-1 font-medium text-accent transition-colors hover:bg-accent/15 disabled:opacity-60"
          >
            {state === "sending" ? "Sending…" : "Resend link"}
          </button>
        ) : null}
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss"
          className="shrink-0 rounded-md px-2 py-1 text-text-secondary/70 transition-colors hover:text-text-primary"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
