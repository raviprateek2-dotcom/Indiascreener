// Browser-side privacy lifecycle; JWT claims are only an expiry hint for UI
// cleanup, never a source of authorization. The server validates every request.
export const AUTH_TOKEN_KEY = "indiscreener_token";
export const AUTH_CHANGED = "indiscreener-auth-changed";
export const GUEST_WATCHLIST_KEY = "indiscreener_guest_watchlist_v2";
type Store = Pick<
  Storage,
  "length" | "key" | "getItem" | "setItem" | "removeItem"
>;
const LEGACY_PRIVATE_KEYS = [
  "indiscreener_user",
  "indiscreener_broker_positions",
  "indiscreener_watchlist",
];
const TRANSITION_LOCAL_KEYS = [
  ...LEGACY_PRIVATE_KEYS,
  "indiscreener_recent_companies",
];
const TRANSITION_SESSION_KEYS = [
  GUEST_WATCHLIST_KEY,
  "indiscreener_ask_draft",
  "indiscreener_screens_restore",
];

function browserStores(): { local?: Store; session?: Store } {
  if (typeof window === "undefined") return {};
  let local: Store | undefined, session: Store | undefined;
  try {
    local = window.localStorage;
  } catch {}
  try {
    session = window.sessionStorage;
  } catch {}
  return { local, session };
}
function remove(store: Store | undefined, key: string) {
  try {
    store?.removeItem(key);
  } catch {}
}

export function purgeLegacyPrivateStorage(local = browserStores().local) {
  for (const key of LEGACY_PRIVATE_KEYS) remove(local, key);
}

export function clearPrivateBrowserData(
  local = browserStores().local,
  session = browserStores().session,
) {
  for (const key of TRANSITION_LOCAL_KEYS) remove(local, key);
  for (const key of TRANSITION_SESSION_KEYS) remove(session, key);
  try {
    const keys = Array.from({ length: session?.length ?? 0 }, (_, i) =>
      session?.key(i),
    );
    for (const key of keys)
      if (key?.startsWith("indiscreener_company_restore:"))
        remove(session, key);
  } catch {}
}

export function sessionExpiresAt(token: string | null): number | null {
  if (!token) return null;
  try {
    const segments = token.split(".");
    if (segments.length !== 3 || !segments.every(Boolean)) return null;
    const part = segments[1]!.replace(/-/g, "+").replace(/_/g, "/");
    const decoded = JSON.parse(
      atob(part.padEnd(Math.ceil(part.length / 4) * 4, "=")),
    ) as { exp?: unknown };
    return typeof decoded.exp === "number" &&
      Number.isFinite(decoded.exp) &&
      decoded.exp > 0
      ? decoded.exp * 1000
      : null;
  } catch {
    return null;
  }
}

export function rawBrowserToken(local = browserStores().local): string | null {
  try {
    return local?.getItem(AUTH_TOKEN_KEY) || null;
  } catch {
    return null;
  }
}
export function readBrowserToken(
  local = browserStores().local,
  now = Date.now(),
): string | null {
  const token = rawBrowserToken(local);
  const expiry = sessionExpiresAt(token);
  return expiry !== null && expiry > now ? token : null;
}
export function replaceBrowserSession(token: string | null) {
  const { local, session } = browserStores();
  if (token) {
    const expiry = sessionExpiresAt(token);
    if (expiry === null || expiry <= Date.now() || !local)
      throw new Error("Invalid or unavailable browser session");
    local.setItem(AUTH_TOKEN_KEY, token);
  } else remove(local, AUTH_TOKEN_KEY);
  clearPrivateBrowserData(local, session);
  if (typeof window !== "undefined")
    window.dispatchEvent(new Event(AUTH_CHANGED));
}

export function readGuestWatchlist(
  session = browserStores().session,
): string[] {
  try {
    const data: unknown = JSON.parse(
      session?.getItem(GUEST_WATCHLIST_KEY) || "[]",
    );
    return Array.isArray(data)
      ? [
          ...new Set(
            data.filter(
              (v): v is string =>
                typeof v === "string" && /^[A-Z0-9._&-]{1,30}$/.test(v),
            ),
          ),
        ].slice(0, 100)
      : [];
  } catch {
    return [];
  }
}
export function writeGuestWatchlist(
  symbols: string[],
  session = browserStores().session,
) {
  try {
    if (!session) return false;
    session.setItem(
      GUEST_WATCHLIST_KEY,
      JSON.stringify(
        [
          ...new Set(symbols.filter((v) => /^[A-Z0-9._&-]{1,30}$/.test(v))),
        ].slice(0, 100),
      ),
    );
    return true;
  } catch {
    return false;
  }
}
