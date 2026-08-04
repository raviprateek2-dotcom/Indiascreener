"use client";

/**
 * The signed-in user, resolved once and shared.
 *
 * Every private page needs to know who's signed in, and each of them
 * calling /auth/me independently would mean several identical requests
 * per navigation and several different answers in flight at once. This
 * resolves it once at the root.
 *
 * The shape follows the lesson from PriceChart: one settled value rather
 * than parallel `user` / `loading` / `error` flags. `status` is a single
 * discriminated field, so "still checking" and "checked, signed out"
 * cannot both look like `user === null` — a distinction that decides
 * whether a page shows a spinner or a sign-in prompt, and getting it
 * wrong flashes the wrong one on every load.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { fetchCurrentUser } from "@/lib/session";
import type { User } from "@/lib/types";

type SessionState =
  | { status: "checking"; user: null }
  | { status: "signed-in"; user: User }
  | { status: "signed-out"; user: null };

type SessionValue = SessionState & {
  /** Re-reads /auth/me. Called after sign-in, sign-out and verification. */
  refresh: () => Promise<void>;
};

const SessionContext = createContext<SessionValue | null>(null);

/**
 * Resolving and storing are separated on purpose. This function performs
 * no state update, so the mount effect below can call it and then set
 * state *inside a promise callback* — which is the pattern the
 * react-hooks/set-state-in-effect rule actually asks for, and which
 * PriceChart already uses. Calling a `refresh()` that sets state from
 * the effect body reads as a synchronous update to the linter even
 * though the write happens after an await.
 *
 * A failed check resolves to signed-out rather than propagating. An
 * unreachable backend showing a sign-in prompt is the safe direction; a
 * half-rendered private page is not.
 */
async function resolveSession(): Promise<SessionState> {
  try {
    const user = await fetchCurrentUser();
    return user
      ? { status: "signed-in", user }
      : { status: "signed-out", user: null };
  } catch {
    return { status: "signed-out", user: null };
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({
    status: "checking",
    user: null,
  });

  // For after sign-in, sign-out and email verification, where the caller
  // is an event handler rather than an effect.
  const refresh = useCallback(async () => {
    setState(await resolveSession());
  }, []);

  useEffect(() => {
    let cancelled = false;
    void resolveSession().then((next) => {
      if (!cancelled) setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <SessionContext.Provider value={{ ...state, refresh }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (value === null) {
    throw new Error("useSession must be used inside a SessionProvider");
  }
  return value;
}
