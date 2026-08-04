"use client";

/**
 * Request a password reset link.
 *
 * **The response is the same whether or not the address has an account**,
 * because the backend deliberately makes it so — /auth/password-reset/request
 * returns the same message either way to avoid confirming which email
 * addresses are registered. This form must not undo that by, say,
 * showing a different message on 404. So it treats any non-network
 * outcome as success and says the same sentence every time.
 *
 * That's also why the confirmation says "if that address has an
 * account": stating it outright is more honest than implying an email is
 * definitely on its way, and it explains the silence if none arrives.
 */

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { ApiError, requestPasswordReset } from "@/lib/session";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (caught) {
      if (caught instanceof ApiError) {
        // Rate limiting is the one case worth surfacing: it's about the
        // request, not about whether the account exists.
        setError(
          caught.status === 429
            ? "Too many requests. Wait a minute and try again."
            : null,
        );
        setSent(caught.status !== 429);
      } else {
        setError("Couldn't reach the server. Check your connection and try again.");
      }
    }
    setSubmitting(false);
  }

  if (sent) {
    return (
      <div className="flex flex-col gap-4">
        <p
          role="status"
          className="rounded-md border-l-4 border-info bg-surface px-4 py-3 text-body text-text-primary"
        >
          If that address has an account, a reset link is on its way. The link
          works once and expires shortly.
        </p>
        <Link
          href="/login"
          className="text-body text-text-primary underline decoration-border underline-offset-4 hover:decoration-accent"
        >
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
      {error ? (
        <p
          role="alert"
          className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
        >
          {error}
        </p>
      ) : null}

      <label className="flex flex-col gap-1.5">
        <span className="text-label uppercase text-text-secondary">Email</span>
        <input
          type="email"
          name="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
          className="rounded-md border border-border bg-surface px-3 py-2 text-body text-text-primary focus:border-accent focus:outline-none"
        />
      </label>

      <button
        type="submit"
        disabled={submitting}
        className="rounded-md bg-accent px-4 py-2.5 text-body font-medium text-[color:theme(colors.base)] transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {submitting ? "Sending…" : "Send reset link"}
      </button>
    </form>
  );
}
