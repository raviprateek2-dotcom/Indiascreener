import { createHash } from "node:crypto";
import type { PoolClient } from "pg";
import { ExactDecimal } from "../domain/decimal.js";
import { indiaMarketClock } from "./marketCalendar.js";

export const NSE_SHAREHOLDING_MASTER_URL =
  "https://www.nseindia.com/api/corporate-share-holdings-master?index=equities";

export interface ShareholdingMasterCompany {
  id: number;
  symbol: string;
  isin: string;
  nseSymbol?: string | null;
}
export interface ShareholdingMasterRow {
  companyId: number;
  symbol: string;
  isin: string;
  period: string;
  periodName: string;
  promoter: string;
  totalPublic: string;
  digest: string;
}

function exactPercentage(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const raw = String(value).trim();
  if (!/^\d+(?:\.\d{1,6})?%?$/.test(raw)) return null;
  const n = new ExactDecimal(raw.replace(/%$/, ""));
  return n.gt(100) ? null : n.toFixed(6);
}

function exactPeriod(
  value: unknown,
  today: string,
): { iso: string; name: string } | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{1,2})-([A-Z]{3})-(\d{4})$/.exec(
    value.trim().toUpperCase(),
  );
  if (!match) return null;
  const months = [
    "JAN",
    "FEB",
    "MAR",
    "APR",
    "MAY",
    "JUN",
    "JUL",
    "AUG",
    "SEP",
    "OCT",
    "NOV",
    "DEC",
  ];
  const month = months.indexOf(match[2]!);
  if (month < 0) return null;
  const iso = `${match[3]}-${String(month + 1).padStart(2, "0")}-${match[1]!.padStart(2, "0")}`;
  const parsed = new Date(`${iso}T00:00:00Z`);
  if (
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== iso ||
    iso > today
  )
    return null;
  return {
    iso,
    name: `${match[2]![0]}${match[2]!.slice(1).toLowerCase()} ${match[3]}`,
  };
}

export function parseShareholdingMaster(
  items: unknown,
  companies: ShareholdingMasterCompany[],
  today = indiaMarketClock().date,
) {
  if (!Array.isArray(items))
    throw new Error("Invalid NSE shareholding master response");
  const byIsin = new Map(companies.map((c) => [c.isin.toUpperCase(), c]));
  const accepted = new Map<string, ShareholdingMasterRow>();
  const conflicted = new Set<string>();
  for (const item of items) {
    if (
      !item ||
      typeof item !== "object" ||
      typeof item.symbol !== "string" ||
      typeof item.isin !== "string"
    )
      continue;
    const symbol = item.symbol.trim().toUpperCase();
    const isin = item.isin.trim().toUpperCase();
    const company = byIsin.get(isin);
    if (
      !company ||
      (company.symbol.toUpperCase() !== symbol &&
        company.nseSymbol?.toUpperCase() !== symbol)
    )
      continue;
    const period = exactPeriod(item.date, today);
    const promoter = exactPercentage(item.pr_and_prgrp);
    const totalPublic = exactPercentage(item.public_val);
    if (
      !period ||
      promoter === null ||
      totalPublic === null ||
      new ExactDecimal(promoter).plus(totalPublic).gt("100.02")
    )
      continue;
    const key = `${company.id}:${period.iso}`;
    if (conflicted.has(key)) continue;
    const prev = accepted.get(key);
    if (
      prev &&
      (prev.promoter !== promoter || prev.totalPublic !== totalPublic)
    ) {
      accepted.delete(key);
      conflicted.add(key);
      continue;
    }
    if (!prev)
      accepted.set(key, {
        companyId: company.id,
        symbol: company.symbol,
        isin,
        period: period.iso,
        periodName: period.name,
        promoter,
        totalPublic,
        digest: createHash("sha256").update(JSON.stringify(item)).digest("hex"),
      });
  }
  const rows = [...accepted.values()];
  return { rows, excluded: items.length - rows.length };
}

