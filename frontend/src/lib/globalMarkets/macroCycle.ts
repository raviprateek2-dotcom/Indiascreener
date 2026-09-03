import { MacroCycleClockData } from "../globalMarketsTypes";

export const MACRO_CYCLE_DATA: MacroCycleClockData = {
  currentRegime: "RECOVERY",
  regimeSummary: "Global growth is stabilizing at trend (+3.1%) with disinflation allowing central banks (Fed, ECB, BOE) to ease policy rates, creating favorable liquidity transmission into Emerging Markets and India.",
  cycleScore: 24,
  leadingIndicatorTrend: "ACCELERATING",
  quadrants: [
    {
      name: "RECOVERY",
      description: "Accelerating growth with falling or moderate inflation. Central banks pivot to rate easing. Equity multiples expand.",
      historicalBestAssets: ["Equities (Tech, Consumer, Industrials)", "High-Yield Credit", "Emerging Market Equities"],
      countriesInRegime: ["United States", "India", "Taiwan", "South Korea", "Spain"],
    },
    {
      name: "OVERHEAT",
      description: "Strong GDP growth accompanied by capacity constraints and surging inflation. Central banks hike rates aggressively.",
      historicalBestAssets: ["Commodities (Energy, Metals)", "Cash / Floating Rate Notes", "Value Stocks"],
      countriesInRegime: ["Saudi Arabia", "United Arab Emirates"],
    },
    {
      name: "STAGFLATION",
      description: "Stagnant economic growth coupled with sticky inflation and supply disruptions. Profit margins contract.",
      historicalBestAssets: ["Gold & Precious Metals", "Energy / TIPS", "Defensive Utilities"],
      countriesInRegime: ["Mexico", "Brazil"],
    },
    {
      name: "CONTRACTION",
      description: "Falling growth and decelerating inflation. Recession risks surge and corporate default rates rise.",
      historicalBestAssets: ["Sovereign Government Bonds", "Gold", "Quality Dividend Payers"],
      countriesInRegime: ["Germany", "France", "Austria"],
    },
    {
      name: "REFLATION",
      description: "Early exit from contraction; fiscal and monetary stimulus injected to jumpstart consumer demand.",
      historicalBestAssets: ["Cyclicals", "Real Estate / REITs", "Emerging Market Small-Caps"],
      countriesInRegime: ["China", "Hong Kong", "United Kingdom", "Japan"],
    },
  ],
};
