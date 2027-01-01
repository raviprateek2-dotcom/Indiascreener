import { ExactDecimal } from "./decimal.js";

const keys = {
  PROMOTER_TOTAL: "promoter_holding",
  PUBLIC_TOTAL: "public_total_holding",
  PUBLIC_NON_INSTITUTIONAL: "public_non_institutional_holding",
  FII: "fii_holding",
  DII: "dii_holding",
  GOVERNMENT: "government_holding",
  PROMOTER_PLEDGED_PCT_OF_PROMOTER: "promoter_pledged",
} as const;
export type OwnershipMeasure = keyof typeof keys;
type ShareholdingRow = Record<string, any>;

export function ownershipPeriod(value: unknown): string {
  return value instanceof Date
    ? value.toISOString().slice(0, 10)
    : typeof value === "string"
      ? value.slice(0, 10)
      : "";
}

export function verifiedOwnership(
  row: ShareholdingRow | null | undefined,
  measure: OwnershipMeasure,
) {
  if (!row) return null;
  const exact = row[keys[measure]];
  const evidence = row.ownership_evidence?.[measure];
  if (
    (typeof exact !== "string" && typeof exact !== "number") ||
    !/^\d+(?:\.\d{1,6})?$/.test(String(exact)) ||
    !evidence ||
    typeof evidence.security_isin !== "string" ||
    !evidence.security_isin ||
    typeof evidence.source !== "string" ||
    !evidence.source ||
    !ownershipPeriod(row.quarter_end) ||
    ownershipPeriod(evidence.period_end) !== ownershipPeriod(row.quarter_end) ||
    !/^\d+(?:\.\d{1,6})?$/.test(String(evidence.holding_percent))
  )
    return null;
  const value = new ExactDecimal(exact);
  if (value.gt(100) || !value.equals(String(evidence.holding_percent)))
    return null;
  return { value, isin: evidence.security_isin as string };
}

export function comparableOwnershipDelta(
  current: ShareholdingRow | undefined,
  previous: ShareholdingRow | undefined,
  measure: OwnershipMeasure,
): number | null {
  const a = verifiedOwnership(current, measure),
    b = verifiedOwnership(previous, measure);
  if (
    !a ||
    !b ||
    a.isin !== b.isin ||
    ownershipPeriod(current?.quarter_end) <=
      ownershipPeriod(previous?.quarter_end)
  )
    return null;
  return a.value.minus(b.value).toNumber();
}
