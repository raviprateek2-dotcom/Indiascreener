import type { ProsAndConsResult } from "../domain/types.js";

export interface CompanyMetricsForAnalysis {
  debtToEquity?: number | null;
  profitGrowth5Yr?: number | null;
  salesGrowth5Yr?: number | null;
  roe?: number | null;
  roce?: number | null;
  priceToBook?: number | null;
  dividendPayout?: number | null;
  interestCoverage?: number | null;
  opmPercent?: number | null;
  promoterHolding?: number | null;
  promoterPledged?: number | null;
  promoterHoldingChange?: number | null;
}

export const SEBI_DISCLAIMER =
  "Disclaimer: This automated analysis and X-Ray checklist are generated algorithmically for educational and research purposes only based on publicly available filings. It does not constitute investment advice, financial endorsement, or research reports under SEBI (Research Analysts) Regulations, 2014. Investors must consult a SEBI-registered financial advisor before making any investment decisions.";

export function generateProsAndCons(
  metrics: CompanyMetricsForAnalysis,
): ProsAndConsResult {
  const pros: string[] = [];
  const cons: string[] = [];

  // Debt rules
  if (metrics.debtToEquity !== null && metrics.debtToEquity !== undefined) {
    if (metrics.debtToEquity <= 0.1) {
      pros.push("Company is almost debt free.");
    } else if (metrics.debtToEquity > 1.5) {
      cons.push(
        `Company has a high debt to equity ratio of ${metrics.debtToEquity.toFixed(2)}.`,
      );
    }
  }

  // Profit Growth 5Yr
  if (
    metrics.profitGrowth5Yr !== null &&
    metrics.profitGrowth5Yr !== undefined
  ) {
    if (metrics.profitGrowth5Yr >= 15) {
      pros.push(
        `Company has delivered good profit growth of ${metrics.profitGrowth5Yr.toFixed(1)}% CAGR over last 5 years.`,
      );
    } else if (metrics.profitGrowth5Yr < 5) {
      cons.push(
        `Company has delivered poor profit growth of ${metrics.profitGrowth5Yr.toFixed(1)}% CAGR over last 5 years.`,
      );
    }
  }

  // Sales Growth 5Yr
  if (metrics.salesGrowth5Yr !== null && metrics.salesGrowth5Yr !== undefined) {
    if (metrics.salesGrowth5Yr >= 15) {
      pros.push(
        `Company has delivered solid sales growth of ${metrics.salesGrowth5Yr.toFixed(1)}% CAGR over last 5 years.`,
      );
    } else if (metrics.salesGrowth5Yr < 10) {
      cons.push(
        `The company has delivered a poor sales growth of ${metrics.salesGrowth5Yr.toFixed(1)}% over past five years.`,
      );
    }
  }

  // ROE track record
  if (metrics.roe !== null && metrics.roe !== undefined) {
    if (metrics.roe >= 20) {
      pros.push(
        `Company has a good return on equity (ROE) track record: ROE of ${metrics.roe.toFixed(1)}%.`,
      );
    } else if (metrics.roe < 10) {
      cons.push(
        `Company has a low return on equity of ${metrics.roe.toFixed(1)}%.`,
      );
    }
  }

  // ROCE track record
  if (
    metrics.roce !== null &&
    metrics.roce !== undefined &&
    metrics.roce >= 22
  ) {
    pros.push(
      `Company exhibits superior capital efficiency with ROCE of ${metrics.roce.toFixed(1)}%.`,
    );
  }

  // Valuation (Price to Book)
  if (metrics.priceToBook !== null && metrics.priceToBook !== undefined) {
    if (metrics.priceToBook > 3.5) {
      cons.push(
        `Stock is trading at ${metrics.priceToBook.toFixed(2)} times its book value.`,
      );
    } else if (metrics.priceToBook < 1.0 && metrics.priceToBook > 0) {
      pros.push(
        `Stock is trading below its book value (${metrics.priceToBook.toFixed(2)}x P/B).`,
      );
    }
  }

  // Dividend Payout
  if (
    metrics.dividendPayout !== null &&
    metrics.dividendPayout !== undefined &&
    metrics.dividendPayout >= 25
  ) {
    pros.push(
      `Company has been maintaining a healthy dividend payout of ${metrics.dividendPayout.toFixed(1)}%.`,
    );
  }

  // Operating Margin
  if (
    metrics.opmPercent !== null &&
    metrics.opmPercent !== undefined &&
    metrics.opmPercent >= 20
  ) {
    pros.push(
      `Company maintains strong operating margins at ${metrics.opmPercent.toFixed(1)}%.`,
    );
  }

  // Promoter Holding & Pledging
  if (
    metrics.promoterHolding !== null &&
    metrics.promoterHolding !== undefined
  ) {
    if (metrics.promoterHolding < 40) {
      cons.push(
        `Promoter holding is relatively low at ${metrics.promoterHolding.toFixed(1)}%.`,
      );
    }
  }
  if (
    metrics.promoterPledged !== null &&
    metrics.promoterPledged !== undefined &&
    metrics.promoterPledged > 10
  ) {
    cons.push(
      `Promoter pledged shares are significant at ${metrics.promoterPledged.toFixed(1)}% of their holding.`,
    );
  }
  if (
    metrics.promoterHoldingChange !== null &&
    metrics.promoterHoldingChange !== undefined &&
    metrics.promoterHoldingChange < -1.0
  ) {
    cons.push(
      `Promoter holding decreased by ${Math.abs(metrics.promoterHoldingChange).toFixed(2)} percentage points since the previous comparable filing.`,
    );
  }

  return {
    pros,
    cons,
    sebiDisclaimer: SEBI_DISCLAIMER,
  };
}
