#!/usr/bin/env node
import "dotenv/config";
import { Pool } from "pg";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

const SEED_THREADS = [
  {
    symbol: "SBIN",
    sector: "Financial Services",
    category: "VALUATION",
    upvotes: 42,
    title:
      "SBIN P/B vs. Sustainable ROE (~16%): Still Trading at Discount to Private Peers?",
    body: "With SBI delivering ~16% ROE and steady asset quality, its P/B multiple remains meaningfully below large private banks. Interested in community views on credit cost normalization over FY27.",
  },
  {
    symbol: "TCS",
    sector: "Information Technology",
    category: "EARNINGS",
    upvotes: 38,
    title:
      "TCS Operating Margin Resilience (24%+) Amid Muted US BFSI Discretionary Spend",
    body: "Subcontractor optimization and utilization held EBIT margins steady despite cautious US client budgets. How quickly do GenAI pilot deals convert into multi-year TCV?",
  },
  {
    symbol: "HDFCBANK",
    sector: "Financial Services",
    category: "THESIS",
    upvotes: 35,
    title:
      "HDFC Bank Post-Merger LDR Normalization & Deposit Mobilization Pace",
    body: "As HDFC Bank brings down its Loan-to-Deposit Ratio and replaces high-cost borrowings with retail CASA, NIM expansion could gradually return. Tracking quarterly deposit growth vs. credit growth.",
  },
  {
    symbol: "RELIANCE",
    sector: "Energy & Power",
    category: "THESIS",
    upvotes: 31,
    title:
      "Reliance Industries SOTP: Retail & Jio Digital Cash Flows Funding New Energy Capex",
    body: "Telecom tariff flow-through and Retail store productivity are lifting consolidated EBITDA while O2C remains cyclical. Key monitorable is ROIC on the Jamnagar Giga Complex.",
  },
  {
    symbol: "INFY",
    sector: "Information Technology",
    category: "EARNINGS",
    upvotes: 29,
    title: "Infosys Guidance Revisions & Large Deal Ramp-Up Margin Impact",
    body: "Large cost-takeout deals initially carry transition costs before margins normalize in year 2. Worth watching employee pyramid and utilization trends in recent XBRL quarters.",
  },
  {
    symbol: "LT",
    sector: "Infrastructure & Capital Goods",
    category: "THESIS",
    upvotes: 27,
    title:
      "L&T Order Book-to-Bill & Working Capital Discipline in Private Capex Cycle",
    body: "With a record domestic and Middle East order backlog, L&T’s Net Working Capital as % of sales has stayed tight. Key question is domestic election-year execution pacing.",
  },
  {
    symbol: "ITC",
    sector: "Consumer & Retail",
    category: "VALUATION",
    upvotes: 26,
    title: "ITC Hotels Demerger & FMCG Margin Trajectory Toward Double Digits",
    body: "ITC’s non-cigarette FMCG EBIT margins have steadily expanded over 5 years while Hotels demerger unlocks asset-light ROCE. Analyzing FCF dividend coverage.",
  },
  {
    symbol: "SUNPHARMA",
    sector: "Healthcare & Pharma",
    category: "THESIS",
    upvotes: 24,
    title: "Sun Pharma Specialty Portfolio Scaling Faster Than US Generics",
    body: "Ilumya, Cequa, and Winlevi now drive a meaningful share of global specialty revenue, insulating Sun from commodity generic price erosion.",
  },
  {
    symbol: "MARUTI",
    sector: "Automobile",
    category: "EARNINGS",
    upvotes: 23,
    title: "Maruti Suzuki SUV Mix Shift & CNG Margin Support vs. EV Capex",
    body: "Higher UV/SUV share lifted ASPs and gross margins even as entry-level hatchback volumes lagged. Monitoring Gujarat EV plant ramp-up.",
  },
  {
    symbol: "NTPC",
    sector: "Energy & Power",
    category: "VALUATION",
    upvotes: 22,
    title: "NTPC Green Energy Capex vs. 15.5% Regulated Thermal Equity Returns",
    body: "Regulated thermal cash flows fund NTPC’s aggressive renewable capacity additions without stretching parent leverage excessively.",
  },
  {
    symbol: "ICICIBANK",
    sector: "Financial Services",
    category: "EARNINGS",
    upvotes: 21,
    title:
      "ICICI Bank Core RoA Above 2.2%: How Sustainable Is Credit Cost Benign Cycle?",
    body: "Retail and SME underwriting discipline has kept GNPA/NNPA near multi-year lows. Watching unsecured personal loan growth moderation.",
  },
  {
    symbol: "ABB",
    sector: "Infrastructure & Capital Goods",
    category: "VALUATION",
    upvotes: 20,
    title:
      "ABB India Reverse DCF: What 10-Year FCF Growth Is Priced In at Current Multiples?",
    body: "Electrification and Motion tailwinds drove stellar ROCE (>30%), yet high P/E multiples leave narrow margin of safety if industrial capex slows.",
  },
  {
    symbol: "TRENT",
    sector: "Consumer & Retail",
    category: "THESIS",
    upvotes: 19,
    title: "Trent Zudio Store Economics & Negative Working Capital Compounding",
    body: "Rapid Zudio store rollouts with disciplined inventory turns created exceptional revenue CAGR. Key watchpoint is same-store sales growth (SSSG) normalization.",
  },
  {
    symbol: "TATAMOTORS",
    sector: "Automobile",
    category: "EARNINGS",
    upvotes: 18,
    title: "Tata Motors Demerger (CV vs. PV/JLR) & Net Debt Zero Milestone",
    body: "JLR free cash flow generation helped pare automotive debt ahead of schedule. Evaluating standalone CV cyclicality vs. domestic EV market share.",
  },
  {
    symbol: "BAJFINANCE",
    sector: "Financial Services",
    category: "VALUATION",
    upvotes: 17,
    title: "Bajaj Finance AUM Growth vs. NIM Compression & Credit Cost Trends",
    body: "Cross-sell franchise remains unmatched among NBFCs, though higher cost of funds and rural B2C delinquencies compressed NIM slightly.",
  },
  {
    symbol: "HCLTECH",
    sector: "Information Technology",
    category: "VALUATION",
    upvotes: 16,
    title: "HCLTech Dividend Yield & Engineering/Software Services Mix",
    body: "Strong FCF payout and ER&D exposure make HCLTech an interesting GARP comparison against TCS and Infosys.",
  },
  {
    symbol: "ONGC",
    sector: "Energy & Power",
    category: "VALUATION",
    upvotes: 15,
    title: "ONGC Dividend Yield Sustainability & KG-DWN-98/2 Production Ramp",
    body: "Low single-digit P/E reflects windfall tax and capex uncertainty, but domestic gas pricing reforms support baseline cash flows.",
  },
  {
    symbol: "AXISBANK",
    sector: "Financial Services",
    category: "EARNINGS",
    upvotes: 14,
    title: "Axis Bank Citibank India Wealth Integration & Deposit Growth Gap",
    body: "Premium wealth franchise synergy is visible in fee income, while deposit growth remains the key determinant of loan expansion.",
  },
  {
    symbol: "WIPRO",
    sector: "Information Technology",
    category: "QUESTION",
    upvotes: 13,
    title:
      "Wipro Turnaround Check: Are Consulting Bookings Translating Into Revenue Growth?",
    body: "Comparing Wipro’s 5Y Sales CAGR and OPM against Tier-1 peers—what operational KPIs would confirm a durable turnaround?",
  },
  {
    symbol: "COALINDIA",
    sector: "Metals & Mining",
    category: "VALUATION",
    upvotes: 13,
    title: "Coal India e-Auction Premiums & 5%+ Dividend Yield Cushion",
    body: "Steady FSA volume growth + cash-rich balance sheet continue to fund generous PSU dividends despite long-term energy transition debates.",
  },
  {
    symbol: "POWERGRID",
    sector: "Energy & Power",
    category: "THESIS",
    upvotes: 12,
    title:
      "Power Grid TBCB Transmission Pipeline & Regulated Asset Base Visibility",
    body: "Inter-state green energy corridor bids provide multi-year capex visibility with high dividend payout.",
  },
  {
    symbol: "TITAN",
    sector: "Consumer & Retail",
    category: "EARNINGS",
    upvotes: 12,
    title: "Titan Tanishq Gold Price Volatility vs. Studded Jewelry Margin Mix",
    body: "Customs duty cuts boosted retail jewelry demand, though studded ratio dips pressured near-term EBIT margin.",
  },
  {
    symbol: "ULTRACEMCO",
    sector: "Infrastructure & Capital Goods",
    category: "THESIS",
    upvotes: 11,
    title:
      "UltraTech Cement Capacity Consolidation & Per-Tonne EBITDA Resilience",
    body: "Inorganic acquisitions and green power mix keep UltraTech’s cost/tonne among the lowest in Indian cement.",
  },
  {
    symbol: "ASIANPAINT",
    sector: "Consumer & Retail",
    category: "QUESTION",
    upvotes: 11,
    title:
      "Asian Paints Competitive Intensity: Will Grasim Birla Opus Eroding OPM Persist?",
    body: "Analyzing Asian Paints’ 10-year gross margin band vs. elevated dealer rebates in FY25–FY26.",
  },
  {
    symbol: "BEL",
    sector: "Infrastructure & Capital Goods",
    category: "THESIS",
    upvotes: 10,
    title: "Bharat Electronics Indigenization Backlog & Zero-Debt Defense ROCE",
    body: "High domestic defense electronics content supports 23%+ OPM and multi-year execution visibility.",
  },
  {
    symbol: "DRREDDY",
    sector: "Healthcare & Pharma",
    category: "EARNINGS",
    upvotes: 10,
    title:
      "Dr. Reddy’s Post-gRevlimid Earnings Bridge & Consumer Health Acquisitions",
    body: "Evaluating biosimilars and Nicotinell acquisition cash flows to offset upcoming US gRevlimid patent cliff.",
  },
  {
    symbol: "TATASTEEL",
    sector: "Metals & Mining",
    category: "QUESTION",
    upvotes: 9,
    title:
      "Tata Steel UK Transition Costs vs. Kalinganagar 5MTPA Blast Furnace Ramp",
    body: "Once UK restructuring completes, domestic Kalinganagar volume expansion should lift consolidated EBITDA/tonne.",
  },
  {
    symbol: "ADANIPORTS",
    sector: "Logistics & Shipping",
    category: "THESIS",
    upvotes: 9,
    title: "Adani Ports Cargo Market Share & Multimodal Logistics Integration",
    body: "High-margin port concessions and rail/warehousing integration keep consolidated EBITDA margins above 55%.",
  },
  {
    symbol: "HINDALCO",
    sector: "Metals & Mining",
    category: "EARNINGS",
    upvotes: 8,
    title:
      "Hindalco Novelis Downstream Stability vs. Domestic Copper & Aluminum Spreads",
    body: "Recycled beverage-can sheet contracts dampen LME aluminum volatility for Hindalco.",
  },
  {
    symbol: "INDIGO",
    sector: "Logistics & Shipping",
    category: "VALUATION",
    upvotes: 8,
    title:
      "InterGlobe Aviation (IndiGo) 60%+ Domestic Share & International Widebody Expansion",
    body: "Evaluating P&W engine grounding compensation, RASK-CASK spreads, and lease-adjusted leverage.",
  },
];

