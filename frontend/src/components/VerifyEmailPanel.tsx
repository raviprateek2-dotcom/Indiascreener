"use client";

/**
 * Handles the link from the verification email.
 *
 * The token arrives in the query string, so this reads it with
 * useSearchParams and is wrapped in a Suspense boundary by its page —
 * required in the App Router, and the reason this is a separate
 * component rather than inline.
 *
 * Same shape as SessionProvider and PriceChart: one settled `status`
 * rather than parallel booleans, and state written only inside a promise
 * callback. Verification runs exactly once per token, so an effect that
 * could re-run on a re-render would consume a single-use token twice and
 * report failure for a link that actually worked.
 */

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, useRef } from "react";

import { useSession } from "./SessionProvider";
import { verifyEmail } from "@/lib/session";

type Status =
  | { state: "checking" }
  | { state: "ok"; message: string }
  | { state: "failed"; message: string };

const MISSING_TOKEN: Status = {
  state: "failed",
  message: "This link is missing its verification code.",
};

export function VerifyEmailPanel() {
  const token = useSearchParams().get("token");
  const { refresh } = useSession();
  // null means "the request hasn't settled yet". A missing token isn't
  // stored here at all -- see below.
  const [result, setResult] = useState<Status | null>(null);

  /**
   * Whether the link carries a token is knowable at render time, so it
   * is derived rather than written into state by an effect. Doing it in
   * the effect was a real mistake and not just a lint complaint: it
   * meant rendering "checking" for a frame on a link that could never
   * check, then replacing it with an error.
   */
  const status: Status = !token ? MISSING_TOKEN : (result ?? { state: "checking" });

  const calledRef = useRef(false);

  useEffect(() => {
    if (!token) return;
    if (calledRef.current) return;
    calledRef.current = true;

    let cancelled = false;
    void verifyEmail(token)
      .then((response) => {
        if (cancelled) return;
        setResult({ state: "ok", message: response.message });
        // The account's verified flag has changed, and the header shows
        // session-derived state, so re-read it rather than leaving a
        // stale session on screen.
        void refresh();
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setResult({
          state: "failed",
          message:
            error instanceof Error
              ? error.message
              : "This verification link is invalid or has expired.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [token, refresh]);

  if (status.state === "checking") {
    return <p className="text-body text-text-secondary">Checking your link…</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      <p
        role="status"
        className={[
          "rounded-md border-l-4 bg-surface px-4 py-3 text-body text-text-primary",
          status.state === "ok" ? "border-gain" : "border-loss",
        ].join(" ")}
      >
        {status.message}
      </p>

      {status.state === "failed" ? (
        // A dead link is a dead end unless it says what to do next.
        // Verification links are single-use and time-limited, so the
        // most likely cause is simply that it was already used.
        <p className="text-body text-text-secondary">
          Verification links can only be used once and expire after a while.
          If you&apos;ve already verified, just{" "}
          <Link
            href="/login"
            className="text-text-primary underline decoration-border underline-offset-4 hover:decoration-accent"
          >
            sign in
          </Link>
          .
        </p>
      ) : (
        <Link
          href="/"
          className="text-body text-text-primary underline decoration-border underline-offset-4 hover:decoration-accent"
        >
          Continue to IndiScreener
        </Link>
      )}
    </div>
  );
}
