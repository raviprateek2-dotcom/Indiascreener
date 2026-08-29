"use client";

/**
 * Manage your own saved screens -- the deferred piece from the
 * community-screens session. GET /screener/screens/mine has existed
 * since Prompt 20 (only ever consumed by the alerts page's screen
 * picker until now); PATCH /screener/screens/{slug} has existed since
 * Prompt 17 Slice C with no frontend caller at all.
 *
 * No delete here -- confirmed by reading the router directly, there is
 * no delete-a-screen endpoint anywhere in the backend. Unpublishing
 * (the toggle below) already removes a screen from the discover feed,
 * which covers the actual need; deleting the row itself is a separate,
 * bigger decision (hard delete vs. soft, what happens to any
 * ScreenReport rows referencing it) deliberately left for later.
 */

import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";

import { useSession } from "@/components/SessionProvider";
import { Disclaimer } from "@/components/Disclaimer";
import { formatDate } from "@/lib/format";
import { ApiError, fetchMyScreens, updateScreenVisibility } from "@/lib/session";
import type { MyScreen } from "@/lib/types";
import { useAsyncResource } from "@/lib/useAsyncResource";

export default function MyScreensPage() {
  const { status } = useSession();
  const loadScreens = useCallback(() => fetchMyScreens(), []);
  const screens = useAsyncResource(loadScreens);

  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [toggleError, setToggleError] = useState<string | null>(null);

  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleToggle(screen: MyScreen) {
    if (!screen.share_slug) return;
    setBusySlug(screen.share_slug);
    setToggleError(null);
    try {
      await updateScreenVisibility(screen.share_slug, { is_public: !screen.is_public });
      screens.reload();
    } catch (caught) {
      setToggleError(
        caught instanceof ApiError ? caught.message : "Couldn't update that screen.",
      );
    }
    setBusySlug(null);
  }

  function startEditing(screen: MyScreen) {
    setEditingSlug(screen.share_slug);
    setEditName(screen.name);
    setEditDescription(screen.description ?? "");
    setEditError(null);
  }

  async function handleEditSubmit(event: FormEvent<HTMLFormElement>, screen: MyScreen) {
    event.preventDefault();
    if (!screen.share_slug || !editName.trim()) return;
    setSaving(true);
    setEditError(null);
    try {
      await updateScreenVisibility(screen.share_slug, {
        is_public: screen.is_public,
        name: editName.trim(),
        description: editDescription.trim() || undefined,
      });
      setEditingSlug(null);
      screens.reload();
    } catch (caught) {
      setEditError(
        caught instanceof ApiError ? caught.message : "Couldn't save those changes.",
      );
    }
    setSaving(false);
  }

  if (status === "checking") {
    return (
      <main className="mx-auto max-w-3xl px-6 py-10 lg:px-8 lg:py-14">
        <p className="text-body text-text-secondary">Loading…</p>
      </main>
    );
  }

  if (status === "signed-out") {
    return (
      <main className="mx-auto flex max-w-md flex-col gap-4 px-6 py-14 lg:py-20">
        <h1 className="font-display text-section-heading text-text-primary">My Screens</h1>
        <p className="text-body text-text-secondary">
          Sign in to manage the screens you&apos;ve saved and published.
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

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-10 lg:px-8 lg:py-14">
      <h1 className="font-display text-section-heading text-text-primary">My Screens</h1>

      {toggleError ? (
        <p
          role="alert"
          className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
        >
          {toggleError}
        </p>
      ) : null}

      {screens.loading ? (
        <div className="flex flex-col gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 w-full animate-pulse rounded-md bg-elevated" />
          ))}
        </div>
      ) : screens.error ? (
        <p
          role="alert"
          className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
        >
          {screens.error}
        </p>
      ) : !screens.data || screens.data.length === 0 ? (
        <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
          You haven&apos;t saved any screens yet.{" "}
          <Link href="/screener" className="text-accent hover:underline">
            Build one on the screener
          </Link>{" "}
          and share it to save it here.
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {screens.data.map((screen) => (
            <li
              key={screen.id}
              className="flex flex-col gap-2 rounded-md border border-border bg-surface px-4 py-4"
            >
              {editingSlug === screen.share_slug ? (
                <form
                  onSubmit={(e) => handleEditSubmit(e, screen)}
                  className="flex flex-col gap-3"
                >
                  {editError ? (
                    <p role="alert" className="text-label text-loss">
                      {editError}
                    </p>
                  ) : null}
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor={`edit-name-${screen.id}`}
                      className="text-label uppercase text-text-secondary"
                    >
                      Name
                    </label>
                    <input
                      id={`edit-name-${screen.id}`}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      required
                      maxLength={128}
                      className="rounded-md border border-border bg-base px-3 py-2 text-body text-text-primary focus:border-accent focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor={`edit-description-${screen.id}`}
                      className="text-label uppercase text-text-secondary"
                    >
                      Description
                    </label>
                    <textarea
                      id={`edit-description-${screen.id}`}
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      maxLength={1000}
                      rows={2}
                      className="rounded-md border border-border bg-base px-3 py-2 text-body text-text-primary focus:border-accent focus:outline-none"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={saving || !editName.trim()}
                      className="self-start rounded-md bg-accent px-3 py-1.5 text-label uppercase text-[color:theme(colors.base)] disabled:opacity-60"
                    >
                      {saving ? "Saving…" : "Save"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingSlug(null)}
                      disabled={saving}
                      className="rounded-md border border-border px-3 py-1.5 text-label uppercase text-text-secondary disabled:opacity-60"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <span className="font-display text-card-heading text-text-primary">
                      {screen.name}
                    </span>
                    <span
                      className={[
                        "text-label uppercase",
                        screen.is_public ? "text-gain" : "text-text-secondary",
                      ].join(" ")}
                    >
                      {screen.is_public ? "Public" : "Private"}
                    </span>
                  </div>
                  {screen.description ? (
                    <p className="text-body text-text-secondary">{screen.description}</p>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-label text-text-secondary">
                    <span>{screen.type}</span>
                    <span>Updated {formatDate(screen.updated_at)}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4">
                    {screen.share_slug ? (
                      <Link
                        href={`/screener?share=${screen.share_slug}`}
                        className="text-label uppercase text-accent hover:underline"
                      >
                        View
                      </Link>
                    ) : (
                      <span className="text-label uppercase text-text-secondary">
                        Not shared yet
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleToggle(screen)}
                      disabled={busySlug === screen.share_slug || !screen.share_slug}
                      className="text-label uppercase text-text-secondary transition-colors hover:text-text-primary disabled:opacity-60"
                    >
                      {busySlug === screen.share_slug
                        ? "Working…"
                        : screen.is_public
                          ? "Unpublish"
                          : "Publish"}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditing(screen)}
                      className="text-label uppercase text-text-secondary transition-colors hover:text-text-primary"
                    >
                      Edit
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <Disclaimer />
    </main>
  );
}
