#!/usr/bin/env node
const BASE = (
  process.argv[2] ||
  process.env.NEXT_PUBLIC_SITE_URL ||
  "https://indiscreener.vercel.app"
).replace(/\/$/, "");

const CHECKS = [
  { path: "/", expectStatus: 200 },
  { path: "/markets", expectStatus: 200 },
  { path: "/sectors/financial-services", expectStatus: 200 },
  { path: "/screens", expectStatus: 200 },
  { path: "/company/SBIN", expectStatus: 200 },
  { path: "/compare", expectStatus: 200 },
  { path: "/community", expectStatus: 200 },
  { path: "/community/moderation", expectStatus: 200 },
  { path: "/account", expectStatus: 200 },
  { path: "/pricing", expectStatus: 200 },
  { path: "/api/v1/billing/config", expectStatus: 200 },
  { path: "/api/v1/export/company-excel/SBIN", expectStatus: 200 },
  { path: "/company/SBIN/opengraph-image", expectStatus: 200 },
  {
    path: "/api/v1/companies/sectors/financial-services?page=2&limit=50",
    expectStatus: 200,
  },
];

async function main() {
  let failed = 0;
  for (const c of CHECKS) {
    try {
      const res = await fetch(`${BASE}${c.path}`);
      const ok = res.status === c.expectStatus;
      console.log(`${ok ? "PASS" : "FAIL"} ${res.status} ${c.path}`);
      if (!ok) failed++;
    } catch (err) {
      console.error(`FAIL ERR ${c.path}:`, err.message);
      failed++;
    }
  }
  if (failed > 0) {
    console.error(`E2E smoke failed: ${failed} checks failed.`);
    process.exit(1);
  }
  console.log(`All ${CHECKS.length} E2E smoke checks passed for ${BASE}.`);
}

main();
