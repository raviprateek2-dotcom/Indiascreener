"use client";

/**
 * Load data in a client component, once on mount, with an explicit
 * reload.
 *
 * This exists so the private pages don't each reinvent the shape that
 * PriceChart, SessionProvider and VerifyEmailPanel all converged on the
 * hard way:
 *
 * - **`loading` is derived, never stored.** It is simply "nothing has
 *   settled yet". A separate boolean set at the top of an effect causes
 *   a cascading render (react-hooks/set-state-in-effect) and adds two
 *   states that shouldn't exist — loading-while-loaded, and loaded-with-
 *   a-stale-error.
 * - **State is written only inside promise callbacks**, so the effect
 *   body performs no synchronous update.
 * - **A reload keeps the previous data on screen.** `loading` stays
 *   false while refetching, because blanking a populated table to show a
 *   spinner loses context the reader already had for no gain.
 *
 * `load` must be stable — a module-level function, or wrapped in
 * useCallback by the caller. It's in the dependency list, so an inline
 * arrow would refetch on every render.
 */

import { useCallback, useEffect, useState } from "react";

import { ApiError } from "./session";

type Settled<T> = { data: T; error: null } | { data: null; error: string };

export function useAsyncResource<T>(load: () => Promise<T>) {
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  // Bumping this re-runs the effect; it is the whole mechanism behind
  // reload(), and it means a refetch can't be triggered accidentally by
  // an unrelated re-render.
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void load()
      .then((data) => {
        if (!cancelled) setSettled({ data, error: null });
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        setSettled({
          data: null,
          error:
            caught instanceof ApiError
              ? caught.message
              : "Couldn't reach the server. Check your connection and try again.",
        });
      });
    return () => {
      cancelled = true;
    };
  }, [load, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  return {
    data: settled?.data ?? null,
    error: settled?.error ?? null,
    loading: settled === null,
    reload,
  };
}
