import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import type { PoolClient } from "pg";

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => {
    const parsed = new Date(v + "T00:00:00Z");
    return (
      Number.isFinite(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === v
    );
  });
const amount = z.string().regex(/^\d{1,16}(?:\.\d{1,2})?$/);
const record = z
  .object({
    isin: z.string().regex(/^[A-Z]{2}[A-Z0-9]{9}\d$/),
    symbol: z.string().min(1).max(30),
    shares: z.string().regex(/^[1-9]\d{0,22}$/), // individual actual shares, not weighted-average or crores
    effectiveDate: date,
    reviewedThrough: date,
    expectedPrice: amount,
    expectedMarketCap: amount,
    marketCapDisposition: z.enum([
      "MATCHES_PRICE",
      "MISSING_PRICE",
      "REVIEWED_DISCREPANCY",
    ]),
    source: z.enum(["NSE_FILING", "BSE_FILING", "INDIAN_API_FILING"]),
    sourceUrl: z.string().url(),
    sourceFile: z.string().min(1),
    sourceSha256: z.string().regex(/^[a-f0-9]{64}$/),
    filingReference: z.string().trim().min(1).max(500),
    reviewedBy: z.string().trim().min(1).max(200),
  })
  .strict();
const batch = z.array(record).min(1).max(1000);
export type ShareRecord = z.infer<typeof record>;

const sourceHosts: Record<ShareRecord["source"], Set<string>> = {
  NSE_FILING: new Set([
    "nseindia.com",
    "www.nseindia.com",
    "nsearchives.nseindia.com",
    "archives.nseindia.com",
  ]),
  BSE_FILING: new Set(["bseindia.com", "www.bseindia.com", "api.bseindia.com"]),
  INDIAN_API_FILING: new Set(["stock.indianapi.in", "indianapi.in"]),
};

export function toExactCrores(shares: string): string {
  if (!/^[1-9]\d{0,22}$/.test(shares))
    throw new Error("Shares must be a positive integer string");
  const n = BigInt(shares);
  const denominator = 10_000_000n;
  return `${n / denominator}.${(n % denominator).toString().padStart(7, "0")}`;
}

export function parseShareManifest(input: unknown): ShareRecord[] {
  const entries = batch.parse(input);
  const seen = new Set<string>();
  for (const entry of entries) {
    if (seen.has(entry.isin))
      throw new Error("Duplicate ISIN in correction manifest");
    seen.add(entry.isin);
    if (
      entry.effectiveDate > entry.reviewedThrough ||
      entry.reviewedThrough > new Date().toISOString().slice(0, 10)
    ) {
      throw new Error("Invalid filing effective/reviewed-through date");
    }
    const url = new URL(entry.sourceUrl);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      !sourceHosts[entry.source].has(url.hostname)
    ) {
      throw new Error(
        "Source URL must be on the corresponding approved official filing host",
      );
    }
    const bytes = readFileSync(entry.sourceFile);
    if (
      !bytes.length ||
      createHash("sha256").update(bytes).digest("hex") !== entry.sourceSha256
    ) {
      throw new Error(
        "Filing content is absent or its SHA-256 does not match the reviewed manifest",
      );
    }
  }
  return entries;
}

/** Execute within a caller-owned bounded transaction. Dry runs use identical guards
 * and the caller rolls back; the manifest is a human-reviewed source assertion,
 * not automated certification that the filing text is correct. */
