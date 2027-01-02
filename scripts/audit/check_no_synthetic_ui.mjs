import fs from "node:fs";
import path from "node:path";

const TARGET_DIRS = [
  "apps/web/src",
  "src/screener/client",
  "src/screener/analytics",
];
const FORBIDDEN = [
  { name: "Math.random", rx: /Math\.random\s*\(/ },
  { name: "faker", rx: /\bfaker\b/i },
  { name: "SYNTHETIC_UNIVERSE", rx: /SYNTHETIC_UNIVERSE/ },
  {
    name: "generic_pros_fallback",
    rx: /Company has steady operational history/,
  },
];

const violations = [];

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".next") continue;
      walk(full);
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
      const text = fs.readFileSync(full, "utf8");
      for (const rule of FORBIDDEN) {
        if (rule.rx.test(text)) {
          violations.push(
            `${path.relative(process.cwd(), full)}: matched ${rule.name}`,
          );
        }
      }
    }
  }
}

TARGET_DIRS.forEach((d) => walk(path.resolve(process.cwd(), d)));

if (violations.length > 0) {
  console.error("Synthetic/mock guard failed:\n" + violations.join("\n"));
  process.exit(1);
}
console.log(
  "CI guard passed: 0 synthetic/mock patterns in UI & analytics layers.",
);
