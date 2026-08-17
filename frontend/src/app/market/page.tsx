import type { Metadata } from "next";
import { SectorMatrixTable } from "@/components/SectorMatrixTable";
import { InstitutionalFlowWidget } from "@/components/InstitutionalFlowWidget";
import { TechnicalSignalsDeck } from "@/components/TechnicalSignalsDeck";
import { IndexBenchmarkBar } from "@/components/IndexBenchmarkBar";
import { MarketBreadthWidget } from "@/components/MarketBreadthWidget";
import { Disclaimer } from "@/components/Disclaimer";
import {
  fetchMarketIndices,
  fetchMarketBreadth,
  fetchSectorMatrix,
  fetchInstitutionalFlows,
  fetchTechnicalSignals,
} from "@/lib/api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Markets & Sector Rotation Intelligence",
  description:
    "Institutional macro dashboard: 10-sector performance matrix, alpha vs Nifty 500, smart-money FII/DII flow tracking, and quantitative technical breakout signals.",
};

export default async function MarketDashboardPage() {
  const [indices, breadth, sectorMatrix, flows, techSignals] = await Promise.all([
    fetchMarketIndices().catch(() => null),
    fetchMarketBreadth().catch(() => null),
    fetchSectorMatrix().catch(() => null),
    fetchInstitutionalFlows().catch(() => null),
    fetchTechnicalSignals().catch(() => null),
  ]);

  return (
    <main id="main-content" className="mx-auto max-w-7xl px-6 py-10 lg:px-8 lg:py-14 flex flex-col gap-8">
      <div>
        <h1 className="font-display text-section-heading text-text-primary">
          Markets & Sector Rotation Intelligence
        </h1>
        <p className="text-body text-text-secondary mt-1">
          Real-time macro command center: Sectoral momentum, excess alpha over Nifty 500, FII/DII flow dynamics, and quantitative breakout scans.
        </p>
      </div>

      {indices && (
        <IndexBenchmarkBar
          benchmarks={indices.benchmarks}
          sectorals={indices.sectorals}
        />
      )}

      {breadth && <MarketBreadthWidget breadth={breadth} />}

      {sectorMatrix && <SectorMatrixTable data={sectorMatrix} />}

      <div className="grid grid-cols-1 gap-8">
        {flows && <InstitutionalFlowWidget data={flows} />}
        {techSignals && <TechnicalSignalsDeck data={techSignals} />}
      </div>

      <Disclaimer />
    </main>
  );
}
