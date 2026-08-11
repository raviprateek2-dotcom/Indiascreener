"use client";

/**
 * Report a public screen for admin review -- Prompt 17 Slice C's
 * report/moderation flow. Deliberately no sign-in gate: the backend
 * accepts an anonymous reporter on purpose (POST /screener/screens/
 * {slug}/report has no auth dependency, no CSRF check either -- see
 * that router function's own docstring), so this component doesn't
 * add a barrier the backend doesn't have.
 *
 * No typed confirmation the way account deletion has one -- filing a
 * report only creates a row in an admin review queue, not an
 * irreversible action against the reporter's own data. A plain reveal
 * (button -> reason field -> submit) is enough friction to prevent an
 * accidental click without demanding memorized/typed text.
 */

import { useState, type FormEvent } from "react";

import { ApiError, reportScreen } from "@/lib/session";

export function ReportScreenButton({ slug }: { slug: string }) {
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await reportScreen(slug, reason.trim());
      setSubmitted(true);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Couldn't submit the report. Try again in a moment.",
      );
    }
    setSubmitting(false);
  }

  if (submitted) {
    return (
      <p role="status" className="text-label text-text-secondary">
        Thanks — this has been sent for review.
      </p>
    );
  }

  if (!reporting) {
    return (
      <button
        type="button"
        onClick={() => setReporting(true)}
        className="text-label uppercase text-text-secondary transition-colors hover:text-loss"
      >
        Report
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col items-end gap-2">
      {error ? (
        <p role="alert" className="text-label text-loss">
          {error}
        </p>
      ) : null}
      <label htmlFor={`report-reason-${slug}`} className="sr-only">
        Reason for reporting
      </label>
      <textarea
        id={`report-reason-${slug}`}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        required
        maxLength={1000}
        rows={2}
        placeholder="What's wrong with this screen?"
        className="w-64 rounded-md border border-border bg-base px-3 py-2 text-body text-text-primary focus:border-accent focus:outline-none"
      />
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={submitting || !reason.trim()}
          className="rounded-md bg-loss px-3 py-1 text-label uppercase text-[color:theme(colors.base)] disabled:opacity-40"
        >
          {submitting ? "Submitting…" : "Submit report"}
        </button>
        <button
          type="button"
          onClick={() => setReporting(false)}
          disabled={submitting}
          className="rounded-md border border-border px-3 py-1 text-label uppercase text-text-secondary disabled:opacity-60"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
