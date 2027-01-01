import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pool } from "../../src/screener/db/pool.js";

const correction = readFileSync(
  new URL(
    "../../src/screener/db/reconcile_drreddy_identity.sql",
    import.meta.url,
  ),
  "utf8",
);

describe("F49 issuer identity correction", () => {
  it("corrects the post-split identity and face value, preserves other fields, and guards against drift", async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (
      !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
      url.pathname !== "/rhea_screener"
    ) {
      throw new Error("Disposable local database required");
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const base =
        await client.query(`UPDATE companies SET isin='INE089A01023', face_value=5, as_of='2024-10-28',
        bse_code='500124', nse_symbol='DRREDDY' WHERE symbol='DRREDDY' RETURNING id`);
      expect(base.rowCount).toBe(1);
      const id = base.rows[0].id;
      const getIssuer = () =>
        client.query(
          `SELECT isin,face_value,updated_at::text,
          to_jsonb(companies)-ARRAY['isin','face_value','updated_at'] AS unchanged FROM companies WHERE id=$1`,
          [id],
        );
      const before = (await getIssuer()).rows[0];
      await client.query(correction);
      const after = (await getIssuer()).rows[0];
      expect(after.isin).toBe("INE089A01031");
      expect(Number(after.face_value)).toBe(1);
      expect(after.unchanged).toEqual(before.unchanged);
      expect(
        Number(
          (
            await client.query(
              `SELECT face_value FROM mv_company_ttm_ratios WHERE company_id=$1`,
              [id],
            )
          ).rows[0].face_value,
        ),
      ).toBe(1);
      await client.query(correction);
      expect((await getIssuer()).rows[0]).toEqual(after);
      await client.query("SAVEPOINT wrong_identity");
      await client.query(`UPDATE companies SET bse_code='999999' WHERE id=$1`, [
        id,
      ]);
      await expect(client.query(correction)).rejects.toThrow(
        "unexpected issuer identity",
      );
      await client.query("ROLLBACK TO SAVEPOINT wrong_identity");
      expect((await getIssuer()).rows[0]).toEqual(after);
    } finally {
      await client.query("ROLLBACK");
      client.release();
    }
  });
});
