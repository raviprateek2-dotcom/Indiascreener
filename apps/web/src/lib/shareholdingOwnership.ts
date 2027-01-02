import { buildCsv } from "./format";

export const OWNERSHIP_SERIES = [
  {
    key: "promoter_holding",
    measure: "PROMOTER_TOTAL",
    label: "Promoter total",
    color: "var(--chart-1)",
  },
  {
    key: "public_total_holding",
    measure: "PUBLIC_TOTAL",
    label: "Total public (non-promoter)",
    color: "var(--chart-5)",
  },
  {
    key: "public_non_institutional_holding",
    measure: "PUBLIC_NON_INSTITUTIONAL",
    label: "Non-institutional public subset",
    color: "var(--chart-4)",
  },
  { key: "fii_holding", measure: "FII", label: "FII", color: "var(--chart-3)" },
  { key: "dii_holding", measure: "DII", label: "DII", color: "var(--chart-2)" },
  {
    key: "government_holding",
    measure: "GOVERNMENT",
    label: "Government",
    color: "var(--chart-4)",
  },
  {
    key: "promoter_pledged",
    measure: "PROMOTER_PLEDGED_PCT_OF_PROMOTER",
    label: "Pledged (% of promoter holdings)",
    color: "var(--chart-1)",
  },
] as const;

type Series = (typeof OWNERSHIP_SERIES)[number];
type Row = Record<string, any>;

function percent(value: unknown): number | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  if (!/^\d+(?:\.\d{1,6})?$/.test(String(value))) return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
}

export function ownershipEvidence(row: Row | undefined, series: Series) {
  if (!row) return null;
  const evidence = row.ownership_evidence?.[series.measure];
  const value = percent(row[series.key]);
  if (
    value === null ||
    !evidence ||
    typeof evidence.source !== "string" ||
    !evidence.source ||
    typeof evidence.security_isin !== "string" ||
    !evidence.security_isin ||
    !/^\d{4}-\d{2}-\d{2}/.test(String(row.quarter_end)) ||
    String(evidence.period_end || "").slice(0, 10) !==
      String(row.quarter_end || "").slice(0, 10) ||
    percent(evidence.holding_percent) !== value
  )
    return null;
  return {
    value,
    source: String(evidence.source),
    isin: String(evidence.security_isin),
    url: typeof evidence.source_url === "string" ? evidence.source_url : "",
    digest:
      typeof evidence.source_sha256 === "string" ? evidence.source_sha256 : "",
  };
}

export function ownershipDelta(
  current: Row | undefined,
  previous: Row | undefined,
  measure: Series["measure"],
): number | null {
  const series = OWNERSHIP_SERIES.find((s) => s.measure === measure)!;
  const cur = ownershipEvidence(current, series);
  const prev = ownershipEvidence(previous, series);
  if (
    !cur ||
    !prev ||
    cur.isin !== prev.isin ||
    String(current?.quarter_end || "").slice(0, 10) <=
      String(previous?.quarter_end || "").slice(0, 10)
  )
    return null;
  // Both inputs are exact six-decimal percentages, scaled to safe integers.
  return (
    (Math.round(cur.value * 1_000_000) - Math.round(prev.value * 1_000_000)) /
    1_000_000
  );
}

export function shareholdingCsv(rows: Row[]): string {
  const headers = [
    "Filing period",
    ...OWNERSHIP_SERIES.flatMap((s) => [
      s.label + (s.key === "promoter_pledged" ? "" : " (% of total shares)"),
      `${s.label} source`,
      `${s.label} ISIN`,
      `${s.label} source URL`,
      `${s.label} source digest`,
    ]),
    "Public ownership conflict",
    "Legacy public reported % (definition unverified)",
    "Legacy promoter reported % (unverified)",
    "Legacy FII reported % (unverified)",
    "Legacy DII reported % (unverified)",
    "Legacy government reported % (unverified)",
    "Legacy pledged reported % (unverified)",
    "Legacy shareholder count (unverified)",
    "Legacy row source label (not field evidence)",
    "Legacy row as of",
  ];
  return buildCsv(
    headers,
    rows.map((row) => {
      const legacy = row.legacy_reported ?? row;
      return [
        String(row.quarter_end || "").slice(0, 10),
        ...OWNERSHIP_SERIES.flatMap((series) => {
          const evidence = ownershipEvidence(row, series);
          return evidence
            ? [
                evidence.value,
                evidence.source,
                evidence.isin,
                evidence.url,
                evidence.digest,
              ]
            : ["", "", "", "", ""];
        }),
        row.public_ownership_conflict === true ? "Yes" : "",
        legacy.public_holding ?? "",
        legacy.promoter_holding ?? "",
        legacy.fii_holding ?? "",
        legacy.dii_holding ?? "",
        legacy.government_holding ?? "",
        legacy.promoter_pledged ?? "",
        legacy.num_shareholders ?? "",
        legacy.row_source ?? legacy.source ?? "",
        legacy.row_as_of ?? legacy.as_of ?? "",
      ];
    }),
  );
}