function toOabcBody(t) {
  if (/Observation:/i.test(t.body) && /Learning Outcome:/i.test(t.body))
    return t.body;
  return [
    `Observation: ${t.body}`,
    `Analysis: Evaluating ${t.symbol} within ${t.sector} requires cross-checking XBRL quarterly margins, working-capital intensity, and capital allocation discipline rather than relying on single-quarter headline growth.`,
    `Benchmark: Compare ${t.symbol} side-by-side against ${t.sector} sector medians on P/E, P/B, ROCE %, ROE %, and 5-year CFO/PAT cash conversion in Indiscreener.`,
    `Conclusion & Learning Outcome: Separate cyclical multiple expansion from durable return-on-capital compounding; after reviewing ${t.symbol}, verify peer valuation spreads in /compare before drawing conclusions.`,
  ].join("\n\n");
}

async function main() {
  const userRes = await pool.query(
    `SELECT id FROM users ORDER BY id ASC LIMIT 1`,
  );
  let authorId = userRes.rows[0]?.id;
  if (!authorId) {
    const ins = await pool.query(
      `INSERT INTO users (email, password_hash, tier, full_name)
       VALUES ('research@indiscreener.in', 'scrypt$00$00', 'PREMIUM', 'IndiScreener Research Desk')
       RETURNING id`,
    );
    authorId = ins.rows[0].id;
  }

  let inserted = 0;
  let updated = 0;
  for (const t of SEED_THREADS) {
    const oabcBody = toOabcBody(t);
    const exists = await pool.query(
      `SELECT id FROM forum_threads WHERE title = $1 LIMIT 1`,
      [t.title],
    );
    if (exists.rows.length > 0) {
      await pool.query(`UPDATE forum_threads SET body = $1 WHERE id = $2`, [
        oabcBody,
        exists.rows[0].id,
      ]);
      updated++;
      continue;
    }
    const thRes = await pool.query(
      `INSERT INTO forum_threads (author_id, symbol, sector, category, title, body, upvotes, reply_count)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 1)
       RETURNING id`,
      [authorId, t.symbol, t.sector, t.category, t.title, oabcBody, t.upvotes],
    );
    const threadId = thRes.rows[0].id;
    await pool.query(
      `INSERT INTO forum_replies (thread_id, author_id, body, upvotes)
       VALUES ($1, $2, $3, $4)`,
      [
        threadId,
        authorId,
        `Key check on $${t.symbol}: compare 5Y ROE/ROCE and CFO/PAT in the #forensics and #financials tabs alongside peer medians before drawing valuation conclusions.`,
        Math.max(2, Math.floor(t.upvotes / 3)),
      ],
    );
    inserted++;
  }
  console.log(
    `Seeded ${inserted} new and updated ${updated} OABC forum threads.`,
  );
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
