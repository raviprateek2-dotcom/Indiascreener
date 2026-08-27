"use client";

import React from "react";
import type { RiskMeterData } from "@/lib/types";
import { formatDate, getRiskColor } from "@/lib/format";

interface RiskMeterWidgetProps {
  riskMeter: RiskMeterData | null | undefined;
}

export function RiskMeterWidget({ riskMeter }: RiskMeterWidgetProps) {
  if (!riskMeter || (!riskMeter.category_name && riskMeter.std_dev === null)) {
    return (
      <div
        className="rounded-xl border border-border bg-surface p-5 text-center text-sm text-text-secondary"
        data-testid="risk-meter-empty"
      >
        <p className="font-medium text-text-primary mb-1">Risk Profile</p>
        <p className="text-xs">No risk meter classification available for this company.</p>
      </div>
    );
  }

  const category = riskMeter.category_name || "Unknown";
  const colors = getRiskColor(category);

  // Determine indicator position on a 3-step scale: Low, Moderate, High
  let activeStep = 1; // 0=Low, 1=Moderate, 2=High
  const catLower = category.toLowerCase();
  if (catLower.includes("low")) activeStep = 0;
  else if (catLower.includes("high")) activeStep = 2;

  return (
    <div
      className="rounded-xl border border-border bg-surface p-5 flex flex-col gap-4"
      data-testid="risk-meter"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-text-primary">
            Risk Profile & Volatility
          </h3>
          <p className="text-xs text-text-secondary mt-0.5">
            Statistical return volatility classification {riskMeter.date ? `· ${formatDate(riskMeter.date)}` : ""}
          </p>
        </div>

        <div
          className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${colors.bg} ${colors.text} ${colors.border}`}
        >
          {category}
        </div>
      </div>

      {/* 3-tier Visual Risk Scale */}
      <div className="flex flex-col gap-1.5">
        <div className="grid grid-cols-3 gap-2">
          <div
            className={`h-2.5 rounded-l-full transition-all ${
              activeStep === 0
                ? "bg-risk-low ring-2 ring-risk-low/40 ring-offset-1 ring-offset-surface"
                : "bg-risk-low/30"
            }`}
          />
          <div
            className={`h-2.5 transition-all ${
              activeStep === 1
                ? "bg-risk-medium ring-2 ring-risk-medium/40 ring-offset-1 ring-offset-surface"
                : "bg-risk-medium/30"
            }`}
          />
          <div
            className={`h-2.5 rounded-r-full transition-all ${
              activeStep === 2
                ? "bg-risk-high ring-2 ring-risk-high/40 ring-offset-1 ring-offset-surface"
                : "bg-risk-high/30"
            }`}
          />
        </div>
        <div className="flex justify-between text-[11px] text-text-secondary px-1">
          <span className={activeStep === 0 ? "font-semibold text-risk-low" : ""}>Low Risk</span>
          <span className={activeStep === 1 ? "font-semibold text-risk-medium" : ""}>Moderate Risk</span>
          <span className={activeStep === 2 ? "font-semibold text-risk-high" : ""}>High Risk</span>
        </div>
      </div>

      {/* Volatility Details */}
      {riskMeter.std_dev !== null && (
        <div className="flex items-center justify-between border-t border-border/50 pt-2.5 text-xs">
          <span className="text-text-secondary">Annualised Standard Deviation:</span>
          <span className="font-semibold text-text-primary">
            {(() => {
              const val = Number(riskMeter.std_dev);
              const pct = val > 1 ? val : val * 100;
              return `${pct.toFixed(2)}%`;
            })()}
          </span>
        </div>
      )}
    </div>
  );
}
