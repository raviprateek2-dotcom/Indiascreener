"use client";

import Link from "next/link";
import type { RefObject } from "react";
import {
  evaluateScreenerRowSafety,
  type AudienceScreenerProfile,
  type PositionSizingResult,
} from "@/lib/screener4q";
import { formatNumber, type NumberGrouping } from "@/lib/format";
import styles from "./ConnectAi.module.css";

type ScreenRow = {
  symbol: string;
  name: string;
  sector?: string | null;
  pe_ratio?: number | string | null;
  roce?: number | string | null;
  roe?: number | string | null;
  debt_to_equity?: number | string | null;
  current_price?: number | string | null;
};

export function ScreenerReviewDrawer({
  dialog,
  row,
  profile,
  sizing,
  grouping,
  prompt,
  onClose,
}: {
  dialog: RefObject<HTMLDialogElement | null>;
  row: ScreenRow | null;
  profile: AudienceScreenerProfile;
  sizing: PositionSizingResult;
  grouping: NumberGrouping;
  prompt: string;
  onClose: () => void;
}) {
  const safety = row && evaluateScreenerRowSafety(row);
  return (
    <dialog
      ref={dialog}
      className={styles.panel}
      aria-labelledby="screen-review-title"
      onClose={onClose}
    >
      <header className={styles.header}>
        <h2 id="screen-review-title">
          {row ? row.symbol + " · " + row.name : "Rules & Sizing"}
        </h2>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => dialog.current?.close()}
        >
          Close
        </button>
      </header>
      {row && safety && (
        <section>
          <h3>Reported metrics</h3>
          <dl className={styles.usage}>
            <div>
              <dt>Price</dt>
              <dd>{formatNumber(row.current_price, grouping)}</dd>
            </div>
            <div>
              <dt>P/E</dt>
              <dd>{safety.isNegativeOrNullPe ? "—" : safety.peDisplay}</dd>
            </div>
            <div>
              <dt>{safety.isLender ? "ROE (%)" : "ROCE"}</dt>
              <dd>
                {safety.isLender
                  ? formatNumber(row.roe, grouping)
                  : safety.roceDisplay}
              </dd>
            </div>
            {!safety.isLender && (
              <div>
                <dt>Debt to equity</dt>
                <dd>{formatNumber(row.debt_to_equity, grouping)}</dd>
              </div>
            )}
          </dl>
          <Link href={"/company/" + encodeURIComponent(row.symbol)}>
            Open company research
          </Link>
        </section>
      )}
      {profile.questionsAnswered.includes("HOW_MUCH") && (
        <section>
          <h3>Illustrative sizing</h3>
          <p className={styles.num}>
            ₹{formatNumber(sizing.recommendedAllocationInr, grouping, 0)} (
            {sizing.allocationPctOfPortfolio}% of portfolio)
          </p>
          <p>{profile.sizingDefaults.guidance}</p>
        </section>
      )}
      <section>
        <h3>Exit and review rules</h3>
        <ul>
          {profile.exitRules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </section>
      <section>
        <h3>MCP research prompt</h3>
        <pre className={styles.snippet}>
          {row ? "For " + row.symbol + ": " + prompt : prompt}
        </pre>
      </section>
    </dialog>
  );
}
