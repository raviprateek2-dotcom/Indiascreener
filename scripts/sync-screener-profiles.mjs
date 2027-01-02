import { readFileSync, writeFileSync } from "node:fs";

const canonical = new URL(
  "../src/screener/domain/screener4q.ts",
  import.meta.url,
);
const web = new URL("../apps/web/src/lib/screener4q.ts", import.meta.url);
const banner =
  "// Generated from src/screener/domain/screener4q.ts. Run npm run screener:sync-profiles.\n";
const expected =
  banner + readFileSync(canonical, "utf8").replace(/\r\n/g, "\n");
if (process.argv.includes("--check")) {
  if (readFileSync(web, "utf8").replace(/\r\n/g, "\n") !== expected) {
    console.error(
      "Web screener profiles are out of date. Run npm run screener:sync-profiles.",
    );
    process.exitCode = 1;
  }
} else {
  writeFileSync(web, expected);
}
