import { z } from "zod";

export const ArchetypeSchema = z.enum([
  "NON_FINANCIAL_OPERATING",
  "FINANCIAL_LENDER",
]);
export type CompanyArchetype = z.infer<typeof ArchetypeSchema>;

export const AccountingBasisSchema = z.enum(["CONSOLIDATED", "STANDALONE"]);
export const FiscalBasisSchema = z.enum(["FY", "TTM", "QTR", "MULTI_YEAR"]);

export const CaseStudyMetricSchema = z.object({
  label: z.string().min(1),
  value: z.union([z.number(), z.string(), z.null()]),
  unit: z.string().min(1),
  asOfDate: z.string().nullable(),
  accountingBasis: AccountingBasisSchema,
  fiscalBasis: FiscalBasisSchema,
  source: z.string().min(1),
  tooltip: z.string().nullable().optional(),
});
export type CaseStudyMetric = z.infer<typeof CaseStudyMetricSchema>;

export const CaseStudyFigureSchema = z.discriminatedUnion("kind", [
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

export const CaseStudyBlockSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().min(1),
  bullets: z.array(z.string().min(1)).min(1).max(6),
  metrics: z.array(CaseStudyMetricSchema).min(1).max(6),
  figures: z.array(CaseStudyFigureSchema).max(4).optional(),
  sources: z
    .array(
      z.object({
        title: z.string().min(1),
        url: z.string().url().startsWith("https://"),
      }),
    )
    .max(6)
    .optional(),
});

export const CaseStudyContentSchema = z.object({
  analysisVersion: z.literal(2).optional(),
  briefingThrough: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  executiveSnapshot: z.array(CaseStudyMetricSchema).length(3),
  blocks: z.object({
    coreThesis: CaseStudyBlockSchema,
    valueChain: CaseStudyBlockSchema,
    unitEconomics: CaseStudyBlockSchema,
    cashEngine: CaseStudyBlockSchema,
    competitiveMoat: CaseStudyBlockSchema,
    thesisBreakers: CaseStudyBlockSchema,
  }),
  disclaimer: z.string().min(1),
});
export type CaseStudyContent = z.infer<typeof CaseStudyContentSchema>;

export const CompanyCaseStudyRecordSchema = z.object({
  symbol: z.string().min(1),
  companyName: z.string().min(1),
  sector: z.string(),
  industry: z.string(),
  archetype: ArchetypeSchema,
  status: z.enum(["DRAFT", "PUBLISHED"]),
  asOfDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  accountingBasis: AccountingBasisSchema,
  fiscalBasis: FiscalBasisSchema,
  source: z.string().min(1),
  content: CaseStudyContentSchema,
  generatedAt: z.string(),
  updatedAt: z.string(),
});
export type CompanyCaseStudyRecord = z.infer<
  typeof CompanyCaseStudyRecordSchema
>;

export type IssuerResearch = {
  period?: string;
  briefingThrough?: string;
  flowDetails?: [string, string, string, string];
  source: { title: string; url: string };
  supporting?: { title: string; url: string };
  thesis: string;
  customers: string;
  revenue: string[];
  operations: [string, string, string, string];
  challenge: string[];
  cash: string;
  advantage: string;
  lessons: string[];
  figures: CaseStudyFigure[];
};
