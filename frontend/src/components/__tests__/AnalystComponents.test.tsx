import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AnalystConsensus } from "../AnalystConsensus";
import { RiskMeterWidget } from "../RiskMeterWidget";
import { TargetPriceSection } from "../TargetPriceSection";
import { ForecastsTable } from "../ForecastsTable";
import type {
  AnalystConsensusData,
  RiskMeterData,
  TargetPriceData,
  ForecastsResponse,
} from "@/lib/types";

describe("AnalystConsensus", () => {
  const mockConsensus: AnalystConsensusData = {
    date: "2026-08-20",
    strong_buy: 20,
    buy: 10,
    hold: 5,
    sell: 2,
    strong_sell: 1,
    total_analysts: 38,
    mean_rating: 1.75,
    consensus_rating_value: 1,
    consensus_label: "Strong Buy",
  };

  it("renders consensus details and recommendation bar", () => {
    render(<AnalystConsensus consensus={mockConsensus} />);
    expect(screen.getByTestId("analyst-consensus")).toBeInTheDocument();
    expect(screen.getAllByText(/Strong Buy/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/38/i)).toBeInTheDocument();
  });

  it("renders empty state when consensus data is null", () => {
    render(<AnalystConsensus consensus={null} />);
    expect(screen.getByTestId("analyst-consensus-empty")).toBeInTheDocument();
  });
});

describe("RiskMeterWidget", () => {
  const mockRisk: RiskMeterData = {
    date: "2026-08-20",
    category_name: "Moderate risk",
    std_dev: 0.224,
  };

  it("renders risk category and volatility", () => {
    render(<RiskMeterWidget riskMeter={mockRisk} />);
    expect(screen.getByTestId("risk-meter")).toBeInTheDocument();
    expect(screen.getByText("Moderate risk")).toBeInTheDocument();
    expect(screen.getByText("22.40%")).toBeInTheDocument();
  });

  it("renders empty state when risk meter is null", () => {
    render(<RiskMeterWidget riskMeter={null} />);
    expect(screen.getByTestId("risk-meter-empty")).toBeInTheDocument();
  });
});

describe("TargetPriceSection", () => {
  const mockTarget: TargetPriceData = {
    date: "2026-08-20",
    target_mean: 1650.0,
    target_high: 1800.0,
    target_low: 1400.0,
    target_median: 1640.0,
    target_num_estimates: 35,
    target_std_dev: 80.0,
    rec_mean: 1.75,
    rec_num: 35,
    upside_pct: 18.5,
  };

  it("renders price targets and upside %", () => {
    render(<TargetPriceSection targetPrice={mockTarget} cmp={1392.0} />);
    expect(screen.getByTestId("target-price-section")).toBeInTheDocument();
    expect(screen.getByText("Upside: +18.50%")).toBeInTheDocument();
    expect(screen.getByText("₹1,650.00")).toBeInTheDocument();
  });

  it("renders empty state when target price is null", () => {
    render(<TargetPriceSection targetPrice={null} />);
    expect(screen.getByTestId("target-price-empty")).toBeInTheDocument();
  });
});

describe("ForecastsTable", () => {
  const mockForecasts: ForecastsResponse = {
    symbol: "RELIANCE",
    disclaimer: "Informational only.",
    forecasts: [
      {
        measure_code: "EPS",
        measure_name: "Earnings Per Share",
        period_type: "Annual",
        data_type: "Estimates",
        as_of_date: "2026-08-20",
        periods: [
          {
            fiscal_year: 2025,
            period_label: "FY",
            mean_value: 115.5,
            high_value: 125.0,
            low_value: 105.0,
            num_estimates: 28,
          },
        ],
      },
    ],
  };

  it("renders forecast table and fiscal years", () => {
    render(<ForecastsTable forecastsData={mockForecasts} />);
    expect(screen.getByTestId("forecasts-table")).toBeInTheDocument();
    expect(screen.getByText(/Earnings Per Share/i)).toBeInTheDocument();
    expect(screen.getAllByText(/FY2025/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText("₹115.50").length).toBeGreaterThan(0);
  });

  it("renders empty state when forecasts are null", () => {
    render(<ForecastsTable forecastsData={null} />);
    expect(screen.getByTestId("forecasts-empty")).toBeInTheDocument();
  });
});
