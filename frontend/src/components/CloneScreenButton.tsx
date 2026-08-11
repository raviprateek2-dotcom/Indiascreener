"use client";

/**
 * Copy a public screen into your own account -- the deferred piece
 * from the community-screens session. POST /screener/screens/{slug}/
 * clone has existed since Prompt 17 Slice C with no frontend caller.
 * Requires login (a clone needs a real owner, per the backend's own
 * comment) -- unlike ReportScreenButton, this one does need a sign-in
 * gate, since there's nowhere anonymous to put the copy.
 */

import Link from "next/link";
import { useState } from "react";

import { useSession } from "./SessionProvider";
import { ApiError, cloneScreen } from "@/lib/session";

export function CloneScreenButton({ slug }: { slug: string }) {
  const { status } = useSession();
  const [cloning, setCloning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [clonedSlug, setClonedSlug] = useState<string | null>(null);

  async function handleClick() {
    setCloning(true);
    setError(null);
    try {
      const clone = await cloneScreen(slug);
      setClonedSlug(clone.share_slug);
    } catch (caught) {
      setError(
        caught instanceof ApiError ? caught.message : "Couldn't clone that screen.",
      );
    }
    setCloning(false);
  }

  if (clonedSlug) {
    return (
      <Link
        href={`/screener?share=${clonedSlug}`}
        className="text-label uppercase text-accent hover:underline"
      >
        Cloned — view your copy
      </Link>
    );
  }

  if (status !== "signed-in") {
    return (
      <span className="text-label uppercase text-text-secondary">Sign in to clone</span>
    );
  }

  return (
    <>
      {error ? (
        <p role="alert" className="text-label text-loss">
          {error}
        </p>
      ) : null}
      <button
        type="button"
        onClick={handleClick}
        disabled={cloning}
        className="text-label uppercase text-text-secondary transition-colors hover:text-text-primary disabled:opacity-60"
      >
        {cloning ? "Cloning…" : "Clone"}
      </button>
    </>
  );
}
