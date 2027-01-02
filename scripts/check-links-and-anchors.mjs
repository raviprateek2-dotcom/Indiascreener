#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const WEB_SRC = path.join(ROOT, "apps", "web", "src");

const VALID_COMPANY_HASHES = new Set([
  "overview",
  "peers",
  "score",
  "technicals",
  "growth",
  "insights",
  "forensics",
  "financials",
  "shareholding",
  "documents",
]);

function walkFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

const errors = [];
const files = walkFiles(WEB_SRC);

for (const file of files) {
  const rel = path.relative(ROOT, file).replace(/\\/g, "/");
  const content = fs.readFileSync(file, "utf8");
  const lines = content.split(/\r?\n/);

  lines.forEach((line, idx) => {
    const lineNo = idx + 1;
    // 1. Validate all /company/<SYMBOL>#<hash> links
    const companyHashRe =
      /\/company\/[^"'`\s#?]+(?:\?[^"'`\s#]*)?#([A-Za-z0-9_-]+)/g;
    let m;
    while ((m = companyHashRe.exec(line)) !== null) {
      const hash = m[1];
      if (!VALID_COMPANY_HASHES.has(hash)) {
        errors.push(
          `${rel}:${lineNo}: Invalid company section anchor "#${hash}" (valid: ${[...VALID_COMPANY_HASHES].join(", ")})`,
        );
      }
    }
  });
}

// 2. Check TOOLS in apps/web/src/app/page.tsx for duplicate href/toolHash
const homePath = path.join(WEB_SRC, "app", "page.tsx");
const homeContent = fs.readFileSync(homePath, "utf8");
const toolsBlock = homeContent.match(/const TOOLS[^=]*=\s*\[([\s\S]*?)\];/);
if (toolsBlock) {
  const seenTargets = new Map();
  const entryRe =
    /title:\s*'([^']+)'[\s\S]*?(?:href:\s*'([^']+)'|toolHash:\s*'([^']+)')/g;
  let m;
  while ((m = entryRe.exec(toolsBlock[1])) !== null) {
    const title = m[1];
    const target = m[2] ? `href:${m[2]}` : `toolHash:${m[3]}`;
    if (seenTargets.has(target)) {
      errors.push(
        `apps/web/src/app/page.tsx TOOLS: Duplicate target "${target}" on "${title}" and "${seenTargets.get(target)}"`,
      );
    } else {
      seenTargets.set(target, title);
    }
  }
}

// 3. Check MEGA_MENUS in apps/web/src/components/Shell.tsx for duplicate href/toolHash
const shellPath = path.join(WEB_SRC, "components", "Shell.tsx");
const shellContent = fs.readFileSync(shellPath, "utf8");
const megaBlock = shellContent.match(/const MEGA_MENUS\s*=\s*\[([\s\S]*?)\];/);
if (megaBlock) {
  const linksArrays = [...megaBlock[1].matchAll(/links:\s*\[([\s\S]*?)\]/g)];
  for (const arr of linksArrays) {
    const seenMega = new Map();
    const linkRe =
      /\{\s*label:\s*'([^']+)'[^}]*?(?:href:\s*'([^']+)'|toolHash:\s*'([^']+)')[^}]*\}/g;
    let m;
    while ((m = linkRe.exec(arr[1])) !== null) {
      const label = m[1];
      const target = m[2] ? `href:${m[2]}` : `toolHash:${m[3]}`;
      if (seenMega.has(target)) {
        errors.push(
          `apps/web/src/components/Shell.tsx MEGA_MENUS: Duplicate target "${target}" on "${label}" and "${seenMega.get(target)}"`,
        );
      } else {
        seenMega.set(target, label);
      }
    }
  }
}

if (errors.length > 0) {
  console.error("Link & Anchor Integrity Check FAILED:");
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(
  `Link & Anchor Integrity Check PASSED (${files.length} files scanned).`,
);
