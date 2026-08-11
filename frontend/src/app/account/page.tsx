"use client";

/**
 * Self-service DPDP data export and account deletion.
 *
 * The backend endpoints this calls (POST /account/export, POST
 * /account/deletion) have existed since the DPDP compliance work
 * shipped -- there was simply no page a regular user could reach them
 * from. An admin-triggered equivalent already exists
 * (AdminAccountsPanel.tsx, for support requests made through another
 * channel); this mirrors its patterns rather than inventing new ones.
 *
 * Deletion asks for a typed "DELETE" rather than the admin panel's
 * "type the target's email" -- that pattern's friction comes from
 * forcing the admin to have actually identified the right account
 * among many. For a *self*-service deletion there is only one
 * possible target, so typing your own email (something you already
 * know trivially) would not reproduce that check -- it would be
 * exactly the kind of reflexive action a typed confirmation exists to
 * prevent. A fixed phrase preserves the real friction without the
 * false-safety theatre of asking someone to type a value they already
 * know by heart.
 */

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState, type FormEvent } from "react";

import { useSession } from "@/components/SessionProvider";
import { formatDate } from "@/lib/format";
import {
  ApiError,
  deleteSelfAccount,
  exportSelfAccount,
  logout as logoutRequest,
  updateHandle,
} from "@/lib/session";

const DELETE_CONFIRMATION = "DELETE";

