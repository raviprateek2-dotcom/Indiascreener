import { describe, expect, it, vi } from "vitest";
import {
  boundedFetch,
  withNetworkBudget,
} from "../../src/screener/ingestion/boundedFetch.js";
import { extractCsvFromZipBuffer } from "../../src/screener/ingestion/marketAdapter.js";

describe("F64 bounded network work", () => {
  it("rejects declared and streamed response overflows, keeping ordinary bodies readable", async () => {
    const declared = vi
      .fn()
      .mockResolvedValue(
        new Response("abc", { headers: { "content-length": "99" } }),
      );
    await expect(
      boundedFetch(
        "https://fixture.invalid",
        {},
        { limitBytes: 10, request: declared },
      ),
    ).rejects.toThrow("byte limit");
    const streamed = vi.fn().mockResolvedValue(new Response("abcde"));
    await expect(
      boundedFetch(
        "https://fixture.invalid",
        {},
        { limitBytes: 4, request: streamed },
      ),
    ).rejects.toThrow("byte limit");
    const valid = vi.fn().mockResolvedValue(Response.json({ ok: 1 }));
    expect(
      await (
        await boundedFetch("https://fixture.invalid", {}, { request: valid })
      ).json(),
    ).toEqual({ ok: 1 });
  });
  it("does not dispatch retries after the shared scheduled deadline, and scopes concurrent jobs", async () => {
    const request = vi.fn(async () => new Response("ok"));
    await withNetworkBudget(10, async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      await expect(
        boundedFetch("https://fixture.invalid", {}, { request }),
      ).rejects.toThrow("budget exhausted");
    });
    expect(request).not.toHaveBeenCalled();
    await withNetworkBudget(200, async () => {
      expect(
        await (
          await boundedFetch("https://fixture.invalid", {}, { request })
        ).text(),
      ).toBe("ok");
    });
    expect(request).toHaveBeenCalledTimes(1);
  });
  it("applies remaining budget to an in-flight request", async () => {
    const request: typeof fetch = async (_input, init) =>
      new Promise((_, reject) => {
        const signal = init?.signal;
        signal?.addEventListener("abort", () => reject(signal.reason), {
          once: true,
        });
      });
    await expect(
      withNetworkBudget(30, () =>
        boundedFetch("https://fixture.invalid", {}, { request }),
      ),
    ).rejects.toThrow();
  });
  it("bounds ZIP metadata and uncompressed sizes rather than inflating arbitrary data", () => {
    function fixture(declared = 5) {
      const name = Buffer.from("prices.csv"),
        content = Buffer.from("a,b\nc");
      const local = Buffer.alloc(30),
        central = Buffer.alloc(46),
        end = Buffer.alloc(22);
      local.writeUInt32LE(0x04034b50);
      local.writeUInt16LE(name.length, 26);
      central.writeUInt32LE(0x02014b50);
      central.writeUInt32LE(content.length, 20);
      central.writeUInt32LE(declared, 24);
      central.writeUInt16LE(name.length, 28);
      end.writeUInt32LE(0x06054b50);
      end.writeUInt32LE(local.length + name.length + content.length, 16);
      return Buffer.concat([local, name, content, central, name, end]);
    }
    expect(extractCsvFromZipBuffer(fixture())).toBe("a,b\nc");
    expect(() => extractCsvFromZipBuffer(fixture(128 * 1024 * 1024))).toThrow(
      /oversized/,
    );
    expect(() => extractCsvFromZipBuffer(fixture(2))).toThrow(/size mismatch/);
  });
});
