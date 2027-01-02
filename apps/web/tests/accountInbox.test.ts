import { describe, expect, it, vi } from "vitest";
import {
  fetchInbox,
  inboxLoading,
  inboxResult,
  type InboxState,
} from "../src/lib/accountInbox";

const row = {
  id: 1,
  title: "Alert",
  body: "Matches",
  href: "/screens/1",
  is_read: false,
  created_at: "2026-12-29",
};
const initial: InboxState = { status: "loading", rows: null };

describe("F71 notification availability", () => {
  it("distinguishes failure from a successful, truly empty response", async () => {
    const failed = vi
      .fn()
      .mockResolvedValue(new Response("{}", { status: 503 }));
    expect(
      inboxResult(initial, await fetchInbox("test", failed)),
    ).toMatchObject({ status: "failed", rows: null });
    const malformed = vi
      .fn()
      .mockResolvedValue(new Response("{}", { status: 200 }));
    expect(
      inboxResult(initial, await fetchInbox("test", malformed)),
    ).toMatchObject({ status: "failed", rows: null });
    const empty = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ notifications: [] })));
    expect(inboxResult(initial, await fetchInbox("test", empty))).toEqual({
      status: "ready",
      rows: [],
    });
  });
  it("retains a last successful snapshot on failure and replaces it on retry", async () => {
    const ok = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ notifications: [row] })),
      );
    const first = inboxResult(initial, await fetchInbox("test", ok));
    expect(first).toEqual({ status: "ready", rows: [row] });
    const fail = vi.fn().mockRejectedValue(new Error("offline"));
    const stale = inboxResult(
      inboxLoading(first),
      await fetchInbox("test", fail),
    );
    expect(stale).toMatchObject({ status: "stale", rows: [row] });
    const empty = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ notifications: [] })));
    expect(
      inboxResult(inboxLoading(stale), await fetchInbox("test", empty)),
    ).toEqual({ status: "ready", rows: [] });
  });
});
