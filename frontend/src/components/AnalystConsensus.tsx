"use client";

import React from "react";
import type { AnalystConsensusData } from "@/lib/types";
import { formatDate, getConsensusColor } from "@/lib/format";

interface AnalystConsensusProps {
  consensus: AnalystConsensusData | null | undefined;
}

export function AnalystConsensus({ consensus }: AnalystConsensusProps) {
  if (!consensus || (!consensus.total_analysts && !consensus.consensus_label)) {
    return (
      <div
        className="rounded-xl border border-border bg-surface p-5 text-center text-sm text-text-secondary"
        data-testid="analyst-consensus-empty"
      >
        <p className="font-medium text-text-primary mb-1">Analyst Ratings</p>
        <p className="text-xs">No analyst consensus data available for this company.</p>
      </div>
    );
  }

  const strongBuy = consensus.strong_buy || 0;
  const buy = consensus.buy || 0;
  const hold = consensus.hold || 0;
  const sell = consensus.sell || 0;
  const strongSell = consensus.strong_sell || 0;

  const total = consensus.total_analysts || (strongBuy + buy + hold + sell + strongSell) || 1;
  const sbPct = Math.round((strongBuy / total) * 100);
  const bPct = Math.round((buy / total) * 100);
  const hPct = Math.round((hold / total) * 100);
  const sPct = Math.round((sell / total) * 100);
  const ssPct = Math.round((strongSell / total) * 100);

  const colors = getConsensusColor(consensus.consensus_label);

  return (
    <div
      className="rounded-xl border border-border bg-surface p-5 flex flex-col gap-4"
      data-testid="analyst-consensus"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-text-primary">
            Analyst Consensus & Recommendations
          </h3>
          <p className="text-xs text-text-secondary mt-0.5">
            Aggregated institutional equity research ratings {consensus.date ? `· ${formatDate(consensus.date)}` : ""}
          </p>
        </div>

        {consensus.consensus_label && (
          <div
            className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${colors.bg} ${colors.text} ${colors.border}`}
          >
            {consensus.consensus_label}
            {consensus.mean_rating !== null && (
              <span className="ml-1.5 opacity-80 font-normal">
                ({Number(consensus.mean_rating).toFixed(2)} / 5)
              </span>
            )}
          </div>
        )}
      </div>

      {/* Stacked Recommendation Bar */}
      <div className="flex flex-col gap-2">
        <div className="h-3 w-full rounded-full bg-base overflow-hidden flex shadow-inner">
          {sbPct > 0 && (
            <div
              style={{ width: `${sbPct}%` }}
              className="bg-consensus-strong-buy transition-all"
              title={`Strong Buy: ${strongBuy} (${sbPct}%)`}
            />
          )}
          {bPct > 0 && (
            <div
              style={{ width: `${bPct}%` }}
              className="bg-consensus-buy transition-all"
              title={`Buy: ${buy} (${bPct}%)`}
            />
          )}
          {hPct > 0 && (
            <div
              style={{ width: `${hPct}%` }}
              className="bg-consensus-hold transition-all"
              title={`Hold: ${hold} (${hPct}%)`}
            />
          )}
          {sPct > 0 && (
            <div
              style={{ width: `${sPct}%` }}
              className="bg-consensus-sell transition-all"
              title={`Sell: ${sell} (${sPct}%)`}
            />
          )}
          {ssPct > 0 && (
            <div
              style={{ width: `${ssPct}%` }}
              className="bg-consensus-strong-sell transition-all"
              title={`Strong Sell: ${strongSell} (${ssPct}%)`}
            />
          )}
        </div>

        {/* Legend with Counts */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="h-2.5 w-2.5 rounded-full bg-consensus-strong-buy shrink-0" />
            <span className="text-text-secondary">Strong Buy:</span>
            <span className="font-semibold text-text-primary">{strongBuy}</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            <span className="h-2.5 w-2.5 rounded-full bg-consensus-buy shrink-0" />
            <span className="text-text-secondary">Buy:</span>
            <span className="font-semibold text-text-primary">{buy}</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            <span className="h-2.5 w-2.5 rounded-full bg-consensus-hold shrink-0" />
            <span className="text-text-secondary">Hold:</span>
            <span className="font-semibold text-text-primary">{hold}</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            <span className="h-2.5 w-2.5 rounded-full bg-consensus-sell shrink-0" />
            <span className="text-text-secondary">Sell:</span>
            <span className="font-semibold text-text-primary">{sell}</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            <span className="h-2.5 w-2.5 rounded-full bg-consensus-strong-sell shrink-0" />
            <span className="text-text-secondary">Strong Sell:</span>
            <span className="font-semibold text-text-primary">{strongSell}</span>
          </div>
        </div>
      </div>

      {consensus.total_analysts !== null && (
        <div className="text-xs text-text-secondary flex items-center justify-between border-t border-border/50 pt-2.5">
          <span>Coverage: {consensus.total_analysts} contributing analysts</span>
          <span>Scale: 1 (Strong Buy) – 5 (Strong Sell)</span>
        </div>
      )}

      {/* CLAUDE.md rule 4: analyst data needs its own disclaimer, beyond
          the page-level informational one. */}
      <div className="text-[11px] text-text-secondary border-t border-border/50 pt-2.5">
        <span>
          Ratings shown are third-party analyst estimates compiled from institutional brokers. They do not constitute investment advice.
        </span>
      </div>
    </div>
  );
}
