// Bundle-size budget gate (design-quality Phase 0.4).
//
// Measures the built client JS/CSS in `.next/static` against a committed
// budget and exits non-zero when exceeded, so a PR can't silently balloon the
// bundle. Sizes are uncompressed on-disk KB (a stable, tool-free proxy; gzip is
// ~30-40% of these). Run AFTER a production build:
//   NODE_ENV=production npm run build && node scripts/check-bundle-budget.mjs
//
// Baseline captured 2026-08-29 from the real NODE_ENV=production build:
//   total client JS ~3072 KB (85 chunks) · largest chunk 457 KB · CSS 92 KB.
// Budgets sit ~12-15% above baseline: growth beyond that must be justified by
// raising the budget in the same PR (a visible, reviewed decision).
import { readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

const BUDGET_KB = { totalJs: 3450, largestChunk: 520, totalCss: 130 };

const CHUNK_DIR = ".next/static/chunks";
const CSS_DIR = ".next/static/css";

if (!existsSync(CHUNK_DIR)) {
  console.error(
    `✖ ${CHUNK_DIR} not found — run a production build first ` +
      `(NODE_ENV=production npm run build).`,
  );
  process.exit(1);
}

function filesRecursive(dir, ext) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...filesRecursive(p, ext));
    else if (entry.name.endsWith(ext)) out.push(p);
  }
  return out;
}

const kb = (bytes) => bytes / 1024;

const jsFiles = filesRecursive(CHUNK_DIR, ".js");
const totalJs = jsFiles.reduce((n, f) => n + statSync(f).size, 0);
const largest = jsFiles.reduce(
  (max, f) => {
    const s = statSync(f).size;
    return s > max.size ? { file: f, size: s } : max;
  },
  { file: "", size: 0 },
);
const totalCss = existsSync(CSS_DIR)
  ? filesRecursive(CSS_DIR, ".css").reduce((n, f) => n + statSync(f).size, 0)
  : 0;

const checks = [
  ["total client JS", kb(totalJs), BUDGET_KB.totalJs],
  ["largest chunk", kb(largest.size), BUDGET_KB.largestChunk],
  ["total CSS", kb(totalCss), BUDGET_KB.totalCss],
];

let failed = false;
console.log("Bundle budget check (uncompressed KB):");
for (const [label, actual, budget] of checks) {
  const over = actual > budget;
  failed = failed || over;
  const mark = over ? "\x1b[31m✖\x1b[0m" : "\x1b[32m✓\x1b[0m";
  console.log(
    `  ${mark} ${label.padEnd(18)} ${actual.toFixed(0).padStart(5)} KB / ${budget} KB budget`,
  );
}
console.log(`  (largest chunk: ${largest.file.replace(CHUNK_DIR + "/", "")})`);

if (failed) {
  console.error(
    "\n✖ Bundle budget exceeded. Trim the bundle, or raise the budget in " +
      "scripts/check-bundle-budget.mjs in this PR with a note on why.",
  );
  process.exit(1);
}
console.log("\n✓ Within budget.");
