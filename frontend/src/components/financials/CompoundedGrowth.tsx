"use client";

import { EM_DASH, formatPercent } from "@/lib/format";
import type { AnnualPeriod } from "@/lib/types";
import { CAGR_HORIZONS_YEARS } from "./financialsRows";

function cagrPct(start: number, end: number, years: number): number | null {
  if (start <= 0 || end <= 0) return null;
  return ((end / start) ** (1 / years) - 1) * 100;
}

export function CompoundedGrowth({ annual }: { annual: AnnualPeriod[] }) {
  const growthRows: { label: string; rawValue: (p: AnnualPeriod) => number | null }[] = [
    { label: "Revenue", rawValue: (p) => p.revenue },
    { label: "Net profit", rawValue: (p) => p.net_profit },
    { label: "EPS", rawValue: (p) => p.eps },
  ];

  const latest = annual[annual.length - 1];
  const availableHorizons = CAGR_HORIZONS_YEARS.filter((years) => annual.length > years);
  if (availableHorizons.length === 0 || !latest) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-label uppercase text-text-secondary font-medium">
        Compounded growth (CAGR)
      </h3>
      <div className="scroll-momentum-x">
        <table className="w-full min-w-max border-collapse text-table-cell">
          <caption className="sr-only">
            Compounded annual growth rate, computed only over horizons this
            company has real reported history for
          </caption>
          <thead>
            <tr className="border-b border-border">
              <th
                scope="col"
                className="py-2 pr-6 text-left text-label uppercase text-text-secondary"
              >
                Metric
              </th>
              {availableHorizons.map((years) => (
                <th
                  key={years}
                  scope="col"
                  className="px-4 py-2 text-right text-label uppercase tabular-nums text-text-secondary"
                >
                  {years}Y
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {growthRows.map((row) => {
              const latestValue = row.rawValue(latest);
              return (
                <tr key={row.label} className="border-b border-border/40 even:bg-elevated/20">
                  <th
                    scope="row"
                    aria-label={`${row.label} CAGR`}
                    className="py-2.5 pr-6 text-left font-normal text-text-secondary"
                  >
                    {row.label}
                  </th>
                  {availableHorizons.map((years) => {
                    const startPeriod = annual[annual.length - 1 - years];
                    const startValue = startPeriod ? row.rawValue(startPeriod) : null;
                    const cagr =
                      startValue !== null && latestValue !== null
                        ? cagrPct(startValue, latestValue, years)
                        : null;
                    return (
                      <td key={years} className="px-4 py-2.5 text-right tabular-nums text-text-primary">
                        {cagr === null ? EM_DASH : formatPercent(cagr)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-label text-text-secondary">
        Each column only appears when {annual.length} real reported years
        actually support it — never extrapolated from fewer.
      </p>
    </div>
  );
}