export default function AccountPage() {
  const { status, user, refresh } = useSession();
  const router = useRouter();

  // Seeded once, the first time the signed-in user resolves -- a plain
  // useState initializer can't do this, since it only runs at the
  // initial render, while status is still "checking" and user is
  // still null. Adjusted directly during render (React's own
  // documented pattern for "derive state once from a prop/context
  // value that changed" -- https://react.dev/learn/you-might-not-need-an-effect),
  // not via useEffect: React discards this render and immediately
  // retries with the new state before committing, so there's no
  // flash and no extra render-effect-render round trip. handleSeeded
  // gates it to exactly once, so a later refresh() (e.g. after a
  // successful save, which already sets handleValue directly from
  // that save's own response) never clobbers whatever the person is
  // mid-typing.
  const [handleValue, setHandleValue] = useState("");
  const [handleSeeded, setHandleSeeded] = useState(false);
  const [handleSaving, setHandleSaving] = useState(false);
  const [handleError, setHandleError] = useState<string | null>(null);

  if (status === "signed-in" && !handleSeeded) {
    setHandleValue(user.handle ?? "");
    setHandleSeeded(true);
  }

  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const [confirming, setConfirming] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);

  async function handleExport() {
    setExporting(true);
    setExportError(null);
    try {
      const blob = await exportSelfAccount();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "indiscreener-data-export.json";
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setExportError("The export couldn't be generated. Try again in a moment.");
    }
    setExporting(false);
  }

  async function handleHandleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setHandleSaving(true);
    setHandleError(null);
    try {
      const result = await updateHandle(handleValue.trim() || null);
      setHandleValue(result.handle ?? "");
      await refresh();
    } catch (caught) {
      setHandleError(
        caught instanceof ApiError
          ? caught.message
          : "Couldn't save your handle. Try again in a moment.",
      );
    }
    setHandleSaving(false);
  }

  async function handleDeleteSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (confirmText.trim().toUpperCase() !== DELETE_CONFIRMATION) return;

    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteSelfAccount();
      // Shown first, before the redirect completes, so the deletion
      // itself is acknowledged rather than the page just vanishing to "/".
      setDeleted(true);
      try {
        await logoutRequest();
      } catch {
        // Even a failed logout call should drop the local session --
        // same reasoning as SiteHeader.tsx's own sign-out handler. The
        // account is already anonymized server-side either way.
      }
      await refresh();
      router.push("/");
    } catch (caught) {
      setDeleteError(
        caught instanceof ApiError
          ? caught.message
          : "Couldn't delete the account. Try again in a moment.",
      );
      setDeleting(false);
    }
  }

  if (status === "checking") {
    return (
      <main className="mx-auto max-w-2xl px-6 py-10 lg:px-8 lg:py-14">
        <p className="text-body text-text-secondary">Loading…</p>
      </main>
    );
  }

  if (status === "signed-out") {
    return (
      <main className="mx-auto flex max-w-md flex-col gap-4 px-6 py-14 lg:py-20">
        <h1 className="font-display text-section-heading text-text-primary">Account</h1>
        <p className="text-body text-text-secondary">
          Sign in to view your account details, download your data, or delete
          your account.
        </p>
        <div className="flex gap-3">
          <Link
            href="/login"
            className="rounded-md bg-accent px-4 py-2 text-body font-medium text-[color:theme(colors.base)] transition-opacity hover:opacity-90"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="rounded-md border border-border px-4 py-2 text-body text-text-primary transition-colors hover:bg-elevated"
          >
            Create an account
          </Link>
        </div>
      </main>
    );
  }

  if (deleted) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-14 lg:py-20">
        <p
          role="status"
          className="rounded-md border-l-4 border-info bg-surface px-4 py-3 text-body text-text-primary"
        >
          Your account has been deleted. Signing you out…
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-10 px-6 py-10 lg:px-8 lg:py-14">
      <h1 className="font-display text-section-heading text-text-primary">Account</h1>

      <section className="flex flex-col gap-2" aria-labelledby="account-info">
        <h2 id="account-info" className="font-display text-card-heading text-text-primary">
          Details
        </h2>
        <dl className="flex flex-col gap-1.5 text-body">
          <div className="flex justify-between gap-4">
            <dt className="text-text-secondary">Email</dt>
            <dd className="text-text-primary">{user.email}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-text-secondary">Member since</dt>
            <dd className="text-text-primary">{formatDate(user.created_at)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-text-secondary">Email verified</dt>
            <dd className="text-text-primary">{user.email_verified ? "Yes" : "No"}</dd>
          </div>
        </dl>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="public-handle">
        <h2 id="public-handle" className="font-display text-card-heading text-text-primary">
          Display name
        </h2>
        <p className="text-body text-text-secondary">
          Shown as the creator on screens you publish publicly. Leave
          blank and they show as &quot;Anonymous&quot; instead -- your
          email is never shown.
        </p>
        {handleError ? (
          <p role="alert" className="text-body text-loss">
            {handleError}
          </p>
        ) : null}
        <form onSubmit={handleHandleSubmit} className="flex items-end gap-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="handle-input" className="text-label uppercase text-text-secondary">
              Handle
            </label>
            <input
              id="handle-input"
              value={handleValue}
              onChange={(e) => setHandleValue(e.target.value)}
              placeholder="not set"
              autoComplete="off"
              className="w-56 rounded-md border border-border bg-surface px-3 py-2 text-body text-text-primary focus:border-accent focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={handleSaving}
            className="rounded-md border border-border px-4 py-2 text-body text-text-primary transition-colors hover:bg-elevated disabled:opacity-60"
          >
            {handleSaving ? "Saving…" : "Save"}
          </button>
        </form>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="export-data">
        <h2 id="export-data" className="font-display text-card-heading text-text-primary">
          Your data
        </h2>
        <p className="text-body text-text-secondary">
          Download everything tied to your account -- watchlist, alerts,
          screens, portfolio transactions, learning progress, and
          notifications -- as a single JSON file.
        </p>
        {exportError ? (
          <p role="alert" className="text-body text-loss">
            {exportError}
          </p>
        ) : null}
        <button
          type="button"
          onClick={handleExport}
          disabled={exporting}
          className="self-start rounded-md border border-border px-4 py-2 text-body text-text-primary transition-colors hover:bg-elevated disabled:opacity-60"
        >
          {exporting ? "Preparing…" : "Download your data"}
        </button>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="delete-account">
        <h2 id="delete-account" className="font-display text-card-heading text-text-primary">
          Delete account
        </h2>
        <p className="text-body text-text-secondary">
          This permanently anonymizes your account and removes your
          watchlist, alerts, screens, portfolio transactions, notifications,
          and push subscriptions. It cannot be undone, and you&apos;ll be
          signed out immediately.
        </p>
        {deleteError ? (
          <p role="alert" className="text-body text-loss">
            {deleteError}
          </p>
        ) : null}

        {!confirming ? (
          <button
            type="button"
            onClick={() => {
              setConfirming(true);
              setConfirmText("");
              setDeleteError(null);
            }}
            className="self-start rounded-md border border-loss px-4 py-2 text-body text-loss transition-colors hover:bg-loss hover:text-[color:theme(colors.base)]"
          >
            Delete my account
          </button>
        ) : (
          <form onSubmit={handleDeleteSubmit} className="flex flex-col items-start gap-2">
            <label htmlFor="delete-confirm" className="text-label text-text-secondary">
              Type DELETE to confirm
            </label>
            <div className="flex gap-2">
              <input
                id="delete-confirm"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                autoComplete="off"
                className="rounded-md border border-border bg-surface px-3 py-2 text-body text-text-primary focus:border-accent focus:outline-none"
              />
              <button
                type="submit"
                disabled={
                  deleting || confirmText.trim().toUpperCase() !== DELETE_CONFIRMATION
                }
                className="rounded-md bg-loss px-4 py-2 text-body text-[color:theme(colors.base)] disabled:opacity-40"
              >
                {deleting ? "Deleting…" : "Confirm delete"}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                disabled={deleting}
                className="rounded-md border border-border px-4 py-2 text-body text-text-secondary transition-colors hover:bg-elevated disabled:opacity-60"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}
