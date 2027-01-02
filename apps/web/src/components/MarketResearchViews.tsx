"use client";

import { useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useAppSettings } from "@/components/Providers";
import { Card, ErrorState, Skeleton, Tag } from "@/components/Primitives";
import {
  formatCurrencyCr,
  formatNumber,
  formatPercent,
  formatSignedDelta,
} from "@/lib/format";
import {
  fetchMarketData,
  type Derivatives,
  type Fund,
  type Ipo,
  type MarketContext,
} from "@/lib/marketViews";
import styles from "./Markets.module.css";

type Row = { key: string; cells: ReactNode[] };
const missing = "—";

export function MarketTable({
  title,
  detail,
  columns,
  rows,
  chart,
  empty = "No observations are available.",
}: {
  title: string;
  detail?: ReactNode;
  columns: string[];
  rows: Row[];
  chart?: {
    label: string;
    points: Array<{ x: string; y: number }>;
    includeZero?: boolean;
  };
  empty?: string;
}) {
  const titleId = useId();
  const chartPts = chart?.points
    .map((point) => ({ ...point, time: Date.parse(point.x) }))
    .filter((point) => Number.isFinite(point.time) && Number.isFinite(point.y))
    .sort((a, b) => a.time - b.time);
  const chartSvg =
    chart && chartPts && chartPts.length >= 2
      ? (() => {
          const vals = chartPts.map((p) => p.y);
          if (chart.includeZero) vals.push(0);
          const min = Math.min(...vals);
          const max = Math.max(...vals);
          const span = max - min || 1;
          const w = 360;
          const h = 76;
          const padX = 8;
          const padY = 8;
          const start = chartPts[0]!;
          const end = chartPts[chartPts.length - 1]!;
          const positionY = (value: number) =>
            min === max
              ? h / 2
              : h - padY - ((value - min) / span) * (h - padY * 2);
          const pts = chartPts
            .map((p) => {
              const x =
                padX +
                ((p.time - start.time) / (end.time - start.time || 1)) *
                  (w - padX * 2);
              return `${x.toFixed(1)},${positionY(p.y).toFixed(1)}`;
            })
            .join(" ");
          return (
            <figure className={styles.trend}>
              <figcaption>{chart.label}</figcaption>
              <div className={styles.trendPlot}>
                <div className={styles.trendScale} aria-hidden="true">
                  <span>{formatNumber(max)}</span>
                  {min !== max && <span>{formatNumber(min)}</span>}
                </div>
                <svg
                  viewBox={`0 0 ${w} ${h}`}
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  {chart.includeZero && (
                    <line
                      x1={padX}
                      x2={w - padX}
                      y1={positionY(0)}
                      y2={positionY(0)}
                      stroke="currentColor"
                      strokeDasharray="3 4"
                    />
                  )}
                  <polyline
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                    points={pts}
                  />
                </svg>
              </div>
              <div className={styles.trendDates}>
                <time dateTime={start.x}>{start.x}</time>
                <time dateTime={end.x}>{end.x}</time>
              </div>
            </figure>
          );
        })()
      : null;

  return (
    <Card className={styles.dataset}>
      <h2 id={titleId}>{title}</h2>
      {detail && <p className={styles.detail}>{detail}</p>}
      {chartSvg}
      {rows.length ? (
        <div
          className={styles.tableWrap}
          role="region"
          aria-labelledby={titleId}
          tabIndex={0}
        >
          <table className={styles.table} aria-labelledby={titleId}>
            <thead>
              <tr>
                {columns.map((column) => (
                  <th key={column} scope="col">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ key, cells }) => (
                <tr key={key}>
                  <th scope="row">{cells[0]}</th>
                  {cells.slice(1).map((cell, index) => (
                    <td key={index}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className={styles.empty}>{empty}</p>
      )}
    </Card>
  );
}

function DatasetState({
  title,
  error,
  retry,
}: {
  title: string;
  error: Error | null;
  retry: () => void;
}) {
  return (
    <Card className={styles.dataset}>
      <h2>{title}</h2>
      {error ? (
        <ErrorState
          title="Data temporarily unavailable"
          message={error.message}
          onRetry={retry}
        />
      ) : (
        <div role="status">
          <span className="sr-only">Loading {title}</span>
          <Skeleton height={120} />
        </div>
      )}
    </Card>
  );
}

function StockLink({ symbol }: { symbol: string }) {
  return <Link href={"/company/" + encodeURIComponent(symbol)}>{symbol}</Link>;
}

function ObservationTime({ date }: { date: string }) {
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime()) ? (
    date
  ) : (
    <time dateTime={parsed.toISOString()}>
      {new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        dateStyle: "medium",
        timeStyle: "short",
      }).format(parsed)}{" "}
      IST
    </time>
  );
}

function useMarketContext(
  index: "NIFTY 50" | "NIFTY BANK" = "NIFTY 50",
  date = "",
) {
  const params = new URLSearchParams({ index });
  if (date) params.set("asOf", date);
  return useQuery({
    queryKey: ["markets-context", index, date],
    queryFn: ({ signal }) =>
      fetchMarketData<MarketContext>("context?" + params.toString(), signal),
  });
}

export function MarketFlows() {
  const { grouping } = useAppSettings();
  const query = useMarketContext();
  if (!query.data)
    return (
      <DatasetState
        title="Institutional flows"
        error={query.error}
        retry={() => void query.refetch()}
      />
    );
  const { institutionalFlows, sectorFpiFlows } = query.data;
  return (
    <>
      <div className={styles.metrics}>
        {institutionalFlows.aggregates30d.map((row) => (
          <Card className={styles.metric} key={row.category}>
            <span>{row.category} net flow</span>
            <strong>{formatCurrencyCr(row.signed_sum_cr, grouping)}</strong>
            <small>
              {row.days} reported sessions through {row.latest_date} ·{" "}
              {row.source}
            </small>
          </Card>
        ))}
      </div>
      <MarketTable
        title="Daily FII / DII flows"
        detail="Net flow in ₹ crore for the dates available in this dataset."
        chart={{
          label: "FII daily net flow trend (₹ Cr)",
          points: [...institutionalFlows.daily]
            .filter(
              (r) =>
                r.category === "FII" && Number.isFinite(Number(r.net_flow_cr)),
            )
            .map((r) => ({ x: r.flow_date, y: Number(r.net_flow_cr) })),
          includeZero: true,
        }}
        columns={["Session", "Category", "Net flow (₹ Cr)", "Source"]}
        rows={institutionalFlows.daily.map((row) => ({
          key: row.flow_date + "/" + row.category,
          cells: [
            row.flow_date,
            row.category,
            formatNumber(row.net_flow_cr, grouping),
            row.source,
          ],
        }))}
      />
      <MarketTable
        title="Sector FPI flows"
        detail={
          sectorFpiFlows[0]?.definition_note ||
          "Net flow and assets under custody for the latest available reporting period."
        }
        columns={[
          "Sector",
          "Period end",
          "Net flow",
          "Assets under custody",
          "Unit",
          "Source",
        ]}
        rows={sectorFpiFlows.map((row) => ({
          key: row.sector_name,
          cells: [
            row.sector_name,
            row.period_end,
            formatNumber(row.net_flow_cr, grouping),
            formatNumber(row.auc_cr, grouping),
            row.unit,
            row.source,
          ],
        }))}
      />
    </>
  );
}

export function MarketIndices() {
  const { grouping } = useAppSettings();
  const [index, setIndex] = useState<"NIFTY 50" | "NIFTY BANK">("NIFTY 50");
  const [date, setDate] = useState("");
  const query = useMarketContext(index, date);
  const data = query.data;
  const knownDates = data?.indexConstituents.isHistorical
    ? data.indexConstituents.asOfDate
    : null;
  return (
    <>
      <Card className={styles.controls}>
        <label>
          Index
          <select
            value={index}
            onChange={(event) =>
              setIndex(
                event.currentTarget.value === "NIFTY BANK"
                  ? "NIFTY BANK"
                  : "NIFTY 50",
              )
            }
          >
            <option>NIFTY 50</option>
            <option>NIFTY BANK</option>
          </select>
        </label>
        <label>
          Membership date
          <input
            type="date"
            value={date}
            onChange={(event) => setDate(event.currentTarget.value)}
          />
        </label>
        {date && (
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setDate("")}
          >
            Show current members
          </button>
        )}
      </Card>
      {!data ? (
        <DatasetState
          title="Indices & volatility"
          error={query.error}
          retry={() => void query.refetch()}
        />
      ) : (
        <>
          <div className={styles.twoColumns}>
            <MarketTable
              title={index + " valuation history"}
              detail={
                data.indexValuations.history.length + " reported observations"
              }
              chart={{
                label: index + " P/E trend",
                points: [...data.indexValuations.history]
                  .filter(
                    (r) =>
                      r.pe_ratio != null && Number.isFinite(Number(r.pe_ratio)),
                  )
                  .map((r) => ({ x: r.obs_date, y: Number(r.pe_ratio) })),
              }}
              columns={["Date", "P/E", "P/B", "Yield", "Source"]}
              rows={data.indexValuations.history.map((row) => ({
                key: row.obs_date,
                cells: [
                  row.obs_date,
                  formatNumber(row.pe_ratio, grouping),
                  formatNumber(row.pb_ratio, grouping),
                  formatPercent(row.dividend_yield),
                  row.source,
                ],
              }))}
            />
            <MarketTable
              title="India VIX history"
              detail={data.indiaVix.history.length + " reported observations"}
              chart={{
                label: "India VIX close trend",
                points: [...data.indiaVix.history]
                  .filter((r) => Number.isFinite(Number(r.close_value)))
                  .map((r) => ({ x: r.obs_date, y: Number(r.close_value) })),
              }}
              columns={["Date", "Close", "Change", "Cadence", "Source"]}
              rows={data.indiaVix.history.map((row) => ({
                key: row.obs_date,
                cells: [
                  row.obs_date,
                  formatNumber(row.close_value, grouping),
                  formatSignedDelta(row.change_pct).text,
                  row.cadence,
                  row.source,
                ],
              }))}
            />
          </div>
          <Card className={styles.dataset}>
            <h2>{index} constituent heatmap</h2>
            <p className={styles.detail}>
              {knownDates
                ? "Membership as of " + knownDates
                : "Current membership"}{" "}
              · {data.indexConstituents.constituents.length} displayed
              {data.indexConstituents.archiveComplete
                ? ""
                : " · Partial archive"}
            </p>
            {knownDates && (
              <p className={styles.detail}>
                The date selects index membership. Returns use each tile’s
                separate price date.
              </p>
            )}
            {data.indexConstituents.constituents.length > 0 ? (
              <ul className={styles.heatmap}>
                {data.indexConstituents.constituents.map((tile) => {
                  const move = formatSignedDelta(tile.return_1d_pct);
                  return (
                    <li key={tile.symbol} data-tone={move.tone}>
                      <StockLink symbol={tile.symbol} />
                      <strong>{move.text}</strong>
                      <small>
                        {tile.price_as_of
                          ? "Price as of " + tile.price_as_of.slice(0, 10)
                          : "Price date unavailable"}
                      </small>
                      <small>
                        {tile.exchange} · Weight{" "}
                        {formatPercent(tile.weight_pct)} · {tile.source}
                      </small>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className={styles.empty}>
                No constituent records are available for this selection.
              </p>
            )}
          </Card>
        </>
      )}
    </>
  );
}

export function MarketPrimary() {
  const { grouping } = useAppSettings();
  const [ipoStatus, setIpoStatus] = useState("");
  const [mfQuery, setMfQuery] = useState("");
  const [selectedFunds, setSelectedFunds] = useState<Fund[]>([]);
  const ipos = useQuery({
    queryKey: ["markets-ipos"],
    queryFn: ({ signal }) => fetchMarketData<{ ipos: Ipo[] }>("ipos", signal),
  });
  const funds = useQuery({
    queryKey: ["markets-funds", mfQuery],
    queryFn: ({ signal }) =>
      fetchMarketData<{ schemes: Fund[] }>(
        "mutual-funds" +
          (mfQuery.trim() ? `?q=${encodeURIComponent(mfQuery.trim())}` : ""),
        signal,
      ),
  });
  const multiple = (value: string | null) =>
    value == null ? missing : formatNumber(value, grouping) + "×";
  const allIssues = ipos.data?.ipos ?? [];
  const ipoStatuses = [...new Set(allIssues.map((issue) => issue.status))];
  const visibleIssues = ipoStatus
    ? allIssues.filter((issue) => issue.status === ipoStatus)
    : allIssues;
  const toggleFund = (fund: Fund) => {
    setSelectedFunds((previous) =>
      previous.some((plan) => plan.scheme_code === fund.scheme_code)
        ? previous.filter((plan) => plan.scheme_code !== fund.scheme_code)
        : previous.length < 2
          ? [...previous, fund]
          : previous,
    );
  };

  return (
    <>
      {!!ipoStatuses.length && (
        <Card className={styles.controls}>
          <label>
            IPO status
            <select
              value={ipoStatus}
              onChange={(event) => setIpoStatus(event.currentTarget.value)}
            >
              <option value="">All statuses</option>
              {ipoStatuses.map((status) => (
                <option key={status} value={status}>
                  {status.replace(/_/g, " ").toLowerCase()}
                </option>
              ))}
            </select>
          </label>
        </Card>
      )}
      {!ipos.data ? (
        <DatasetState
          title="IPO tracker"
          error={ipos.error}
          retry={() => void ipos.refetch()}
        />
      ) : (
        <MarketTable
          title="IPO tracker"
          detail={
            visibleIssues.length + " of " + allIssues.length + " tracked issues"
          }
          empty={
            ipoStatus
              ? "No tracked issues match this status."
              : "No IPO observations are available."
          }
          columns={[
            "Company",
            "Status",
            "Opens",
            "Closes",
            "Lists",
            "Price band (₹)",
            "Issue (₹ Cr)",
            "QIB",
            "NII",
            "Retail",
            "Total",
            "As of",
            "Source",
          ]}
          rows={visibleIssues.map((row) => ({
            key: row.slug,
            cells: [
              row.symbol && row.status === "LISTED" ? (
                <Link href={"/company/" + encodeURIComponent(row.symbol)}>
                  {row.company_name}
                </Link>
              ) : (
                row.company_name
              ),
              <Tag tone={row.status === "OPEN" ? "pos" : "info"}>
                {row.status}
              </Tag>,
              row.open_date ?? missing,
              row.close_date ?? missing,
              row.listing_date ?? missing,
              row.price_band_low && row.price_band_high
                ? formatNumber(row.price_band_low, grouping) +
                  "–" +
                  formatNumber(row.price_band_high, grouping)
                : missing,
              formatNumber(row.issue_size_cr, grouping),
              multiple(row.qib_sub_x),
              multiple(row.nii_sub_x),
              multiple(row.retail_sub_x),
              multiple(row.total_sub_x),
              row.as_of.slice(0, 10),
              row.source,
            ],
          }))}
        />
      )}
      <Card className={styles.controls}>
        <label>
          Search schemes
          <input
            type="search"
            placeholder="Fund or asset manager"
            value={mfQuery}
            onChange={(e) => setMfQuery(e.currentTarget.value)}
          />
        </label>
        <div className={styles.selection}>
          <span aria-live="polite">
            {selectedFunds.length} of 2 plans selected
          </span>
          {selectedFunds.map((fund) => (
            <button
              key={fund.scheme_code}
              type="button"
              className="btn-chip"
              onClick={() => toggleFund(fund)}
              aria-label={"Remove " + fund.scheme_name + " from comparison"}
            >
              {fund.scheme_name} <span aria-hidden="true">×</span>
            </button>
          ))}
        </div>
        {selectedFunds.length === 2 && (
          <Link
            href={`/research?${new URLSearchParams({ mfCodes: selectedFunds.map((s) => s.scheme_code).join(",") }).toString()}`}
            className="btn btn-primary btn-sm"
          >
            Ask AI to compare (
            {selectedFunds.map((s) => s.scheme_code).join(" vs ")}) →
          </Link>
        )}
      </Card>
      {selectedFunds.length > 0 && (
        <MarketTable
          title="Mutual fund plan comparison"
          detail="Compare returns only where both plans have data for the same window. Missing metrics are labeled Unavailable."
          columns={[
            "Scheme (AMFI Code)",
            "Plan",
            "NAV (₹)",
            "NAV date",
            "1 year",
            "3 years",
            "5 years",
            "Expense %",
            "AUM (₹ Cr)",
          ]}
          rows={selectedFunds.map((row) => ({
            key: row.scheme_code,
            cells: [
              `${row.scheme_name} (${row.scheme_code})`,
              [row.plan_type, row.option_type].filter(Boolean).join(" · "),
              formatNumber(row.nav, grouping),
              row.nav_date,
              row.return_1y_pct
                ? formatPercent(row.return_1y_pct)
                : "Unavailable",
              row.return_3y_pct
                ? formatPercent(row.return_3y_pct)
                : "Unavailable",
              row.return_5y_pct
                ? formatPercent(row.return_5y_pct)
                : "Unavailable",
              row.expense_ratio_pct
                ? formatPercent(row.expense_ratio_pct)
                : "Unavailable",
              row.aum_cr ? formatNumber(row.aum_cr, grouping) : "Unavailable",
            ],
          }))}
        />
      )}
      {!funds.data ? (
        <DatasetState
          title="Mutual fund research"
          error={funds.error}
          retry={() => void funds.refetch()}
        />
      ) : (
        <MarketTable
          title="Mutual fund research"
          detail={funds.data.schemes.length + " plans shown"}
          empty={
            mfQuery.trim()
              ? "No plans match this search."
              : "No fund plans are available."
          }
          columns={[
            "Scheme",
            "Compare",
            "Plan",
            "Category",
            "NAV (₹)",
            "NAV date",
            "1 year",
            "3 years",
            "Expense ratio",
            "AUM (₹ Cr)",
            "Source",
          ]}
          rows={funds.data.schemes.map((row) => {
            const checked = selectedFunds.some(
              (fund) => fund.scheme_code === row.scheme_code,
            );
            return {
              key: row.scheme_code,
              cells: [
                `${row.scheme_name} (${row.scheme_code})`,
                <button
                  key={row.scheme_code}
                  type="button"
                  className={`btn-chip ${checked ? "active" : ""}`}
                  aria-label={"Compare " + row.scheme_name}
                  aria-pressed={checked}
                  disabled={!checked && selectedFunds.length >= 2}
                  onClick={() => toggleFund(row)}
                >
                  {checked ? "Selected" : "Select"}
                </button>,
                [row.plan_type, row.option_type].filter(Boolean).join(" · "),
                row.category,
                formatNumber(row.nav, grouping),
                row.nav_date,
                row.return_1y_pct
                  ? formatPercent(row.return_1y_pct)
                  : "Unavailable",
                row.return_3y_pct
                  ? formatPercent(row.return_3y_pct)
                  : "Unavailable",
                row.expense_ratio_pct
                  ? formatPercent(row.expense_ratio_pct)
                  : "Unavailable",
                row.aum_cr ? formatNumber(row.aum_cr, grouping) : "Unavailable",
                row.source,
              ],
            };
          })}
        />
      )}
    </>
  );
}

export function MarketDerivatives() {
  const { grouping } = useAppSettings();
  const [index, setIndex] = useState("NIFTY");
  const [expiry, setExpiry] = useState("");
  const [optionSide, setOptionSide] = useState("");
  const [mtfShowAll, setMtfShowAll] = useState(false);
  const [slbShowAll, setSlbShowAll] = useState(false);
  const params = new URLSearchParams({ index });
  if (expiry) params.set("expiry", expiry);
  const query = useQuery({
    queryKey: ["markets-derivatives", index, expiry],
    queryFn: ({ signal }) =>
      fetchMarketData<Derivatives>("derivatives?" + params.toString(), signal),
  });
  const data = query.data;
  const contracts = data?.optionChain.contracts ?? [];
  const visibleContracts = optionSide
    ? contracts.filter((contract) => contract.option_type === optionSide)
    : contracts;
  return (
    <>
      <Card className={styles.controls}>
        <label>
          Options index
          <select
            value={index}
            onChange={(event) => setIndex(event.currentTarget.value)}
          >
            <option value="NIFTY">NIFTY</option>
            <option value="BANKNIFTY">BANKNIFTY</option>
          </select>
        </label>
        <label>
          Option expiry
          <input
            type="date"
            value={expiry}
            onChange={(event) => setExpiry(event.currentTarget.value)}
          />
        </label>
        <label>
          Contract side
          <select
            value={optionSide}
            onChange={(event) => setOptionSide(event.currentTarget.value)}
          >
            <option value="">Calls and puts</option>
            <option value="CE">Calls only</option>
            <option value="PE">Puts only</option>
          </select>
        </label>
        {expiry && (
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setExpiry("")}
          >
            Use next available expiry
          </button>
        )}
        {!!data?.optionChain.contracts.length && (
          <Link
            href={`/research?${new URLSearchParams({
              optionIndex: data.optionChain.indexSymbol,
              ...(data.optionChain.expiryDate
                ? { optionExpiry: data.optionChain.expiryDate }
                : {}),
              ...(data.optionChain.snapshotTime
                ? { optionSnap: data.optionChain.snapshotTime }
                : {}),
              ...(data.optionChain.source
                ? { optionSource: data.optionChain.source }
                : {}),
            }).toString()}`}
            className="btn btn-primary btn-sm"
          >
            Ask AI about this option chain →
          </Link>
        )}
      </Card>
      {!data ? (
        <DatasetState
          title="Derivatives & commodities"
          error={query.error}
          retry={() => void query.refetch()}
        />
      ) : (
        <>
          <MarketTable
            title={data.optionChain.indexSymbol + " option chain"}
            detail={
              data.optionChain.contracts.length > 0 && (
                <>
                  {optionSide
                    ? visibleContracts.length + " of " + contracts.length
                    : contracts.length}{" "}
                  contracts · Expiry {data.optionChain.expiryDate ?? missing}
                  {data.optionChain.pcrOi != null && (
                    <>
                      {" "}
                      · Put/call open-interest ratio {data.optionChain.pcrOi}
                    </>
                  )}
                  {data.optionChain.snapshotTime && (
                    <>
                      {" "}
                      · <ObservationTime date={data.optionChain.snapshotTime} />
                    </>
                  )}
                  {data.optionChain.source && <> · {data.optionChain.source}</>}
                </>
              )
            }
            empty={
              contracts.length > 0 && optionSide
                ? "No contracts match this side."
                : expiry
                  ? "No option-chain snapshot is available for this index and expiry."
                  : "No option-chain snapshot is available for an upcoming expiry on this index."
            }
            columns={[
              "Strike",
              "Type",
              "Last price",
              "Open interest",
              "IV",
              "Delta",
              "Gamma",
              "Theta",
              "Vega",
            ]}
            rows={visibleContracts.map((row) => ({
              key: row.strike_price + "/" + row.option_type,
              cells: [
                formatNumber(row.strike_price, grouping),
                row.option_type,
                formatNumber(row.ltp, grouping),
                formatNumber(row.open_interest, grouping, 0),
                formatPercent(row.implied_vol_pct),
                formatNumber(row.delta, grouping, 4),
                formatNumber(row.gamma, grouping, 6),
                formatNumber(row.theta, grouping, 4),
                formatNumber(row.vega, grouping, 4),
              ],
            }))}
          />
          <MarketTable
            title="F&O ban list"
            columns={[
              "Symbol",
              "Status",
              "MWPL used",
              "Exchange date",
              "Source",
            ]}
            rows={data.fnoBanList.map((row) => ({
              key: row.symbol,
              cells: [
                <StockLink symbol={row.symbol} />,
                row.status,
                formatPercent(row.mwpl_pct),
                row.exchange_date,
                row.source,
              ],
            }))}
          />
          <MarketTable
            title="Margin trading facility"
            detail={
              data.mtfEligibility.length > 100 && (
                <>
                  Showing {mtfShowAll ? data.mtfEligibility.length : 100} of{" "}
                  {formatNumber(data.mtfEligibility.length, grouping, 0)} rows ·{" "}
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setMtfShowAll((v) => !v)}
                  >
                    {mtfShowAll
                      ? "Show top 100"
                      : `Show all (${data.mtfEligibility.length})`}
                  </button>
                </>
              )
            }
            columns={[
              "Symbol",
              "Exchange",
              "Eligible",
              "Haircut",
              "Effective date",
              "Source",
            ]}
            rows={(mtfShowAll
              ? data.mtfEligibility
              : data.mtfEligibility.slice(0, 100)
            ).map((row) => ({
              key: row.symbol + "/" + row.exchange,
              cells: [
                <StockLink symbol={row.symbol} />,
                row.exchange,
                row.eligible ? "Yes" : "No",
                formatPercent(row.haircut_pct),
                row.effective_date,
                row.source,
              ],
            }))}
          />
          <MarketTable
            title="Securities lending & borrowing"
            detail={
              data.slbData.length > 100 && (
                <>
                  Showing {slbShowAll ? data.slbData.length : 100} of{" "}
                  {formatNumber(data.slbData.length, grouping, 0)} rows ·{" "}
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setSlbShowAll((v) => !v)}
                  >
                    {slbShowAll
                      ? "Show top 100"
                      : `Show all (${data.slbData.length})`}
                  </button>
                </>
              )
            }
            columns={[
              "Instrument",
              "Venue",
              "Tenor",
              "Lending fee",
              "Volume",
              "Units",
              "Observation date",
              "Source",
            ]}
            rows={(slbShowAll ? data.slbData : data.slbData.slice(0, 100)).map(
              (row) => ({
                key: row.instrument + "/" + row.venue + "/" + row.tenor,
                cells: [
                  row.instrument,
                  row.venue,
                  row.tenor,
                  formatPercent(row.lending_fee_pct),
                  formatNumber(row.volume_shares, grouping, 0),
                  row.units,
                  row.obs_date,
                  row.source,
                ],
              }),
            )}
          />
          <MarketTable
            title="Commodities"
            columns={[
              "Contract",
              "Exchange",
              "Expiry",
              "Last price",
              "Unit",
              "Open interest",
              "Observed",
              "Source",
            ]}
            rows={data.commodities.map((row) => ({
              key:
                row.contract_symbol +
                "/" +
                row.exchange +
                "/" +
                row.expiry_date,
              cells: [
                row.contract_symbol,
                row.exchange,
                row.expiry_date,
                formatNumber(row.ltp, grouping),
                row.unit,
                formatNumber(row.open_interest, grouping, 0),
                <ObservationTime date={row.obs_time} />,
                row.source,
              ],
            }))}
          />
        </>
      )}
    </>
  );
}
