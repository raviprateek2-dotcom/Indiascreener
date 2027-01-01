import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fixtures = vi.hoisted(() => ({
  query: vi.fn(),
  reserve: vi.fn(),
  broader: vi.fn(),
  claim: vi.fn(),
  finish: vi.fn(),
  state: vi.fn(),
}));
vi.mock("../../src/screener/db/pool.js", () => ({
  pool: { query: fixtures.query },
}));
vi.mock("../../src/screener/cache/redis.js", () => ({
  cache: { set: vi.fn() },
}));
vi.mock("../../src/screener/application/screenDigest.js", () => ({
  reserveScreenDigest: fixtures.reserve,
  claimDigestEmail: fixtures.claim,
  finishDigestEmail: fixtures.finish,
  digestEmailState: fixtures.state,
}));
vi.mock("../../src/screener/application/broaderAlerts.js", () => ({
  evaluateBroaderAlertsForUser: fixtures.broader,
}));

const recipient = {
  id: 2,
  user_id: 1,
  name: "Audit test",
  formula: "Market Capitalization > 0",
  email: "fixture@audit.invalid",
  digest_opt_out: false,
};

function dispatch() {
  return new Request("http://localhost/scheduled", {
    method: "POST",
    headers: {
      "ce-specversion": "1.0",
      "ce-type": "com.vercel.schedule.v1beta",
      "ce-source": "/fixture",
      "ce-id": "digest-occurrence",
      "ce-vssscheduleid": "fixture-schedule",
      "ce-vssschedulename": "alert-digest",
      "ce-vssnamespace": "fixture",
      "ce-vssscheduledat": "2026-12-30T14:00:00Z",
      "ce-vssschedulesource": "static",
      "ce-vssexpression": "30 19 * * 1-5",
    },
  });
}

function matchingScreen() {
  fixtures.query.mockResolvedValueOnce({ rows: [recipient], rowCount: 1 });
  fixtures.query.mockResolvedValueOnce({
    rows: [{ symbol: "FIXTURE", name: "Offline fixture" }],
    rowCount: 1,
  });
  fixtures.query.mockResolvedValueOnce({ rows: [{ total: "1" }], rowCount: 1 });
  fixtures.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
}

describe("alert digest schedule dispatch and delivery evidence", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.resetAllMocks();
    vi.stubEnv("RESEND_API_KEY", "");
    fixtures.query.mockResolvedValue({ rows: [], rowCount: 1 });
    fixtures.query.mockResolvedValueOnce({
      rows: [{ started_at: "2026-12-30T14:00:00.000001Z" }],
      rowCount: 1,
    });
    fixtures.reserve.mockResolvedValue({
      inserted: true,
      emailIdempotencyKey: "offline-idempotency-fixture",
      notificationId: 71,
    });
    fixtures.claim.mockResolvedValue({
      notification_id: 71,
      attempts: 1,
      idempotency_key: "offline-idempotency-fixture",
      recipient: recipient.email,
      sender: "fixture@example.invalid",
      subject: "Offline",
      html: "<p>Offline</p>",
    });
    fixtures.state.mockResolvedValue("PENDING");
    fixtures.finish.mockImplementation(async (_claim, receipt) => {
      fixtures.state.mockResolvedValue(receipt ? "ACCEPTED" : "RETRYABLE");
    });
    fixtures.broader.mockResolvedValue({ inserted: 0 });
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockRejectedValue(new Error("External network prohibited in fixture")),
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("records SKIPPED, not successful delivery, when there are no recipients", async () => {
    fixtures.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
    fixtures.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
    const { POST } = await import("../../api/schedules/alert-digest.js");
    expect((await POST(dispatch())).status).toBe(200);
    expect(fixtures.query.mock.calls[3]?.[1]?.[3]).toBe("SKIPPED");
    expect(fixtures.reserve).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("reports PARTIAL instead of successful email delivery with a missing provider", async () => {
    matchingScreen();
    const { POST } = await import("../../api/schedules/alert-digest.js");
    expect((await POST(dispatch())).status).toBe(200);
    expect(fixtures.reserve).toHaveBeenCalledTimes(1);
    expect(fetch).not.toHaveBeenCalled();
    const finish = fixtures.query.mock.calls[5]?.[1];
    expect(finish?.[3]).toBe("PARTIAL");
    expect(JSON.parse(finish?.[5])).toEqual({
      user_notifications: "SUCCEEDED",
      email: "PARTIAL",
    });
  });

  it("records provider acceptance only for the winning reservation and sends an idempotency key", async () => {
    matchingScreen();
    vi.stubEnv("RESEND_API_KEY", "offline-fixture-key");
    const provider = vi
      .fn()
      .mockResolvedValue(
        new Response('{"id":"fixture-accepted"}', { status: 200 }),
      );
    vi.stubGlobal("fetch", provider);
    const { POST } = await import("../../api/schedules/alert-digest.js");
    expect((await POST(dispatch())).status).toBe(200);
    expect(provider).toHaveBeenCalledTimes(1);
    expect(
      new Headers(provider.mock.calls[0]?.[1]?.headers).get("Idempotency-Key"),
    ).toBe("offline-idempotency-fixture");
    const finish = fixtures.query.mock.calls[5]?.[1];
    expect(finish?.[3]).toBe("SUCCEEDED");
    expect(finish?.[4]).toContain("provider accepted=1");
  });

  it("does not equate a duplicate reservation with a confirmed send or repeat the email", async () => {
    matchingScreen();
    vi.stubEnv("RESEND_API_KEY", "offline-fixture-key");
    fixtures.reserve.mockResolvedValueOnce({
      inserted: false,
      emailIdempotencyKey: "offline-idempotency-fixture",
      notificationId: null,
    });
    const { POST } = await import("../../api/schedules/alert-digest.js");
    expect((await POST(dispatch())).status).toBe(200);
    expect(fetch).not.toHaveBeenCalled();
    expect(fixtures.query.mock.calls[5]?.[1]?.[3]).toBe("PARTIAL");
  });

  it("counts durable acceptance on replay without sending again", async () => {
    matchingScreen();
    vi.stubEnv("RESEND_API_KEY", "offline-fixture-key");
    fixtures.reserve.mockResolvedValueOnce({
      inserted: false,
      notificationId: 71,
    });
    fixtures.claim.mockResolvedValueOnce(null);
    fixtures.state.mockResolvedValueOnce("ACCEPTED");
    const { POST } = await import("../../api/schedules/alert-digest.js");
    expect((await POST(dispatch())).status).toBe(200);
    expect(fetch).not.toHaveBeenCalled();
    expect(fixtures.query.mock.calls[5]?.[1]?.[3]).toBe("SUCCEEDED");
    expect(fixtures.query.mock.calls[5]?.[1]?.[4]).toContain(
      "provider accepted=1",
    );
  });

  it("treats a 2xx response without a provider receipt identifier as unconfirmed", async () => {
    matchingScreen();
    vi.stubEnv("RESEND_API_KEY", "offline-fixture-key");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("{}", { status: 200 })),
    );
    const { POST } = await import("../../api/schedules/alert-digest.js");
    expect((await POST(dispatch())).status).toBe(200);
    expect(fixtures.query.mock.calls[5]?.[1]?.[3]).toBe("PARTIAL");
    expect(fixtures.query.mock.calls[5]?.[1]?.[4]).toContain(
      "provider accepted=0",
    );
  });
});
