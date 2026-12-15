import { z } from 'zod';

const numStr = z.union([z.number(), z.string()]).nullable().optional();

export const DatasetEntrySchema = z.object({
  source: z.string(),
  as_of: z.string(),
  last_updated: z.string().optional(),
  status: z.string(),
  row_count: z.number(),
});

export const StatusResponseSchema = z.object({
  generated_at: z.string(),
  overall_status: z.string(),
  datasets: z.record(z.string(), DatasetEntrySchema),
});

export const CompanySearchItemSchema = z.object({
  id: z.number(),
  symbol: z.string(),
  name: z.string(),
  sector: z.string().nullable().optional(),
  current_price: numStr,
  market_cap: numStr,
});

export const MarketIndicesResponseSchema = z.object({
  indices: z.array(z.object({
    symbol: z.string(),
    name: z.string(),
    value: z.number(),
    change: z.number(),
    percentChange: z.number(),
    status: z.string(),
  })),
  marketOverview: z.object({
    totalListedTracked: z.number(),
    totalMarketCapCr: z.number(),
    marketPE: z.number(),
    marketROCE: z.number(),
    advances: z.number(),
    declines: z.number(),
    fiiNetBuyCr: z.number().nullable().optional(),
    diiNetBuyCr: z.number().nullable().optional(),
  }),
});

export const SectorSummarySchema = z.object({
  sector: z.string(),
  slug: z.string().optional(),
  company_count: z.union([z.number(), z.string()]),
  avg_pe: numStr,
  avg_roce: numStr,
});

export const DirectoryCompanySchema = z.object({
  company_id: z.number().optional(),
  symbol: z.string(),
  name: z.string(),
  sector: z.string(),
  current_price: numStr,
  market_cap: numStr,
  pe_ratio: numStr,
  roce: numStr,
  roe: numStr,
  debt_to_equity: numStr,
});

export const DirectoryResponseSchema = z.object({
  page: z.number(),
  limit: z.number(),
  total: z.number(),
  totalPages: z.number(),
  companies: z.array(DirectoryCompanySchema),
});

export const FeedItemSchema = z.object({
  id: z.number().optional(),
  symbol: z.string(),
  category: z.string().optional(),
  title: z.string(),
  date: z.string(),
  url: z.string().optional(),
});

export const BulkDealSchema = z.object({
  symbol: z.string(),
  deal_date: z.string(),
  client_name: z.string(),
  deal_type: z.string(),
  quantity: numStr,
  trade_price: numStr,
  value_cr: numStr,
});

export const CompanyDetailResponseSchema = z.object({
  company: z.object({
    id: z.number(),
    symbol: z.string(),
    name: z.string(),
    isin: z.string().nullable().optional(),
    nse_symbol: z.string().nullable().optional(),
    bse_code: z.string().nullable().optional(),
    sector: z.string(),
    industry: z.string().nullable().optional(),
    website: z.string().nullable().optional(),
    about: z.string().nullable().optional(),
    current_price: numStr,
    high_52w: numStr,
    low_52w: numStr,
    market_cap: numStr,
    face_value: numStr,
    shares_outstanding: numStr,
    data_source: z.string().nullable().optional(),
    as_of: z.string().nullable().optional(),
  }),
  sectorProfile: z.object({
    isFinancialSector: z.boolean(),
    lenderNote: z.string().nullable().optional(),
  }).optional(),
  ttmRatios: z.record(z.string(), z.any()).optional().default({}),
  annualStatements: z.array(z.record(z.string(), z.any())).default([]),
  quarterlyStatements: z.array(z.record(z.string(), z.any())).default([]),
  cashFlowPeriods: z.array(z.object({
    period_start: z.string(),
    period_end: z.string(),
    cf_operating: z.string().nullable(),
    cf_investing: z.string().nullable(),
    cf_financing: z.string().nullable(),
    cf_net: z.string().nullable(),
    reporting_standard: z.string(),
    source_url: z.string().url(),
  })).default([]),
  shareholding: z.array(z.record(z.string(), z.any())).default([]),
  corporateActions: z.array(z.record(z.string(), z.any())).optional().default([]),
  documents: z.array(z.record(z.string(), z.any())).default([]),
  peers: z.array(z.record(z.string(), z.any())).default([]),
  prosAndCons: z.object({
    pros: z.array(z.string()).default([]),
    cons: z.array(z.string()).default([]),
  }).optional(),
  priceHistory: z.array(z.object({
    date: z.string(),
    open: numStr,
    high: numStr,
    low: numStr,
    close: numStr,
    volume: numStr,
    delivery_volume: numStr,
    delivery_percentage: numStr,
    pe_ratio: numStr,
  })).default([]),
  forensicScorecard: z.record(z.string(), z.any()).optional(),
  reverseDcf: z.record(z.string(), z.any()).optional(),
  analystConsensus: z.record(z.string(), z.any()).nullable().optional(),
  creditRatings: z.array(z.record(z.string(), z.any())).optional().default([]),
  technicals: z.record(z.string(), z.any()).optional(),
  scorecard: z.record(z.string(), z.any()).optional(),
  growth: z.record(z.string(), z.any()).optional(),
  coverageStatus: z.string().optional(),
  coverageReason: z.string().optional(),
});

export const SavedScreenSchema = z.object({
  id: z.number(),
  name: z.string(),
  description: z.string().nullable().optional(),
  formula: z.string(),
});

export const ScreenerQueryResponseSchema = z.object({
  count: z.number().optional(),
  total: z.number().optional(),
  excludedCount: z.number().optional(),
  universeTotal: z.number().int().nonnegative().optional(),
  results: z.array(z.record(z.string(), z.any())),
});
