import { api } from "../../apps/web/src/lib/api.js";

const origin = process.env.INDISCREENER_API_ORIGIN;
if (!origin)
  throw new Error("Set INDISCREENER_API_ORIGIN to the isolated API origin.");
const url = new URL(origin);
if (
  url.protocol !== "http:" ||
  !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
  url.username ||
  url.password ||
  url.pathname !== "/"
) {
  throw new Error(
    "Contract check is restricted to a loopback API (never production).",
  );
}

// These methods deserialize the actual HTTP payload with the same Zod schemas
// used by the web frontend. Only names/durations are logged, not financial data.
const cases: Array<[string, () => Promise<unknown>]> = [
  ["status", api.getStatus],
  ["status inventory", api.getStatusInventory],
  ["company search", () => api.searchCompanies("Tata")],
  ["market overview", api.getMarketOverview],
  ["sector directory", api.getSectors],
  [
    "company directory",
    () => api.getDirectory(new URLSearchParams({ page: "1", limit: "10" })),
  ],
  ["company consolidated", () => api.getCompany("TCS", "consolidated")],
  ["company standalone", () => api.getCompany("TCS", "standalone")],
  ["case study", () => api.getCaseStudy("TCS")],
  ["feed", () => api.getFeed(6)],
  ["bulk deals", api.getBulkDeals],
  ["prebuilt screens", api.getSavedScreens],
  [
    "run screen",
    () => api.runScreenQuery("ROCE > 20 AND Debt to equity < 0.5"),
  ],
];

let failures = 0;
for (const [name, check] of cases) {
  const start = performance.now();
  try {
    await check();
    console.log(`PASS ${name} (${Math.round(performance.now() - start)} ms)`);
  } catch (error) {
    failures++;
    console.error(
      `FAIL ${name}: ${error instanceof Error ? error.message : "Unknown error"}`,
    );
  }
}
console.log(
  `${cases.length - failures}/${cases.length} local serialized API contract checks passed`,
);
if (failures) process.exitCode = 1;