export async function stageShareCorrections(
  client: PoolClient,
  entries: ShareRecord[],
) {
  const precision = await client.query<{ column_count: number }>(
    `SELECT count(*)::int AS column_count FROM information_schema.columns
       WHERE table_schema='public' AND table_name IN ('companies','company_share_history')
         AND column_name='shares_outstanding' AND numeric_precision=23 AND numeric_scale=7`,
  );
  if (precision.rows[0]?.column_count !== 2)
    throw new Error("Run the reviewed exact-share V11 migration first");
  await client.query("LOCK TABLE public.corporate_actions IN SHARE MODE");
  const results = [];
  for (const entry of [...entries].sort((a, b) =>
    a.isin.localeCompare(b.isin),
  )) {
    const crores = toExactCrores(entry.shares);
    const locked = await client.query<{
      id: number;
      as_of: string;
      current_price: string;
      market_cap: string;
      derived_cap: string;
      cap_matches: boolean;
      positive_close: boolean;
    }>(
      `SELECT id, as_of::text, current_price::text, market_cap::text,
              round(current_price*$3::numeric,2)::text AS derived_cap,
              market_cap=round(current_price*$3::numeric,2) AS cap_matches, current_price>0 AS positive_close
       FROM public.companies WHERE isin=$1 AND symbol=$2 AND shares_outstanding<=0 AND market_cap>0
         AND as_of=$4::date AND current_price=$5::numeric AND market_cap=$6::numeric
       FOR UPDATE`,
      [
        entry.isin,
        entry.symbol,
        crores,
        entry.reviewedThrough,
        entry.expectedPrice,
        entry.expectedMarketCap,
      ],
    );
    const company = locked.rows[0];
    if (!company)
      throw new Error(
        `Company no longer matches the reviewed zero-share baseline: ${entry.isin}`,
      );
    const later = await client.query(
      `SELECT 1 FROM public.corporate_actions WHERE company_id=$1 AND ex_date>$2::date AND ex_date<=$3::date
       AND action_type IN ('SPLIT','BONUS','RIGHTS') LIMIT 1`,
      [company.id, entry.effectiveDate, entry.reviewedThrough],
    );
    if (later.rowCount)
      throw new Error(
        `A later share-changing corporate action needs reconciliation: ${entry.isin}`,
      );
    const history = await client.query(
      `SELECT 1 FROM public.company_share_history WHERE company_id=$1 AND as_of_date >= $2::date`,
      [company.id, entry.effectiveDate],
    );
    if (history.rowCount)
      throw new Error(
        `Conflicting existing share history needs independent review: ${entry.isin}`,
      );

    // Current market cap and price are retained for separate reconciliation if the
    // reviewed actual shares are inconsistent with the stored price-derived cap.
    await client.query(
      `INSERT INTO public.company_share_history
          (company_id,as_of_date,shares_outstanding,source,source_url,source_sha256,filing_reference,reviewed_by,reviewed_at)
       VALUES($1,$2::date,$3::numeric,$4,$5,$6,$7,$8,clock_timestamp())`,
      [
        company.id,
        entry.effectiveDate,
        crores,
        entry.source,
        entry.sourceUrl,
        entry.sourceSha256,
        entry.filingReference,
        entry.reviewedBy,
      ],
    );
    const update = await client.query(
      `UPDATE public.companies SET shares_outstanding=$2::numeric, updated_at=NOW()
       WHERE id=$1 AND shares_outstanding<=0`,
      [company.id, crores],
    );
    if (update.rowCount !== 1)
      throw new Error("Share correction lost its guarded company update");
    results.push({
      isin: entry.isin,
      symbol: entry.symbol,
      shares: entry.shares,
      crores,
      effectiveDate: entry.effectiveDate,
      oldMarketCap: company.market_cap,
      impliedMarketCap: company.derived_cap,
      close: company.current_price,
      marketCapMatches: company.cap_matches,
      positiveClose: company.positive_close,
      reviewedDisposition: entry.marketCapDisposition,
      actualDisposition: !company.positive_close
        ? "MISSING_PRICE"
        : company.cap_matches
          ? "MATCHES_PRICE"
          : "REVIEWED_DISCREPANCY",
    });
  }
  return results;
}

async function main() {
  // Owner-run operational tool, not callable from any web route.
  const [manifestPath, ...args] = process.argv.slice(2);
  if (
    !manifestPath ||
    (args.length !== 0 &&
      (args.length !== 5 ||
        args[0] !== "--apply" ||
        args[1] !== "--expect-host" ||
        args[3] !== "--expect-count"))
  ) {
    throw new Error(
      "Usage: shareLedgerBackfill.ts <reviewed-manifest.json> [--apply --expect-host <host> --expect-count <n>]",
    );
  }
  const records = parseShareManifest(
    JSON.parse(readFileSync(manifestPath, "utf8")),
  );
  const apply = args.length > 0;
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (
    apply &&
    (url.hostname !== args[2] ||
      String(records.length) !== args[4] ||
      url.hostname.includes("-pooler"))
  ) {
    throw new Error(
      "Apply requires the explicitly reviewed direct database host and manifest count",
    );
  }
  const { pool } = await import("../db/pool.js");
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
    await client.query(
      "SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='120s'",
    );
    const results = await stageShareCorrections(client, records);
    // Independently verified shares can be corrected even when a price is missing.
    // The review must explicitly acknowledge that state; no price/cap is altered.
    if (
      apply &&
      results.some((r) => r.reviewedDisposition !== r.actualDisposition)
    ) {
      throw new Error(
        "Price/market-cap disposition differs from reviewed manifest; re-review before apply",
      );
    }
    if (apply) {
      await client.query("SELECT public.refresh_company_ttm_ratios()");
      await client.query("COMMIT");
    } else {
      await client.query("ROLLBACK");
    }
    console.log(
      JSON.stringify(
        { mode: apply ? "APPLIED" : "DRY_RUN_ROLLBACK", results },
        null,
        2,
      ),
    );
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(
      error instanceof Error ? error.message : "Share correction failed",
    );
    process.exitCode = 1;
  });
}
