import { z } from "zod";

const numStr = z.union([z.number(), z.string()]).nullable().optional();

const CaseStudyMetricSchema = z.object({
  label: z.string(),
  value: z.union([z.number(), z.string()]).nullable(),
  unit: z.string(),
  asOfDate: z.string().nullable(),
  accountingBasis: z.enum(["CONSOLIDATED", "STANDALONE"]),
  fiscalBasis: z.enum(["FY", "TTM", "QTR", "MULTI_YEAR"]),
  source: z.string(),
  tooltip: z.string().nullable().optional(),
});

const CaseStudyFigureSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("flow"),
    title: z.string().min(1),
    note: z.string().min(1),
    entries: z
      .array(z.object({ label: z.string().min(1), detail: z.string().min(1) }))
      .min(2)
      .max(8),
  }),
  z.object({
    kind: z.literal("bars"),
    title: z.string().min(1),
    note: z.string().min(1),
    unit: z.enum(["INR_CR", "%"]),
    entries: z
      .array(
        z.object({
          label: z.string().min(1),
          value: z.number().finite().nonnegative(),
          detail: z.string().min(1).optional(),
        }),
      )
      .min(2)
      .max(8),
  }),
]);

export type CaseStudyFigure = z.infer<typeof CaseStudyFigureSchema>;

const CaseStudyBlockSchema = z.object({
  id: z.string(),
  title: z.string(),
  summary: z.string(),
  bullets: z.array(z.string()),
  metrics: z.array(CaseStudyMetricSchema),
  figures: z.array(CaseStudyFigureSchema).max(4).optional(),
  sources: z
    .array(
      z.object({
        title: z.string(),
        url: z.string().url().startsWith("https://"),
      }),
    )
    .optional(),
});

const CaseStudySchema = z.object({
  symbol: z.string(),
  companyName: z.string(),
  asOfDate: z.string(),
  accountingBasis: z.enum(["CONSOLIDATED", "STANDALONE"]),
  source: z.string(),
  content: z.object({
    analysisVersion: z.literal(2).optional(),
    briefingThrough: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    executiveSnapshot: z.array(CaseStudyMetricSchema),
    blocks: z.object({
      coreThesis: CaseStudyBlockSchema,
      valueChain: CaseStudyBlockSchema,
      unitEconomics: CaseStudyBlockSchema,
      cashEngine: CaseStudyBlockSchema,
      competitiveMoat: CaseStudyBlockSchema,
      thesisBreakers: CaseStudyBlockSchema,
    }),
    disclaimer: z.string(),
  }),
});

export type CaseStudyMetric = z.infer<typeof CaseStudyMetricSchema>;

export const CompanyCaseStudyResponseSchema = z.discriminatedUnion(
  "published",
  [
    z.object({ published: z.literal(true), caseStudy: CaseStudySchema }),
    z.object({ published: z.literal(false), caseStudy: z.null() }),
  ],
);

export const DatasetEntrySchema = z.object({
  source: z.string(),
  as_of: z.string().nullable(),
  last_updated: z.string().nullable().optional(),
  status: z.string(),
  row_count: z.number().nullable(),
});

export const RichDatasetSchema = z.object({
  key: z.string(),
  label: z.string(),
  category: z.string(),
  critical: z.boolean(),
  cadence: z.string(),
  source: z.string(),
  asOfDate: z.string().nullable(),
  ingestedAt: z.string().nullable(),
  freshness: z.string(),
  freshnessReason: z.string(),
  coverage: z.object({
    numerator: z.number().nullable(),
    denominator: z.number().nullable(),
    percent: z.number().nullable(),
    scope: z.string(),
    definition: z.string(),
    asOfDate: z.string().nullable(),
    state: z.string(),
  }),
  rowCount: z.number().nullable(),
  queryFailed: z.boolean(),
  href: z.string(),
});

