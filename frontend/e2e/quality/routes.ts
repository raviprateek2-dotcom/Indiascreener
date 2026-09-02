// Backend-independent routes for the automated design-quality gate
// (visual regression + axe). These render deterministically without live
// IndianAPI data — forms, static marketing/legal content, and client-side
// calculators — so their snapshots and a11y results are stable in CI, where
// no seeded market data exists (the ingest pipeline is background-job-only and
// cannot run in CI). Data-dense product routes (screener, stock dossier, …)
// are covered by the manual campaign + mocked-data unit tests instead; see
// docs/DESIGN_QUALITY_PLAN.md.
export const STABLE_ROUTES: { path: string; name: string }[] = [
  { path: "/login", name: "login" },
  { path: "/signup", name: "signup" },
  { path: "/pricing", name: "pricing" },
  { path: "/about", name: "about" },
  { path: "/contact", name: "contact" },
  { path: "/calculator", name: "calculator" },
  { path: "/calculators/sip", name: "calculators-sip" },
  { path: "/digest/weekly-prep", name: "digest-weekly-prep" },
  { path: "/terms", name: "terms" },
  { path: "/privacy", name: "privacy" },
  { path: "/refund", name: "refund" },
];

