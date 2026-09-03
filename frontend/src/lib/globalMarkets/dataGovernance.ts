export const DATA_GOVERNANCE_SOURCES = [
  {
    dataset: "Global Equity Market Capitalization & Listings",
    authority: "World Federation of Exchanges (WFE) & Bloomberg Consensus",
    frequency: "Monthly / Delayed EOD",
    lastObservation: "2026-03-31",
    methodology: "Domestic equity market cap excluding investment funds and double-counting of cross-listings.",
    confidenceScore: 99,
  },
  {
    dataset: "Macro Indicators (GDP, CPI, Unemployment)",
    authority: "IMF World Economic Outlook (WEO), World Bank, OECD",
    frequency: "Quarterly / Monthly Official Statistical Releases",
    lastObservation: "2026-03-15",
    methodology: "Standardized national accounts and harmonized consumer price indices.",
    confidenceScore: 98,
  },
  {
    dataset: "Central Bank Policy Rates & Sovereign 10Y Yields",
    authority: "Federal Reserve FRED, European Central Bank, RBI DBIE, Bank for International Settlements (BIS)",
    frequency: "Daily / End of Day",
    lastObservation: "2026-03-31",
    methodology: "Benchmark 10-year generic government bond yields and official policy target corridor midpoints.",
    confidenceScore: 100,
  },
  {
    dataset: "Foreign Portfolio Flows (FII / FPI)",
    authority: "SEBI FPI Monitor, NSDL, Taiwan TWSE, KRX, Stock Exchange of Thailand",
    frequency: "Daily / Monthly Net Accumulation",
    lastObservation: "2026-03-31",
    methodology: "Net institutional purchases/sales through depository receipt and custodian records.",
    confidenceScore: 99,
  },
];
