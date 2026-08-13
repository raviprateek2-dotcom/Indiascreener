"use client";

/**
 * Set a new password from an emailed reset link.
 *
 * The token comes from the query string, so this is a client component
 * behind a Suspense boundary, same as VerifyEmailPanel.
 *
 * On success it sends the person to sign in rather than signing them in
 * automatically. The backend doesn't issue a session here, and inventing
 * one on the client would mean a second login call with a password we'd
 * be holding in state purely to replay it. Ending at the sign-in form is
 * one extra step and no stored credential.
 */

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

import { ApiError, confirmPasswordReset } from "@/lib/session";

// Mirrors PasswordResetConfirmRequest.new_password's min_length in
// backend/app/schemas/auth.py. Equal to the server's rule, not stricter.
const MIN_PASSWORD_LENGTH = 10;

export function ResetPasswordForm() {
  const token = useSearchParams().get("token");
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) {
      setError("This link is missing its reset code.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await confirmPasswordReset(token, password);
      setDone(true);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Couldn't reach the server. Check your connection and try again.",
      );
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="flex flex-col gap-4">
        <p
          role="status"
          className="rounded-md border-l-4 border-gain bg-surface px-4 py-3 text-body text-text-primary"
        >
          Your password has been changed.
        </p>
        <Link
          href="/login"
          className="text-body text-text-primary underline decoration-border underline-offset-4 hover:decoration-accent"
        >
          Sign in with your new password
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

      {!token ? (
        <p className="text-body text-text-secondary">
          This link is missing its reset code. Request a new one from{" "}
          <Link
            href="/forgot-password"
            className="text-text-primary underline decoration-border underline-offset-4 hover:decoration-accent"
          >
            the reset page
          </Link>
          .
        </p>
      ) : null}

      {/* Hint outside the label, same reason as AuthForm: inside it, the
          hint becomes part of the field's accessible name instead of its
          description. */}
      <div className="flex flex-col gap-1.5">
        <label className="flex flex-col gap-1.5">
          <span className="text-label uppercase text-text-secondary">
            New password
          </span>
          <input
            type="password"
            name="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={MIN_PASSWORD_LENGTH}
            autoComplete="new-password"
            aria-describedby="new-password-hint"
            className="rounded-md border border-border bg-surface px-3 py-2 text-body text-text-primary focus:border-accent focus:outline-none"
          />
        </label>
        <span id="new-password-hint" className="text-label text-text-secondary">
          At least {MIN_PASSWORD_LENGTH} characters.
        </span>
      </div>

      <button
        type="submit"
        disabled={submitting || !token}
        className="rounded-md bg-accent px-4 py-2.5 text-body font-medium text-[color:theme(colors.base)] transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {submitting ? "Saving…" : "Set new password"}
      </button>
    </form>
  );
}
