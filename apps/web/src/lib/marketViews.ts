export const MARKET_VIEWS = [
  { id: "overview", label: "Overview" },
  { id: "flows", label: "Institutional flows" },
  { id: "indices", label: "Indices & VIX" },
  { id: "ipos-funds", label: "IPOs & funds" },
  { id: "derivatives", label: "Derivatives" },
  { id: "backtest", label: "Backtest" },
  { id: "disclosures", label: "Filings & deals" },
] as const;

export type MarketView = (typeof MARKET_VIEWS)[number]["id"];

export function marketViewFromHash(hash: string): MarketView {
  return MARKET_VIEWS.find(({ id }) => "#" + id === hash)?.id ?? "overview";
}

export async function fetchMarketData<T>(
  path: string,
  signal: AbortSignal,
): Promise<T> {
  const response = await fetch("/api/v1/companies/market/" + path, { signal });
  if (!response.ok)
    throw new Error(
      "The market data request returned HTTP " + response.status + ".",
    );
  return response.json() as Promise<T>;
}

type Source = { source: string };
type Valuation = Source & {
  obs_date: string;
  close_value: string | null;
  pe_ratio: string | null;
  pb_ratio: string | null;
  dividend_yield: string | null;
};
type Vix = Source & {
  obs_date: string;
  close_value: string;
  change_pct: string | null;
  cadence: string;
};

export type MarketContext = {
  institutionalFlows: {
    daily: Array<
      Source & { flow_date: string; category: string; net_flow_cr: string }
    >;
    aggregates30d: Array<
      Source & {
        category: string;
        days: number;
        signed_sum_cr: string;
        latest_date: string;
      }
    >;
  };
  sectorFpiFlows: Array<
    Source & {
      period_end: string;
      sector_name: string;
      net_flow_cr: string;
      auc_cr: string | null;
      unit: string;
      definition_note: string | null;
    }
  >;
  indexValuations: {
    indexSymbol: string;
    history: Valuation[];
    latest: Valuation | null;
  };
  indiaVix: { history: Vix[]; latest: Vix | null };
  indexConstituents: {
    indexSymbol: string;
    asOfDate: string | null;
    isHistorical: boolean;
    archiveComplete: boolean;
    constituents: Array<
      Source & {
        symbol: string;
        name: string | null;
        exchange: string;
        weight_pct: string | null;
        return_1d_pct: string | null;
        price_as_of: string | null;
      }
    >;
  };
};

export type Ipo = Source & {
  slug: string;
  company_name: string;
  symbol: string | null;
  status: string;
  open_date: string | null;
  close_date: string | null;
  listing_date: string | null;
  price_band_low: string | null;
  price_band_high: string | null;
  issue_size_cr: string | null;
  qib_sub_x: string | null;
  nii_sub_x: string | null;
  retail_sub_x: string | null;
  total_sub_x: string | null;
  as_of: string;
};

export type Fund = Source & {
  scheme_code: string;
  scheme_name: string;
  amc_name: string;
  category: string;
  plan_type: string;
  option_type?: string;
  nav: string;
  nav_date: string;
  return_1y_pct: string | null;
  return_3y_pct: string | null;
  return_5y_pct?: string | null;
  expense_ratio_pct: string | null;
  aum_cr: string | null;
};

export type Derivatives = {
  optionChain: {
    indexSymbol: string;
    expiryDate: string | null;
    snapshotTime: string | null;
    source: string | null;
    pcrOi: number | null;
    contracts: Array<
      Source & {
        strike_price: string;
        option_type: string;
        ltp: string | null;
        open_interest: string | null;
        implied_vol_pct: string | null;
        delta: string | null;
        gamma: string | null;
        theta: string | null;
        vega: string | null;
      }
    >;
  };
  fnoBanList: Array<
    Source & {
      exchange_date: string;
      symbol: string;
      mwpl_pct: string | null;
      status: string;
    }
  >;
  mtfEligibility: Array<
    Source & {
      effective_date: string;
      symbol: string;
      exchange: string;
      eligible: boolean;
      haircut_pct: string | null;
    }
  >;
  slbData: Array<
    Source & {
      obs_date: string;
      venue: string;
      instrument: string;
      tenor: string;
      lending_fee_pct: string | null;
      volume_shares: string | null;
      units: string;
    }
  >;
  commodities: Array<
    Source & {
      exchange: string;
      contract_symbol: string;
      expiry_date: string;
      ltp: string;
      unit: string;
      open_interest: string | null;
      obs_time: string;
    }
  >;
};
