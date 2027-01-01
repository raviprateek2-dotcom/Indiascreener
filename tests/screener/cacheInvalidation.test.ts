import { describe, expect, it } from "vitest";
import { Redis } from "ioredis";
import { cache, companyCacheKeys } from "../../src/screener/cache/redis.js";
import { randomUUID } from "node:crypto";

describe("F45 exact company cache invalidation", () => {
  it("lists every current per-company key and normalizes symbols without wildcard matching", () => {
    const keys = companyCacheKeys(" abc ");
    expect(keys).toContain("mcp:evidence-v2:snapshot:ABC");
    expect(keys).toContain("case-study:v3:ABC");
    expect(keys).toContain("company:reported-cash-flow:ABC:standalone");
    expect(keys.every((k) => !k.includes("*"))).toBe(true);
    expect(companyCacheKeys(" ")).toEqual([]);
  });
  it("deletes exact overlapping-symbol keys under concurrent batches and never scans the keyspace", async () => {
    const url = new URL(process.env.REDIS_URL ?? "");
    if (!["127.0.0.1", "localhost", "[::1]"].includes(url.hostname))
      throw new Error("Isolated local Redis required");
    const redis = new Redis(url.toString());
    const prefix = "TEST-" + randomUUID().slice(0, 8).toUpperCase();
    const short = prefix,
      longer = prefix + "-LONG",
      keep = prefix + "-KEEP";
    const target = [...companyCacheKeys(short), ...companyCacheKeys(longer)];
    const retained = [
      ...companyCacheKeys(keep),
      ...Array.from({ length: 1000 }, (_, i) => `unrelated:${prefix}:${i}`),
    ];
    const all = [...target, ...retained];
    try {
      await redis.mset(...all.flatMap((k) => [k, "1"]));
      // Wait until the application cache connection has finished startup.
      const deadline = Date.now() + 3000;
      while (
        Date.now() < deadline &&
        (await cache.get("unrelated:" + prefix + ":0")) !== 1
      ) {
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      expect(await cache.get("unrelated:" + prefix + ":0")).toBe(1);
      const count = (stats: string, command: string) =>
        Number(
          new RegExp(`cmdstat_${command}:calls=(\\d+)`).exec(stats)?.[1] ?? 0,
        );
      const before = await redis.info("commandstats");
      await Promise.all([
        cache.invalidateCompanies([short, short]),
        cache.invalidateCompanies([short, longer]),
      ]);
      const after = await redis.info("commandstats");
      expect(count(after, "scan")).toBe(count(before, "scan"));
      expect(count(after, "keys")).toBe(count(before, "keys"));
      expect(count(after, "del") - count(before, "del")).toBe(2);
      expect((await redis.mget(...target)).every((x) => x === null)).toBe(true);
      expect((await redis.mget(...retained)).every((x) => x === "1")).toBe(
        true,
      );
    } finally {
      await redis.del(...all);
      await redis.quit();
    }
  });
});
