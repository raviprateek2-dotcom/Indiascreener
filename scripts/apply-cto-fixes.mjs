import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(path.resolve("package.json"));
require("dotenv").config();
require("dotenv").config({ path: ".env.local", override: true });
const pg = require("pg");

const pool = new pg.Pool({
  connectionString:
    process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL,
});

// 1. Sub-industry cleanup for Financial Services (so banks compare with banks, insurers with insurers, NBFCs with NBFCs)
const psuBanks = [
  "SBIN",
  "PNB",
  "BANKBARODA",
  "CANBK",
  "UNIONBANK",
  "INDIANB",
  "BANKINDIA",
  "MAHABANK",
  "CENTRALBK",
  "UCOBANK",
  "IOB",
  "J&KBANK",
  "PSB",
];
const pvtBanks = [
  "HDFCBANK",
  "ICICIBANK",
  "AXISBANK",
  "KOTAKBANK",
  "INDUSINDBK",
  "IDFCFIRSTB",
  "FEDERALBNK",
  "YESBANK",
  "RBLBANK",
  "BANDHANBNK",
  "AUBANK",
  "KARURVYSYA",
  "CUB",
  "SOUTHBANK",
  "DCBBANK",
  "CSBBANK",
  "KTKBANK",
];
const insurers = [
  "LICI",
  "SBILIFE",
  "HDFCLIFE",
  "ICICIPRULI",
  "ICICIGI",
  "STARHEALTH",
  "NIACL",
  "GICRE",
  "GODIGIT",
];
const nbfcs = [
  "BAJFINANCE",
  "BAJAJFINSV",
  "JIOFIN",
  "SHRIRAMFIN",
  "CHOLAFIN",
  "MUTHOOTFIN",
  "PFC",
  "RECLTD",
  "IRFC",
  "HUDCO",
  "LICHSGFIN",
  "M&MFIN",
  "ABCAPITAL",
  "LTF",
  "SUNDARMFIN",
  "POONAWALLA",
  "MANAPPURAM",
  "IIFL",
  "PNBHOUSING",
  "AAVAS",
  "APTUS",
  "HOMEFIRST",
  "CREDITACC",
  "SBFC",
  "FIVESTAR",
];

await pool.query(
  `UPDATE companies SET industry = 'Public Sector Bank' WHERE symbol = ANY($1::text[])`,
  [psuBanks],
);
await pool.query(
  `UPDATE companies SET industry = 'Private Sector Bank' WHERE symbol = ANY($1::text[])`,
  [pvtBanks],
);
await pool.query(
  `UPDATE companies SET industry = 'Insurance' WHERE symbol = ANY($1::text[])`,
  [insurers],
);
await pool.query(
  `UPDATE companies SET industry = 'Non-Banking Financial Company (NBFC)' WHERE symbol = ANY($1::text[])`,
  [nbfcs],
);
console.log("1. Financial Services sub-industries updated.");

// 2. Website backfill for top NSE bellwethers so company logos render cleanly
const websites = {
  PNB: "https://www.pnbindia.in",
  BANKBARODA: "https://www.bankofbaroda.in",
  CANBK: "https://www.canarabank.com",
  UNIONBANK: "https://www.unionbankofindia.co.in",
  INDUSINDBK: "https://www.indusind.com",
  IDFCFIRSTB: "https://www.idfcfirstbank.com",
  FEDERALBNK: "https://www.federalbank.co.in",
  YESBANK: "https://www.yesbank.in",
  BAJFINANCE: "https://www.bajajfinserv.in",
  BAJAJFINSV: "https://www.bajajfinserv.in",
  JIOFIN: "https://www.jfs.in",
  LICI: "https://www.licindia.in",
  SBILIFE: "https://www.sbilife.co.in",
  HDFCLIFE: "https://www.hdfclife.com",
  SHRIRAMFIN: "https://www.shriramfinance.in",
  TRENT: "https://www.trentlimited.com",
  TITAN: "https://www.titancompany.in",
  LT: "https://www.larsentoubro.com",
  MARUTI: "https://www.marutisuzuki.com",
  "M&M": "https://www.mahindra.com",
  SUNPHARMA: "https://www.sunpharma.com",
  CIPLA: "https://www.cipla.com",
  DRREDDY: "https://www.drreddys.com",
  HAL: "https://hal-india.co.in",
  BEL: "https://bel-india.in",
  NTPC: "https://www.ntpc.co.in",
  ONGC: "https://www.ongcindia.com",
  POWERGRID: "https://www.powergrid.in",
  COALINDIA: "https://www.coalindia.in",
  JSWSTEEL: "https://www.jsw.in",
  TATASTEEL: "https://www.tatasteel.com",
  HINDALCO: "https://www.hindalco.com",
  ADANIPORTS: "https://www.adaniports.com",
  ADANIENT: "https://www.adani.com",
  ASIANPAINT: "https://www.asianpaints.com",
  DMART: "https://www.dmartindia.com",
  ZOMATO: "https://www.eternal.com",
  VEDL: "https://www.vedantalimited.com",
  ITC: "https://www.itcportal.com",
  ULTRACEMCO: "https://www.ultratechcement.com",
  HCLTECH: "https://www.hcltech.com",
  WIPRO: "https://www.wipro.com",
  TECHM: "https://www.techmahindra.com",
  DLF: "https://www.dlf.in",
  INDIGO: "https://www.goindigo.in",
  EICHERMOT: "https://www.eicher.in",
  "BAJAJ-AUTO": "https://www.bajajauto.com",
  HEROMOTOCO: "https://www.heromotocorp.com",
  DIVISLAB: "https://www.divislabs.com",
  NESTLEIND: "https://www.nestle.in",
  BRITANNIA: "https://www.britannia.co.in",
  GRASIM: "https://www.grasim.com",
  PIDILITIND: "https://www.pidilite.com",
  HAVELLS: "https://www.havells.com",
  SIEMENS: "https://www.siemens.com",
  ABB: "https://global.abb",
  TATAPOWER: "https://www.tatapower.com",
  IOC: "https://iocl.com",
  BPCL: "https://www.bharatpetroleum.in",
  GAIL: "https://gailonline.com",
  BHARTIARTL: "https://www.airtel.in",
  HINDUNILVR: "https://www.hul.co.in",
};

for (const [sym, url] of Object.entries(websites)) {
  await pool.query(
    `UPDATE companies SET website = $2 WHERE symbol = $1 AND (website IS NULL OR website = '')`,
    [sym, url],
  );
}
console.log(
  `2. Backfilled websites for ${Object.keys(websites).length} bellwether symbols.`,
);

// 3. Recreate mv_company_ttm_ratios with real dividend_yield calculation
const schemaSql = fs.readFileSync("src/screener/db/schema.sql", "utf8");
const mvStart = schemaSql.indexOf(
  "CREATE MATERIALIZED VIEW IF NOT EXISTS mv_company_ttm_ratios",
);
const mvSql = schemaSql.slice(mvStart);
await pool.query(
  `DROP MATERIALIZED VIEW IF EXISTS mv_company_ttm_ratios CASCADE`,
);
await pool.query(mvSql);

const divCount = await pool.query(
  `SELECT COUNT(*)::int AS cnt FROM mv_company_ttm_ratios WHERE dividend_yield > 1`,
);
console.log(
  "3. Recreated mv_company_ttm_ratios! Companies with dividend_yield > 1%:",
  divCount.rows[0].cnt,
);

await pool.end();
