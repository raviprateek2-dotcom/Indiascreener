#!/usr/bin/env node
import "dotenv/config";
import { Pool } from "pg";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function fetchWikidataWebsite(symbol, name) {
  const query = encodeURIComponent(
    name.replace(/\b(Ltd|Limited|India|Industries)\b/gi, "").trim() || symbol,
  );
  const searchRes = await fetch(
    `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${query}&language=en&format=json&limit=3`,
    {
      headers: {
        "User-Agent": "IndiScreenerBot/1.0 (contact@indiscreener.in)",
      },
    },
  );
  if (!searchRes.ok) return null;
  const searchJson = await searchRes.json();
  for (const item of searchJson.search || []) {
    const desc = String(item.description || "").toLowerCase();
    if (
      !/(company|bank|corporation|enterprise|conglomerate|manufacturer|limited|indian)/i.test(
        desc,
      )
    )
      continue;
    const entityRes = await fetch(
      `https://www.wikidata.org/wiki/Special:EntityData/${item.id}.json`,
      {
        headers: {
          "User-Agent": "IndiScreenerBot/1.0 (contact@indiscreener.in)",
        },
      },
    );
    if (!entityRes.ok) continue;
    const entityJson = await entityRes.json();
    const claims = entityJson.entities?.[item.id]?.claims;
    const url = claims?.P856?.[0]?.mainsnak?.datavalue?.value;
    if (typeof url === "string" && url.startsWith("http")) {
      return url;
    }
  }
  return null;
}

async function main() {
  const limit = Math.min(
    200,
    Math.max(10, parseInt(process.argv[2] || "50", 10)),
  );
  const { rows } = await pool.query(
    `SELECT id, symbol, name
     FROM companies
     WHERE (website IS NULL OR website = '')
       AND market_cap > 0
     ORDER BY market_cap DESC NULLS LAST
     LIMIT $1`,
    [limit],
  );
  console.log(`Enriching websites for top ${rows.length} missing companies...`);
  let updated = 0;
  for (const row of rows) {
    try {
      const site = await fetchWikidataWebsite(row.symbol, row.name);
      if (site) {
        await pool.query(`UPDATE companies SET website = $1 WHERE id = $2`, [
          site,
          row.id,
        ]);
        updated++;
        console.log(`+ ${row.symbol} -> ${site}`);
      }
    } catch {
      // ignore transient network errors
    }
  }
  console.log(`Done. Updated ${updated}/${rows.length} websites.`);
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
