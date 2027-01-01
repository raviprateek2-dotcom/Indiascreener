"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAppSettings } from "@/components/Providers";
import { Card } from "@/components/Primitives";
import { buildCsv, formatNumber, formatPercent } from "@/lib/format";

function median(values: number[]): number | null {
  const valid = values.filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
  if (valid.length === 0) return null;
  const mid = Math.floor(valid.length / 2);
  return valid.length % 2 === 0
    ? (valid[mid - 1]! + valid[mid]!) / 2
    : valid[mid]!;
}

export function CompanyPeers({
  symbol,
  company,
  ttmRatios,
  peers,
  isFinancialSector,
}: {
  symbol: string;
  company: Record<string, any>;
  ttmRatios: Record<string, any>;
  peers: Array<Record<string, any>>;
  isFinancialSector: boolean;
}) {
  const { grouping } = useAppSettings();
  const router = useRouter();
  const [compareInput, setCompareInput] = useState("");
  const [compactCols, setCompactCols] = useState(false);

  const rows: Array<Record<string, any> & { isCurrent: boolean }> =
    useMemo(() => {
      const currentRow: Record<string, any> & { isCurrent: boolean } = {
        symbol,
        name: company.name || symbol,
        current_price: company.current_price,
        pe_ratio: ttmRatios.pe_ratio,
        market_cap: company.market_cap,
        price_to_book: ttmRatios.price_to_book,
        dividend_yield: ttmRatios.dividend_yield,
        roe: ttmRatios.roe,
        roce: isFinancialSector ? null : ttmRatios.roce,
        isCurrent: true,
      };
      const otherPeers = (peers || [])
        .filter(
          (p) => String(p.symbol || "").toUpperCase() !== symbol.toUpperCase(),
        )
        .map((p) => ({ ...p, isCurrent: false }));
      return [currentRow, ...otherPeers];
    }, [symbol, company, ttmRatios, peers, isFinancialSector]);

  const medians = useMemo(() => {
    const nums = (key: string) =>
      rows
        .map((r) => Number(r[key]))
        .filter((n) => Number.isFinite(n) && n !== 0);
    const mcapNums = rows
      .map((r) => Number(r.market_cap))
      .filter((n) => Number.isFinite(n) && n > 0);
    return {
      price: median(nums("current_price")),
      pe: median(nums("pe_ratio")),
      mcapCr: median(mcapNums),
      pb: median(nums("price_to_book")),
      divYield: median(nums("dividend_yield")),
      roe: median(nums("roe")),
      roce: isFinancialSector ? null : median(nums("roce")),
    };
  }, [rows, isFinancialSector]);

  const handleExport = () => {
    const csv = buildCsv(
      [
        "Symbol",
        "Company",
        "Price (INR)",
        "P/E",
        "Market Cap (Cr)",
        "P/B",
        "Div Yield %",
        "ROE %",
        "ROCE %",
      ],
      rows.map((r) => [
        r.symbol,
        r.name,
        r.current_price ?? "",
        r.pe_ratio ?? "",
        r.market_cap ? Number(r.market_cap).toFixed(2) : "",
        r.price_to_book ?? "",
        r.dividend_yield ?? "",
        r.roe ?? "",
        isFinancialSector ? "n/m" : (r.roce ?? ""),
      ]),
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${symbol}-peers.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCompareSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const extra = compareInput.trim().toUpperCase();
    if (!extra) return;
    router.push(`/compare?symbols=${encodeURIComponent(`${symbol},${extra}`)}`);
  };

  return (
    <Card id="peers">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 14,
        }}
      >
        <div>
          <h2 className="serif-title" style={{ margin: 0, fontSize: 22 }}>
            Peer Comparison
          </h2>
          <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>
            {company.sector || "Sector"}
            {company.industry ? ` › ${company.industry}` : ""}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: 8,
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <form
            onSubmit={handleCompareSubmit}
            style={{ display: "flex", gap: 6, alignItems: "center" }}
          >
            <input
              type="text"
              className="search-input"
              style={{
                width: 190,
                height: 30,
                padding: "4px 12px",
                fontSize: 12,
                borderRadius: 999,
              }}
              placeholder="+ Add symbol to compare..."
              aria-label="Add a company symbol to compare"
              value={compareInput}
              onChange={(e) => setCompareInput(e.target.value)}
            />
            <button type="submit" className="btn-chip">
              Compare
            </button>
          </form>
          <button
            type="button"
            className="btn-chip"
            onClick={() => setCompactCols((v) => !v)}
          >
            {compactCols ? "All Columns" : "Columns: Full"}
          </button>
          <button type="button" className="btn-chip" onClick={handleExport}>
            Export CSV
          </button>
        </div>
      </div>

      <div
        className="table-wrap"
        tabIndex={0}
        role="region"
        aria-label="Peer comparison table"
      >
        <table className="data-table">
          <thead>
            <tr>
              <th>Company</th>
              <th className="num">Price ₹</th>
              <th className="num">P/E</th>
              <th className="num">Market Cap ₹ Cr</th>
              {!compactCols && <th className="num">P/B</th>}
              {!compactCols &&
                rows.some(
                  (r) =>
                    r.dividend_yield != null && Number(r.dividend_yield) > 0,
                ) && <th className="num">Div Yield</th>}
              <th className="num">ROE</th>
              {!compactCols && !isFinancialSector && (
                <th className="num">ROCE</th>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.symbol}
                className={r.isCurrent ? "peer-current-row" : undefined}
              >
                <td>
                  <Link
                    href={`/company/${encodeURIComponent(r.symbol)}`}
                    style={{
                      color: "var(--accent)",
                      fontWeight: r.isCurrent ? 700 : 600,
                      textDecoration: "none",
                    }}
                  >
                    {r.name || r.symbol}
                  </Link>
                  <span
                    style={{
                      fontSize: 11,
                      color: "var(--muted)",
                      marginLeft: 6,
                    }}
                    className="mono"
                  >
                    {r.symbol}
                  </span>
                </td>
                <td className="num mono">
                  {formatNumber(r.current_price, grouping, 2)}
                </td>
                <td className="num mono">
                  {formatNumber(r.pe_ratio, grouping, 2)}
                </td>
                <td className="num mono">
                  {r.market_cap
                    ? formatNumber(Number(r.market_cap), grouping, 0)
                    : "—"}
                </td>
                {!compactCols && (
                  <td className="num mono">
                    {formatNumber(r.price_to_book, grouping, 2)}
                  </td>
                )}
                {!compactCols &&
                  rows.some(
                    (row) =>
                      row.dividend_yield != null &&
                      Number(row.dividend_yield) > 0,
                  ) && (
                    <td className="num mono">
                      {formatPercent(r.dividend_yield)}
                    </td>
                  )}
                <td className="num mono">{formatPercent(r.roe)}</td>
                {!compactCols && !isFinancialSector && (
                  <td className="num mono">{formatPercent(r.roce)}</td>
                )}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="peer-median-row">
              <td>
                <strong>Median</strong>{" "}
                <span style={{ fontSize: 11, color: "var(--muted)" }}>
                  ({rows.length} companies)
                </span>
              </td>
              <td className="num mono">
                {formatNumber(medians.price, grouping, 2)}
              </td>
              <td className="num mono">
                {formatNumber(medians.pe, grouping, 2)}
              </td>
              <td className="num mono">
                {formatNumber(medians.mcapCr, grouping, 0)}
              </td>
              {!compactCols && (
                <td className="num mono">
                  {formatNumber(medians.pb, grouping, 2)}
                </td>
              )}
              {!compactCols &&
                rows.some(
                  (row) =>
                    row.dividend_yield != null &&
                    Number(row.dividend_yield) > 0,
                ) && (
                  <td className="num mono">
                    {formatPercent(medians.divYield)}
                  </td>
                )}
              <td className="num mono">{formatPercent(medians.roe)}</td>
              {!compactCols && !isFinancialSector && (
                <td className="num mono">{formatPercent(medians.roce)}</td>
              )}
            </tr>
          </tfoot>
        </table>
      </div>

      <p
        style={{
          fontSize: 11,
          color: "var(--muted)",
          marginTop: 10,
          marginBottom: 0,
        }}
      >
        Comparable companies in the same sector/industry. Market cap, P/E, and
        P/B use latest EOD close; other metrics are as reported in XBRL filings.
        A dash indicates the figure is not published or not meaningful for this
        sector.
      </p>
    </Card>
  );
}
