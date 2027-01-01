import { boundedFetch } from "./boundedFetch.js";
import { pool } from "../db/pool.js";

const RSS_FEEDS = [
  "https://news.google.com/rss/search?q=NSE+OR+BSE+quarterly+results+OR+dividend+India&hl=en-IN&gl=IN&ceid=IN:en",
  "https://economictimes.indiatimes.com/markets/stocks/rssfeeds/2146842.cms",
];

function decodeXml(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function classifyNewsCategory(
  title: string,
): "EARNINGS" | "CORPORATE_ACTION" | "MARKET" {
  if (
    /q[1-4]|quarter|profit|revenue|ebitda|results|margin|earnings/i.test(title)
  )
    return "EARNINGS";
  if (
    /dividend|split|bonus|buyback|agm|board\s*meeting|ipo|merger|acquisition/i.test(
      title,
    )
  )
    return "CORPORATE_ACTION";
  return "MARKET";
}

export async function syncDailyMarketNews(): Promise<{
  inserted: number;
  failedFeeds: number;
}> {
  const companiesRes = await pool.query<{ id: number; symbol: string }>(
    `SELECT id, symbol FROM companies WHERE market_cap > 5000 ORDER BY market_cap DESC NULLS LAST LIMIT 400`,
  );
  const symbolMap = new Map<string, number>();
  for (const r of companiesRes.rows) {
    symbolMap.set(r.symbol.toUpperCase(), r.id);
  }

  let inserted = 0;
  let failedFeeds = 0;
  for (const feedUrl of RSS_FEEDS) {
    try {
      const res = await boundedFetch(feedUrl, {
        headers: { "User-Agent": "IndiScreenerBot/1.0" },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        failedFeeds++;
        continue;
      }
      const xml = await res.text();
      // A 200 HTML error or challenge page is not a successful empty RSS feed.
      if (
        !/<rss(?:\s|>)/i.test(xml) ||
        !/<channel(?:\s|>)/i.test(xml) ||
        !/<\/channel\s*>/i.test(xml) ||
        !/<\/rss\s*>/i.test(xml)
      ) {
        failedFeeds++;
        continue;
      }
      const items = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
      let invalidItem = false;
      for (const item of items.slice(0, 25)) {
        const titleRaw = item.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || "";
        const linkRaw = item.match(/<link>([\s\S]*?)<\/link>/i)?.[1] || "";
        const pubRaw = item.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] || "";
        const sourceRaw =
          item.match(/<source[^>]*>([\s\S]*?)<\/source>/i)?.[1] ||
          "Market Wire";
        const title = decodeXml(titleRaw).slice(0, 280);
        const url = decodeXml(linkRaw).slice(0, 500);
        const publishedAt = new Date(pubRaw);
        if (
          !title ||
          !/^https?:\/\//i.test(url) ||
          !Number.isFinite(publishedAt.getTime())
        ) {
          invalidItem = true;
          continue;
        }
        const category = classifyNewsCategory(title);

        let matchedSymbol: string | null = null;
        let matchedCompanyId: number | null = null;
        for (const [sym, id] of symbolMap.entries()) {
          if (
            sym.length >= 3 &&
            new RegExp(`\\b${sym.replace(/[^A-Z0-9]/g, "")}\\b`, "i").test(
              title,
            )
          ) {
            matchedSymbol = sym;
            matchedCompanyId = id;
            break;
          }
        }

        const ins = await pool.query(
          `INSERT INTO market_news (company_id, symbol, category, title, source_name, published_at, url)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (url) DO NOTHING
           RETURNING id`,
          [
            matchedCompanyId,
            matchedSymbol,
            category,
            title,
            decodeXml(sourceRaw).slice(0, 80),
            publishedAt.toISOString(),
            url,
          ],
        );
        if (ins.rows.length > 0) inserted++;
      }
      if (invalidItem) failedFeeds++;
    } catch {
      failedFeeds++;
    }
  }
  return { inserted, failedFeeds };
}
