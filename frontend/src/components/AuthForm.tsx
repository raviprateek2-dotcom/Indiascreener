"use client";

/**
 * Shared sign-in / create-account form.
 *
 * One component rather than two near-identical pages, because the parts
 * that must not drift — how errors are surfaced, how the submit button
 * is disabled, how the password field is labelled — are exactly the
 * parts that would drift if copied.
 *
 * The backend's `detail` string is shown verbatim. "An account with this
 * email already exists" and "Incorrect email or password" are both
 * things the person can act on, and replacing them with a generic
 * message would hide the fix. Login deliberately does not distinguish
 * unknown-email from wrong-password — that's the backend's choice, made
 * to avoid confirming which addresses have accounts, and this form
 * simply doesn't undo it.
 */

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { useSession } from "./SessionProvider";
import { ApiError, login, signup } from "@/lib/session";

// Recorded with the account at signup, per the DPDP consent columns on
// users.accounts. Bump when the wording the user agrees to changes.
const CONSENT_VERSION = "v1";

// Mirrors SignupRequest.password's own min_length in
// backend/app/schemas/auth.py, so the first feedback about a too-short
// password arrives before a round trip rather than after. Deliberately
// equal to the server's rule, not stricter: a stricter client would
// reject passwords the password-reset endpoint would happily accept,
// and the two flows disagreeing about what's valid is worse than either
// rule on its own.
const MIN_PASSWORD_LENGTH = 10;

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const { refresh } = useSession();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isSignup = mode === "signup";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (!email) {
        setError("Email is required");
        setSubmitting(false);
        return;
      }
      if (!password) {
        setError("Password is required");
        setSubmitting(false);
        return;
      }
      if (isSignup && password.length < MIN_PASSWORD_LENGTH) {
        setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
        setSubmitting(false);
        return;
      }
      if (isSignup && !consent) {
        setError("You must agree to the terms to create an account");
        setSubmitting(false);
        return;
      }

      if (isSignup) {
        await signup({
          email,
          password,
          consent_given: consent,
          consent_version: CONSENT_VERSION,
        });
      } else {
        await login(email, password);
      }
      await refresh();
      router.push("/");
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Couldn't reach the server. Check your connection and try again.",
      );
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
      {error ? (
        // role="alert" so it's announced when it appears, rather than
        // being a colour change a screen reader never mentions.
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

      {/* The hint is a sibling of the label, not a child of it. Inside
          the label it becomes part of the field's *accessible name*, so
          a screen reader announces the whole paragraph where it should
          say "Password". aria-describedby is the right relationship for
          guidance, and it already points here. */}
      <div className="flex flex-col gap-1.5">
        <label className="flex flex-col gap-1.5">
          <span className="text-label uppercase text-text-secondary">Password</span>
          <input
            type="password"
            name="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={isSignup ? MIN_PASSWORD_LENGTH : undefined}
            autoComplete={isSignup ? "new-password" : "current-password"}
            aria-describedby={isSignup ? "password-hint" : undefined}
            className="rounded-md border border-border bg-surface px-3 py-2 text-body text-text-primary focus:border-accent focus:outline-none"
          />
        </label>
        {isSignup ? (
          <span id="password-hint" className="text-label text-text-secondary">
            At least {MIN_PASSWORD_LENGTH} characters. A passphrase of a few
            unrelated words is easier to remember and harder to guess than a
            short one with symbols in it.
          </span>
        ) : null}
      </div>

      {isSignup ? (
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            required
            className="mt-1"
          />
          <span className="text-body text-text-secondary">
            I understand IndiScreener is an informational tool, not investment
            advice, and I agree to my account data being stored so the service
            can work.
          </span>
        </label>
      ) : null}

      <button
        type="submit"
        disabled={submitting}
        /* The dark foreground is written as an explicit theme lookup
           because `text-base` is ambiguous: Tailwind ships it as a
           font-size utility, and this config also defines a `base`
           colour. Whichever wins would be down to CSS ordering rather
           than intent, which is not a thing to leave to chance on the
           one control that carries the accent colour. */
        className="rounded-md bg-accent px-4 py-2.5 text-body font-medium text-[color:theme(colors.base)] transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {submitting
          ? isSignup
            ? "Creating account…"
            : "Signing in…"
          : isSignup
            ? "Create account"
            : "Sign in"}
      </button>
    </form>
  );
}
