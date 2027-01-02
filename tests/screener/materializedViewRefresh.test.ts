import type { PoolClient } from "pg";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pool, refreshMaterializedView } from "../../src/screener/db/pool.js";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

function mockClient() {
  const query = vi.fn().mockResolvedValue({ rows: [] });
  const release = vi.fn();
  vi.spyOn(pool, "connect").mockImplementation(() =>
    Promise.resolve({ query, release } as unknown as PoolClient),
  );
  return { query, release };
}

describe("materialized-view maintenance budget", () => {
  it("scopes a longer bounded timeout to the refresh transaction", async () => {
    vi.stubEnv("MATERIALIZED_VIEW_REFRESH_TIMEOUT_MS", "90000");
    const { query, release } = mockClient();
    await refreshMaterializedView();
    expect(query.mock.calls).toEqual([
      ["BEGIN"],
      ["SELECT set_config($1, $2, true)", ["statement_timeout", "90000ms"]],
      ["SELECT public.refresh_company_ttm_ratios()"],
      ["COMMIT"],
    ]);
    expect(release).toHaveBeenCalledWith(false);
  });

  it("rolls back and releases the connection on refresh failure", async () => {
    vi.stubEnv("MATERIALIZED_VIEW_REFRESH_TIMEOUT_MS", undefined);
    const { query, release } = mockClient();
    const error = new Error("refresh timed out");
    query.mockRejectedValueOnce(new Error("BEGIN failed"));
    await expect(refreshMaterializedView()).rejects.toThrow("BEGIN failed");
    expect(query).toHaveBeenLastCalledWith("ROLLBACK");
    expect(release).toHaveBeenCalledWith(false);
    query.mockClear();
    query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockRejectedValueOnce(error);
    await expect(refreshMaterializedView()).rejects.toBe(error);
    expect(query).toHaveBeenLastCalledWith("ROLLBACK");
    expect(release).toHaveBeenCalledWith(false);
  });

  it("discards a connection when rollback fails", async () => {
    const { query, release } = mockClient();
    query
      .mockRejectedValueOnce(new Error("transaction failure"))
      .mockRejectedValueOnce(new Error("rollback failure"));
    await expect(refreshMaterializedView()).rejects.toThrow(
      "transaction failure",
    );
    expect(release).toHaveBeenCalledWith(true);
  });

  it("fails closed before borrowing the runtime connection in production without a maintenance login", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("MAINTENANCE_DATABASE_URL", undefined);
    const connect = vi.spyOn(pool, "connect");
    await expect(refreshMaterializedView()).rejects.toThrow(
      /MAINTENANCE_DATABASE_URL/,
    );
    expect(connect).not.toHaveBeenCalled();
  });

  it("rejects an identical production connection string", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgresql://runtime@example.invalid/db");
    vi.stubEnv(
      "MAINTENANCE_DATABASE_URL",
      "postgresql://runtime@example.invalid/db",
    );
    const connect = vi.spyOn(pool, "connect");
    await expect(refreshMaterializedView()).rejects.toThrow(
      /separate production login/,
    );
    expect(connect).not.toHaveBeenCalled();
  });

  it.each(["0", "-1", "301000", "NaN", "1200.5", ""])(
    "rejects invalid timeout %j before borrowing a connection",
    async (timeout) => {
      vi.stubEnv("MATERIALIZED_VIEW_REFRESH_TIMEOUT_MS", timeout);
      const connect = vi.spyOn(pool, "connect");
      await expect(refreshMaterializedView()).rejects.toThrow(
        /MATERIALIZED_VIEW_REFRESH_TIMEOUT_MS/,
      );
      expect(connect).not.toHaveBeenCalled();
    },
  );
});
