import type { Metadata } from "next";
import { SectorMatrixTable } from "@/components/SectorMatrixTable";
import { SectorRrgChart } from "@/components/SectorRrgChart";
import { InstitutionalFlowWidget } from "@/components/InstitutionalFlowWidget";
import { BulkBlockDealsWidget } from "@/components/BulkBlockDealsWidget";
import { SuperInvestorTracker } from "@/components/SuperInvestorTracker";
import { IpoCommandCenter } from "@/components/IpoCommandCenter";
import { IndexRebalanceRadar } from "@/components/IndexRebalanceRadar";
import { TechnicalSignalsDeck } from "@/components/TechnicalSignalsDeck";
import { MarketCorporateActionsWidget } from "@/components/MarketCorporateActionsWidget";
import { IndexBenchmarkBar } from "@/components/IndexBenchmarkBar";
import { MarketBreadthWidget } from "@/components/MarketBreadthWidget";
import { Disclaimer } from "@/components/Disclaimer";
import {
  fetchMarketIndices,
  fetchMarketBreadth,
  fetchSectorMatrix,
  fetchInstitutionalFlows,
  fetchBulkBlockDeals,
  fetchSuperInvestors,
  fetchTechnicalSignals,
  fetchMarketCorporateActions,
} from "@/lib/api";

import { PageHeader } from "@/components/PageHeader";
import { DataFreshness } from "@/components/ui/DataFreshness";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Markets & Sector Rotation Intelligence — TheScreener",
  description:
    "10-sector performance matrix, alpha vs Nifty 500, FII/DII flow tracking, bulk/block deals, corporate action calendar, and technical breakout signals.",
};

export default async function MarketDashboardPage() {
  const [indices, breadth, sectorMatrix, flows, deals, superInvestors, techSignals, corporateActions] = await Promise.all([
    fetchMarketIndices().catch(() => null),
    fetchMarketBreadth().catch(() => null),
    fetchSectorMatrix().catch(() => null),
    fetchInstitutionalFlows().catch(() => null),
    fetchBulkBlockDeals().catch(() => null),
    fetchSuperInvestors().catch(() => null),
    fetchTechnicalSignals().catch(() => null),
    fetchMarketCorporateActions().catch(() => null),
  ]);

  return (
    <main id="main-content" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10 flex flex-col gap-8">
      <PageHeader
        title="Markets & Sector Rotation Intelligence"
        subtitle="Real-time macro command center: Sectoral momentum, excess alpha over Nifty 500, FII/DII flow dynamics, institutional bulk/block transactions, corporate actions calendar, ace investor portfolios, and quantitative breakout scans."
        breadcrumbs={[{ label: "Markets" }]}
        badge={<DataFreshness isLive source="NSE/BSE" />}
      />

      {indices && (
        <IndexBenchmarkBar
          benchmarks={indices.benchmarks}
          sectorals={indices.sectorals}
        />
      )}

      {breadth && <MarketBreadthWidget breadth={breadth} />}

      {sectorMatrix && <SectorRrgChart sectors={sectorMatrix.sectors} />}

      {sectorMatrix && <SectorMatrixTable data={sectorMatrix} />}

      {corporateActions && <MarketCorporateActionsWidget data={corporateActions} />}

      {deals && <BulkBlockDealsWidget data={deals} />}

      {superInvestors && <SuperInvestorTracker data={superInvestors} />}

      {/* Primary Market & IPO Intelligence */}
      <IpoCommandCenter />

      {/* Index Rebalancing Arbitrage & Fund Flows */}
      <IndexRebalanceRadar />

      <div className="grid grid-cols-1 gap-8">
        {flows && <InstitutionalFlowWidget data={flows} />}
        {techSignals && <TechnicalSignalsDeck data={techSignals} />}
      </div>

      <Disclaimer />
    </main>
  );
}


