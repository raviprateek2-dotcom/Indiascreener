"use client";

import React, { memo } from "react";
import type {
  CompanyDetail,
  CompanyForensicsResponse,
  ValuationModelsResponse,
  ValuationBandsResponse,
  InvestmentSnapshotResponse,
} from "@/lib/types";
import { ExecutiveInvestmentSnapshot } from "@/components/ExecutiveInvestmentSnapshot";

export interface ExecutiveVerdictCardProps {
  company: CompanyDetail;
  forensics?: CompanyForensicsResponse | null;
  valuationModels?: ValuationModelsResponse | null;
  valuationBands?: ValuationBandsResponse | null;
  snapshotScores?: InvestmentSnapshotResponse | null;
}

/**
 * Executive Verdict Card — Upgraded to the 7-Dimension Executive Investment Snapshot.
 * Preserves legacy interface and DOM test selectors for 100% backward compatibility.
 */
export const ExecutiveVerdictCard = memo(function ExecutiveVerdictCard({
  company,
  forensics,
  valuationModels,
  valuationBands,
  snapshotScores,
}: ExecutiveVerdictCardProps) {
  return (
    <ExecutiveInvestmentSnapshot
      company={company}
      forensics={forensics}
      valuationModels={valuationModels}
      valuationBands={valuationBands}
      snapshotScores={snapshotScores}
    />
  );
});
