import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { cache } from "../../src/screener/cache/redis.js";
import {
  aiPlanLimits,
  chargeScript,
  parseUsageCounters,
  readUsageScript,
  releaseResearchReservation,
} from "../../src/screener/application/researchQuota.js";
import { researchUsage } from "../../src/screener/application/researchChat.js";

const keysFor = (prefix: string, id: string) => [
  prefix + "day",
  prefix + "month",
  prefix + "premium",
  prefix + "request:" + id,
];
const charge = (
  keys: string[],
  premium: boolean,
  daily = 3,
  monthly = 4,
  premiumMonthly = 2,
) =>
  cache.runQuotaScript(chargeScript, keys, [
    daily,
    monthly,
    premiumMonthly,
    premium ? "1" : "0",
    Date.now() + 60000,
    Date.now() + 120000,
  ]);
const usage = (keys: string[]) =>
  cache.runQuotaScript(readUsageScript, keys.slice(0, 3), []);

describe("F27/F73/F74: real Redis research reservation and refund", () => {
  let prefix: string;
  beforeEach(async () => {
    const url = new URL(process.env.REDIS_URL ?? "redis://localhost");
    if (!["127.0.0.1", "localhost"].includes(url.hostname))
      throw new Error("Research quota tests require local Redis");
    prefix = "quota:test:{" + randomUUID() + "}:";
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("charges premium and standard independently and respects daily, monthly and premium boundaries", async () => {
    const a = keysFor(prefix, "a"),
      b = keysFor(prefix, "b"),
      c = keysFor(prefix, "c");
    expect(await charge(a, true, 3, 4, 1)).toEqual([1, 1, 1]);
    expect(await charge(a, true)).toBe(-2);
    expect(await charge(b, true, 3, 4, 1)).toBe(-4);
    expect(await charge(b, false, 3, 4, 1)).toEqual([2, 2, 1]);
    expect(await charge(c, false, 10, 2, 1)).toBe(-3);
    expect(await charge(c, false, 2, 10, 1)).toBe(-1);
    expect(await usage(a)).toEqual([2, 2, 1]);
  });

  it("does not debit a free account for a premium reservation", async () => {
    const keys = keysFor(prefix, "free");
    expect(await charge(keys, true, 5, 50, 0)).toBe(-4);
    expect(await usage(keys)).toEqual([0, 0, 0]);
  });

  it("releases the specific reservation once even with concurrent/repeated refunds", async () => {
    const a = keysFor(prefix, "a"),
      b = keysFor(prefix, "b");
    expect(await charge(a, true)).toEqual([1, 1, 1]);
    expect(await charge(b, true)).toEqual([2, 2, 2]);
    const results = await Promise.all([
      releaseResearchReservation(a, true),
      releaseResearchReservation(a, true),
    ]);
    expect(results).toEqual([
      { status: "CONFIRMED", counters: [1, 1, 1] },
      { status: "CONFIRMED", counters: [1, 1, 1] },
    ]);
    expect(await charge(a, true)).toBe(-2);
    expect(
      await releaseResearchReservation(keysFor(prefix, "missing"), true),
    ).toEqual({ status: "UNCONFIRMED", counters: null });
    expect(await releaseResearchReservation(b, false)).toEqual({
      status: "UNCONFIRMED",
      counters: null,
    });
    expect(await usage(b)).toEqual([1, 1, 1]);
  });

  it("recovers a lost refund acknowledgement without decrementing another reservation", async () => {
    const a = keysFor(prefix, "a"),
      b = keysFor(prefix, "b");
    await charge(a, true);
    await charge(b, true);
    const real = cache.runQuotaScript.bind(cache);
    const spy = vi
      .spyOn(cache, "runQuotaScript")
      .mockImplementationOnce(async (...args) => {
        await real(...args);
        throw new Error("response lost after server applied refund");
      });
    expect(await releaseResearchReservation(a, true)).toEqual({
      status: "CONFIRMED",
      counters: [1, 1, 1],
    });
    expect(spy).toHaveBeenCalledTimes(2);
    expect(await usage(b)).toEqual([1, 1, 1]);
  });

  it("does not claim confirmation when Redis is unavailable; later replay is safe", async () => {
    const a = keysFor(prefix, "a");
    await charge(a, false);
    const spy = vi
      .spyOn(cache, "runQuotaScript")
      .mockRejectedValue(new Error("unavailable"));
    expect(await releaseResearchReservation(a, false)).toEqual({
      status: "UNCONFIRMED",
      counters: null,
    });
    expect(spy).toHaveBeenCalledTimes(2);
    spy.mockRestore();
    expect(await usage(a)).toEqual([1, 1, 0]);
    expect(await releaseResearchReservation(a, false)).toEqual({
      status: "CONFIRMED",
      counters: [0, 0, 0],
    });
  });
});

describe("F26/F57: effective plan configuration and reported token usage", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("does not interpret empty environment overrides as zero while honoring explicit zero", () => {
    vi.stubEnv("AI_FREE_DAILY_LIMIT", "");
    vi.stubEnv("AI_FREE_MONTHLY_LIMIT", "0");
    vi.stubEnv("AI_PAID_DAILY_LIMIT", "-1");
    vi.stubEnv("AI_PAID_MONTHLY_LIMIT", "321");
    expect(aiPlanLimits("FREE")).toMatchObject({
      dailyLimit: 5,
      monthlyLimit: 0,
      premiumMonthlyLimit: 0,
    });
    expect(aiPlanLimits("PRO")).toMatchObject({
      dailyLimit: 50,
      monthlyLimit: 321,
    });
  });
  it("rejects unknown, malformed and negative quota responses instead of reporting zero", () => {
    for (const raw of [null, [], [1, 2], ["1", 2, 3], [1, -1, 0]])
      expect(parseUsageCounters(raw)).toBeNull();
    expect(parseUsageCounters([0, 0, 0])).toEqual([0, 0, 0]);
  });
  it("distinguishes unknown tokens and cost from measured zero", () => {
    expect(researchUsage(undefined, 0.02)).toBeUndefined();
    expect(researchUsage({}, 0.02)).toBeUndefined();
    expect(
      researchUsage({ prompt_tokens: 0, completion_tokens: 0 }, 0.02),
    ).toEqual({
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      estimatedCostUsd: 0,
    });
    expect(researchUsage({ prompt_tokens: 5 }, 0.02)).toMatchObject({
      promptTokens: 5,
      completionTokens: null,
      totalTokens: null,
      estimatedCostUsd: null,
    });
    expect(
      researchUsage(
        { prompt_tokens: 5, completion_tokens: 10, total_tokens: 20 },
        0.02,
      ),
    ).toMatchObject({ totalTokens: null, estimatedCostUsd: null });
    expect(researchUsage({ total_tokens: 1000 }, 0.02)).toMatchObject({
      totalTokens: 1000,
      estimatedCostUsd: 0.02,
    });
    expect(researchUsage({ total_tokens: 1000 }, undefined)).toMatchObject({
      estimatedCostUsd: null,
    });
  });
});
