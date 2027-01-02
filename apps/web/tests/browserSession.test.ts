import { describe, expect, it, vi } from "vitest";
import {
  AUTH_TOKEN_KEY,
  AUTH_CHANGED,
  GUEST_WATCHLIST_KEY,
  clearPrivateBrowserData,
  purgeLegacyPrivateStorage,
  rawBrowserToken,
  readBrowserToken,
  readGuestWatchlist,
  replaceBrowserSession,
  sessionExpiresAt,
  writeGuestWatchlist,
} from "../src/lib/browserSession";

function storage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    get length() {
      return values.size;
    },
    key: (i: number) => Array.from(values.keys())[i] ?? null,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
  };
}
const jwt = (exp: unknown) =>
  `header.${btoa(JSON.stringify({ exp })).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_")}.signature`;

describe("browser privacy lifecycle", () => {
  it("reads valid tokens but fails closed for expired and malformed tokens", () => {
    const local = storage({ [AUTH_TOKEN_KEY]: jwt(200) });
    expect(sessionExpiresAt(jwt(200))).toBe(200000);
    expect(readBrowserToken(local, 199999)).toBe(jwt(200));
    expect(readBrowserToken(local, 200000)).toBeNull();
    for (const malformed of [
      "no-token",
      "x.invalid.x",
      jwt("200"),
      jwt(null),
      jwt(-1),
    ]) {
      local.setItem(AUTH_TOKEN_KEY, malformed);
      expect(readBrowserToken(local, 1)).toBeNull();
    }
  });
  it("purges legacy shared profile, holdings and watchlist without guessing their owner", () => {
    const local = storage({
      indiscreener_user: "private",
      indiscreener_broker_positions: "private",
      indiscreener_watchlist: "private",
      rhea_theme_mode: "dark",
      [AUTH_TOKEN_KEY]: "token",
    });
    purgeLegacyPrivateStorage(local);
    expect(local.length).toBe(2);
    expect(local.getItem("rhea_theme_mode")).toBe("dark");
    expect(rawBrowserToken(local)).toBe("token");
  });
  it("cleans private drafts, restore keys and recents but preserves unrelated preferences", () => {
    const local = storage({
      indiscreener_recent_companies: "private",
      indiscreener_ask_model: "model",
      rhea_theme_mode: "dark",
    });
    const session = storage({
      [GUEST_WATCHLIST_KEY]: '["TCS"]',
      indiscreener_ask_draft: "private",
      indiscreener_screens_restore: "private",
      "indiscreener_company_restore:TCS": "private",
      "indiscreener_company_restore:INFY": "private",
      unrelated: "keep",
    });
    clearPrivateBrowserData(local, session);
    expect(local.length).toBe(2);
    expect(session.length).toBe(1);
    expect(session.getItem("unrelated")).toBe("keep");
    expect(readGuestWatchlist(session)).toEqual([]);
  });
  it("retains only deduplicated guest symbols within one tab", () => {
    const tabA = storage(),
      tabB = storage();
    expect(
      writeGuestWatchlist(["TCS", "INFY", "TCS", "not a symbol", "M&M"], tabA),
    ).toBe(true);
    expect(readGuestWatchlist(tabA)).toEqual(["TCS", "INFY", "M&M"]);
    expect(readGuestWatchlist(tabB)).toEqual([]);
    tabA.setItem(GUEST_WATCHLIST_KEY, '[1,{}, "TCS", "bad space", "TCS"]');
    expect(readGuestWatchlist(tabA)).toEqual(["TCS"]);
    tabA.setItem(GUEST_WATCHLIST_KEY, "{invalid");
    expect(readGuestWatchlist(tabA)).toEqual([]);
    expect(
      writeGuestWatchlist(["TCS"], {
        ...tabA,
        setItem: () => {
          throw Error("blocked");
        },
      }),
    ).toBe(false);
  });
  it("validates the new token before changing sessions, and clears on login replacement/logout", () => {
    const first = jwt(Date.now() / 1000 + 3600),
      second = jwt(Date.now() / 1000 + 7200);
    const local = storage({ [AUTH_TOKEN_KEY]: first, indiscreener_user: "A" });
    const session = storage({ indiscreener_ask_draft: "A" });
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", {
      localStorage: local,
      sessionStorage: session,
      dispatchEvent,
    });
    try {
      expect(() => replaceBrowserSession("invalid")).toThrow();
      expect(rawBrowserToken(local)).toBe(first);
      expect(session.getItem("indiscreener_ask_draft")).toBe("A");
      replaceBrowserSession(second);
      expect(rawBrowserToken(local)).toBe(second);
      expect(local.getItem("indiscreener_user")).toBeNull();
      expect(session.getItem("indiscreener_ask_draft")).toBeNull();
      writeGuestWatchlist(["INFY"], session);
      replaceBrowserSession(null);
      expect(rawBrowserToken(local)).toBeNull();
      expect(readGuestWatchlist(session)).toEqual([]);
      expect(dispatchEvent).toHaveBeenCalledTimes(2);
      expect(dispatchEvent.mock.calls[0]?.[0].type).toBe(AUTH_CHANGED);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