export const StatusResponseSchema = z.object({
  generated_at: z.string(),
  data_as_of: z.string().nullable().optional(),
  overall_status: z.string(),
  dimensions: z
    .object({
      freshness: z.string(),
      coverage: z.string(),
      jobs: z.string(),
    })
    .optional(),
  monitoringStartedAt: z.string().nullable().optional(),
  needsAttention: z
    .array(
      z.object({
        id: z.string(),
        datasetKey: z.string(),
        dimension: z.string(),
        severity: z.string(),
        title: z.string(),
        asOfDate: z.string().nullable(),
        impact: z.string(),
        actionLabel: z.string(),
        actionHref: z.string(),
      }),
    )
    .optional(),
  datasetsList: z.array(RichDatasetSchema).optional(),
  jobs: z
    .array(
      z.object({
        name: z.string(),
        label: z.string(),
        cron: z.string(),
        timeIst: z.string(),
        fn: z.string(),
        scope: z.string(),
        nextExpectedRunAt: z.string(),
        lastObservedRun: z
          .object({
            executionId: z.string(),
            triggerType: z.string(),
            scheduledFor: z.string(),
            startedAt: z.string(),
            finishedAt: z.string().nullable(),
            durationMs: z.number().nullable(),
            outcome: z.string(),
            summary: z.string().nullable(),
            feedOutcomes: z.record(z.string(), z.string()),
          })
          .nullable(),
        lastSuccessAt: z.string().nullable(),
        missedRunDetected: z.boolean(),
        missedRunAt: z.string().nullable().optional(),
        unfinishedRun: z.boolean().optional(),
        state: z.string(),
      }),
    )
    .optional(),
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
  indices: z.array(
    z.object({
      symbol: z.string(),
      name: z.string(),
      value: z.number(),
      change: z.number(),
      percentChange: z.number(),
      status: z.string(),
    }),
  ),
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
  roe_profit_basis: z.enum(["TTM", "ANNUAL"]).nullable().optional(),
  roe_profit_period_end: z.string().nullable().optional(),
  roe_equity_period_end: z.string().nullable().optional(),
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
  sectorProfile: z
    .object({
      isFinancialSector: z.boolean(),
      lenderNote: z.string().nullable().optional(),
    })
    .optional(),
  ttmRatios: z.record(z.string(), z.any()).optional().default({}),
  annualStatements: z.array(z.record(z.string(), z.any())).default([]),
  quarterlyStatements: z.array(z.record(z.string(), z.any())).default([]),
  cashFlowPeriods: z
    .array(
      z.object({
        period_start: z.string(),
        period_end: z.string(),
        cf_operating: z.string().nullable(),
        cf_investing: z.string().nullable(),
        cf_financing: z.string().nullable(),
        cf_net: z.string().nullable(),
        reporting_standard: z.string(),
        source_url: z.string().url(),
      }),
    )
    .default([]),
  shareholding: z
    .array(
      z
        .object({
          quarter_end: z.string(),
          public_holding: numStr,
          public_total_holding: numStr,
          public_non_institutional_holding: numStr,
          promoter_holding: numStr,
          promoter_pledged: numStr,
          fii_holding: numStr,
          dii_holding: numStr,
          government_holding: numStr,
          public_ownership_conflict: z.boolean().optional(),
          ownership_evidence: z
            .record(
              z.string(),
              z
                .object({
                  holding_percent: z.union([z.number(), z.string()]),
                  period_end: z.string(),
                  security_isin: z.string().min(1),
                  source: z.enum([
                    "NSE_SHP_MASTER",
                    "ISSUER_SHP_XBRL",
                    "NSE_SHP_XBRL",
                  ]),
                  source_url: z.string().url(),
                  source_sha256: z.string().regex(/^[a-f0-9]{64}$/),
                  digest_kind: z.enum([
                    "SERIALIZED_SOURCE_ROW",
                    "ORIGINAL_DOCUMENT",
                  ]),
                })
                .passthrough(),
            )
            .optional(),
          legacy_reported: z
            .object({ basis: z.literal("UNVERIFIED_LEGACY") })
            .passthrough()
            .optional(),
        })
        .passthrough(),
    )
    .default([]),
  corporateActions: z
    .array(z.record(z.string(), z.any()))
    .optional()
    .default([]),
  documents: z.array(z.record(z.string(), z.any())).default([]),
  peers: z.array(z.record(z.string(), z.any())).default([]),
  prosAndCons: z
    .object({
      pros: z.array(z.string()).default([]),
      cons: z.array(z.string()).default([]),
    })
    .optional(),
  priceHistory: z
    .array(
      z.object({
        date: z.string(),
        open: numStr,
        high: numStr,
        low: numStr,
        close: numStr,
        volume: numStr,
        delivery_volume: numStr,
        delivery_percentage: numStr,
        pe_ratio: numStr,
      }),
    )
    .default([]),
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