// Caller owns the enclosing transaction. Master observations never overwrite
// legacy issuer rows or manually reviewed filing evidence of the same measure.
export async function persistShareholdingMaster(
  client: Pick<PoolClient, "query">,
  rows: ShareholdingMasterRow[],
): Promise<void> {
  for (let offset = 0; offset < rows.length; offset += 500) {
    const batch = rows.slice(offset, offset + 500);
    const params = [
      batch.map((r) => r.companyId),
      batch.map((r) => r.symbol),
      batch.map((r) => r.isin),
      batch.map((r) => r.period),
      batch.map((r) => r.periodName),
      batch.map((r) => r.promoter),
      batch.map((r) => r.totalPublic),
      batch.map((r) => r.digest),
    ];
    const identity = await client.query(
      `SELECT c.id FROM public.companies c JOIN UNNEST($1::int[],$2::text[],$3::text[])
      AS r(company_id,symbol,isin) ON c.id=r.company_id AND c.symbol=r.symbol AND c.isin=r.isin FOR KEY SHARE OF c`,
      params.slice(0, 3),
    );
    if (identity.rowCount !== batch.length)
      throw new Error("Shareholding issuer identity changed during ingestion");
    const drift = await client.query(
      `SELECT 1 FROM public.shareholding_ownership_evidence e JOIN UNNEST($1::int[],$2::date[],$3::text[])
      AS r(company_id,period,isin) ON e.company_id=r.company_id AND e.quarter_end=r.period
      WHERE e.measure IN ('PROMOTER_TOTAL','PUBLIC_TOTAL') AND e.security_isin <> r.isin LIMIT 1`,
      [params[0], params[3], params[2]],
    );
    if (drift.rowCount)
      throw new Error(
        "Shareholding observation identity conflicts with existing period evidence",
      );
    await client.query(
      `INSERT INTO public.shareholding_patterns(company_id,quarter_end,quarter_name,promoter_holding,public_holding,source,as_of)
      SELECT r.company_id,r.period,r.period_name,r.promoter,r.total_public,'NSE_SHP',r.period
      FROM UNNEST($1::int[],$2::date[],$3::text[],$4::numeric[],$5::numeric[]) AS r(company_id,period,period_name,promoter,total_public)
      ON CONFLICT (company_id,quarter_end) DO NOTHING`,
      [params[0], params[3], params[4], params[5], params[6]],
    );
    await client.query(
      `INSERT INTO public.shareholding_ownership_evidence(company_id,quarter_end,measure,holding_percent,security_isin,source,source_url,source_sha256,digest_kind)
      SELECT r.company_id,r.period,m.measure,m.percent,r.isin,'NSE_SHP_MASTER',$7,r.digest,'SERIALIZED_SOURCE_ROW'
      FROM UNNEST($1::int[],$2::text[],$3::date[],$4::numeric[],$5::numeric[],$6::text[]) AS r(company_id,isin,period,promoter,total_public,digest)
      CROSS JOIN LATERAL (VALUES ('PROMOTER_TOTAL',r.promoter),('PUBLIC_TOTAL',r.total_public)) m(measure,percent)
      ON CONFLICT (company_id,quarter_end,measure) DO UPDATE SET holding_percent=EXCLUDED.holding_percent,
        security_isin=EXCLUDED.security_isin,source_url=EXCLUDED.source_url,source_sha256=EXCLUDED.source_sha256,observed_at=clock_timestamp()
      WHERE shareholding_ownership_evidence.source='NSE_SHP_MASTER'
        AND (shareholding_ownership_evidence.holding_percent,shareholding_ownership_evidence.security_isin,shareholding_ownership_evidence.source_sha256)
          IS DISTINCT FROM (EXCLUDED.holding_percent,EXCLUDED.security_isin,EXCLUDED.source_sha256)`,
      [
        params[0],
        params[2],
        params[3],
        params[5],
        params[6],
        params[7],
        NSE_SHAREHOLDING_MASTER_URL,
      ],
    );
  }
}
