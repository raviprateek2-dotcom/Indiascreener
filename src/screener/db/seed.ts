import { fileURLToPath } from "url";
import { pool, refreshMaterializedView } from "./pool.js";
import { GOLDEN_DATASET } from "../ingestion/goldenDataset.js";
import { getAllExpandedCompanies } from "../ingestion/companiesUniverse.js";
import { hashPassword } from "../server/routes/auth.js";

export async function seedDatabase(): Promise<void> {
  console.log("[Seeding]: Starting Indian Equity Platform database seed...");

  // 1. Seed Users (Free and Premium test accounts with scrypt password hashes)
  const users = [
    {
      email: "investor@example.com",
      passwordHash: hashPassword("test_123"),
      tier: "FREE",
      fullName: "Retail Investor",
    },
    {
      email: "pro_trader@example.com",
      passwordHash: hashPassword("test_456"),
      tier: "PREMIUM",
      fullName: "HNI Analyst",
    },
  ];

  for (const u of users) {
    await pool.query(
      `INSERT INTO users (email, password_hash, tier, full_name)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO UPDATE SET tier = EXCLUDED.tier, password_hash = EXCLUDED.password_hash`,
      [u.email, u.passwordHash, u.tier, u.fullName],
    );
  }
  const userRes = await pool.query(`SELECT id, email, tier FROM users`);
  const freeUserId = userRes.rows.find((r) => r.tier === "FREE")?.id;

  // 2. Seed All Companies (Golden Dataset + Expanded Universe of 50+ Indian Equities)
  const goldenSymbols = new Set(GOLDEN_DATASET.map((g) => g.company.symbol));
  const expandedDataset = getAllExpandedCompanies().filter(
    (c) => !goldenSymbols.has(c.company.symbol),
  );
  const allDataset = [...GOLDEN_DATASET, ...expandedDataset];

  console.log(
    `[Seeding]: Seeding ${allDataset.length} Indian listed companies across all sectors...`,
  );

  for (const item of allDataset) {
    const c = item.company;
    const compRes = await pool.query(
      `INSERT INTO companies (symbol, name, isin, bse_code, nse_symbol, sector, industry, about, website, face_value, current_price, high_52w, low_52w, market_cap, shares_outstanding)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
       ON CONFLICT (symbol) DO UPDATE SET
         current_price = EXCLUDED.current_price,
         market_cap = EXCLUDED.market_cap,
         high_52w = EXCLUDED.high_52w,
         low_52w = EXCLUDED.low_52w
       RETURNING id`,
      [
        c.symbol,
        c.name,
        c.isin,
        c.bseCode,
        c.nseSymbol,
        c.sector,
        c.industry,
        c.about,
        c.website,
        c.faceValue,
        c.currentPrice,
        c.high52w,
        c.low52w,
        c.marketCap,
        c.sharesOutstanding,
      ],
    );
    const companyId = compRes.rows[0].id;

    // Seed Annuals
    for (const ann of item.annuals) {
      await pool.query(
        `INSERT INTO financial_statements
         (company_id, statement_type, reporting_type, fiscal_year, period_end, period_name,
          sales, expenses, material_cost, employee_cost, other_expenses, operating_profit, opm_percent,
          other_income, interest, depreciation, profit_before_tax, tax_amount, tax_percent, net_profit, eps, dividend_payout_percent,
          equity_capital, reserves, borrowings, other_liabilities, total_liabilities, fixed_assets, cwip, investments, other_assets, total_assets,
          cf_operating, cf_investing, cf_financing, cf_net, source, is_restated)
         VALUES ($1, 'annual', 'consolidated', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, $33, $34, 'BSE_XBRL', FALSE)
         ON CONFLICT (company_id, statement_type, reporting_type, period_end) DO UPDATE SET
           sales = EXCLUDED.sales, net_profit = EXCLUDED.net_profit`,
        [
          companyId,
          ann.fiscalYear,
          ann.periodEnd,
          ann.periodName,
          ann.sales,
          ann.expenses,
          ann.materialCost,
          ann.employeeCost,
          ann.otherExpenses,
          ann.operatingProfit,
          ann.opmPercent,
          ann.otherIncome,
          ann.interest,
          ann.depreciation,
          ann.profitBeforeTax,
          ann.taxAmount,
          ann.taxPercent,
          ann.netProfit,
          ann.eps,
          ann.dividendPayoutPercent,
          ann.equityCapital,
          ann.reserves,
          ann.borrowings,
          ann.otherLiabilities,
          ann.totalLiabilities,
          ann.fixedAssets,
          ann.cwip,
          ann.investments,
          ann.otherAssets,
          ann.totalAssets,
          ann.cfOperating,
          ann.cfInvesting,
          ann.cfFinancing,
          ann.cfNet,
        ],
      );
    }

    // Seed Quarters
    for (const q of item.quarters) {
      await pool.query(
        `INSERT INTO financial_statements
         (company_id, statement_type, reporting_type, fiscal_year, period_end, period_name,
          sales, expenses, operating_profit, opm_percent, other_income, interest, depreciation,
          profit_before_tax, tax_amount, net_profit, eps, source, is_restated)
         VALUES ($1, 'quarterly', 'consolidated', 2024, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 'BSE_XBRL', FALSE)
         ON CONFLICT (company_id, statement_type, reporting_type, period_end) DO UPDATE SET
           sales = EXCLUDED.sales, net_profit = EXCLUDED.net_profit`,
        [
          companyId,
          q.periodEnd,
          q.periodName,
          q.sales,
          q.expenses,
          q.operatingProfit,
          q.opmPercent,
          q.otherIncome,
          q.interest,
          q.depreciation,
          q.profitBeforeTax,
          q.taxAmount,
          q.netProfit,
          q.eps,
        ],
      );
    }

    // Seed Shareholding
    for (const sh of item.shareholding) {
      await pool.query(
        `INSERT INTO shareholding_patterns
         (company_id, quarter_end, quarter_name, promoter_holding, promoter_pledged, fii_holding, dii_holding, government_holding, public_holding, num_shareholders)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (company_id, quarter_end) DO UPDATE SET
           promoter_holding = EXCLUDED.promoter_holding`,
        [
          companyId,
          sh.quarterEnd,
          sh.quarterName,
          sh.promoterHolding,
          sh.promoterPledged,
          sh.fiiHolding,
          sh.diiHolding,
          sh.governmentHolding,
          sh.publicHolding,
          sh.numShareholders,
        ],
      );
    }

    // Seed Corporate Actions
    for (const ca of item.corporateActions) {
      await pool.query(
        `INSERT INTO corporate_actions (company_id, action_type, ex_date, ratio_numerator, ratio_denominator, adjustment_factor, description)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          companyId,
          ca.actionType,
          ca.exDate,
          ca.ratioNumerator,
          ca.ratioDenominator,
          ca.adjustmentFactor,
          ca.description,
        ],
      );
    }

    // Seed Documents
    for (const doc of item.documents) {
      await pool.query(
        `INSERT INTO documents_and_filings (company_id, category, title, date, url, file_size_mb)
         VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING`,
        [companyId, doc.category, doc.title, doc.date, doc.url, doc.fileSizeMb],
      );
    }

    // Seed Insider Trades
    for (const it of item.insiderTrades) {
      await pool.query(
        `INSERT INTO insider_trades (company_id, person_name, category, transaction_type, num_shares, value_cr, date)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          companyId,
          it.personName,
          it.category,
          it.transactionType,
          it.numShares,
          it.valueCr,
          it.date,
        ],
      );
    }

    // Seed Price History (Last 120 trading days of price, delivery volume, delivery %)
    const basePrice = c.currentPrice;
    for (let day = 120; day >= 0; day--) {
      const dt = new Date();
      dt.setDate(dt.getDate() - day);
      if (dt.getDay() === 0 || dt.getDay() === 6) continue; // Skip weekends

      const dateStr = dt.toISOString().split("T")[0];
      const variance = Math.sin(day * 0.15) * 0.05 + (day % 7) * 0.005;
      const close = Math.round(basePrice * (1 - variance) * 100) / 100;
      const open = Math.round(close * 0.995 * 100) / 100;
      const high = Math.round(Math.max(open, close) * 1.015 * 100) / 100;
      const low = Math.round(Math.min(open, close) * 0.985 * 100) / 100;
      const volume = Math.round(1500000 + Math.random() * 2000000);
      const deliveryVolume = Math.round(volume * (0.45 + (day % 5) * 0.06));
      const deliveryPercentage =
        Math.round((deliveryVolume / volume) * 10000) / 100;
      const peRatio = Math.round((close / (c.currentPrice / 25)) * 100) / 100;

      await pool.query(
        `INSERT INTO price_history (company_id, date, open, high, low, close, volume, delivery_volume, delivery_percentage, pe_ratio)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (company_id, date) DO UPDATE SET close = EXCLUDED.close`,
        [
          companyId,
          dateStr,
          open,
          high,
          low,
          close,
          volume,
          deliveryVolume,
          deliveryPercentage,
          peRatio,
        ],
      );
    }
  }

  // 3. Pre-built Saved Screens (Screener.in Benchmark Formulas)
  const prebuiltScreens = [
    {
      name: "Magic Formula (Greenblatt)",
      description:
        "High return on capital combined with high earnings yield and low debt.",
      formula: "ROCE > 20 AND Return on equity > 18 AND Debt to equity < 0.5",
      columns: [
        "Current Price",
        "Price to Earning",
        "Market Capitalization",
        "ROCE",
        "Return on equity",
        "Debt to equity",
      ],
      isPrebuilt: true,
    },
    {
      name: "High Growth Compounders",
      description:
        "Companies delivering >15% sales and profit growth over 5 years with high ROCE.",
      formula:
        "Sales growth 5yrs > 15 AND Profit growth 5yrs > 15 AND ROCE > 22",
      columns: [
        "Current Price",
        "Market Capitalization",
        "Sales growth 5yrs",
        "Profit growth 5yrs",
        "ROCE",
        "Operating margin",
      ],
      isPrebuilt: true,
    },
    {
      name: "Piotroski High Quality Screen",
      description:
        "Fundamentally sound companies with strong balance sheets and consistent margins.",
      formula:
        "Operating margin > 20 AND Debt to equity < 0.2 AND Return on equity > 15",
      columns: [
        "Current Price",
        "Price to Earning",
        "ROCE",
        "Return on equity",
        "Operating margin",
        "Debt to equity",
      ],
      isPrebuilt: true,
    },
    {
      name: "Undervalued Dividend Stars",
      description:
        "High dividend yield companies with reasonable valuations and healthy cash flows.",
      formula:
        "Dividend yield > 1.0 AND Price to Earning < 35 AND Debt to equity < 0.6",
      columns: [
        "Current Price",
        "Dividend yield",
        "Price to Earning",
        "ROCE",
        "Market Capitalization",
      ],
      isPrebuilt: true,
    },
    {
      name: "Debt-Free High Return Giants",
      description:
        "Zero or negligible debt businesses generating stellar return on equity (>18%).",
      formula: "Debt to equity < 0.1 AND Return on equity > 18 AND ROCE > 20",
      columns: [
        "Current Price",
        "Debt to equity",
        "Return on equity",
        "ROCE",
        "Market Capitalization",
      ],
      isPrebuilt: true,
    },
    {
      name: "High Operating Margin Leaders",
      description:
        "Companies commanding immense pricing power with operating margins above 25%.",
      formula: "Operating margin > 25 AND ROCE > 18 AND Sales growth 5yrs > 10",
      columns: [
        "Current Price",
        "Operating margin",
        "ROCE",
        "Sales growth 5yrs",
        "Price to Earning",
      ],
      isPrebuilt: true,
    },
    {
      name: "Value Bargains with Low P/E",
      description:
        "Profitable companies trading at modest valuations with manageable leverage.",
      formula:
        "Price to Earning < 25 AND Return on equity > 14 AND Debt to equity < 0.8",
      columns: [
        "Current Price",
        "Price to Earning",
        "Return on equity",
        "Debt to equity",
        "ROCE",
        "Market Capitalization",
      ],
      isPrebuilt: true,
    },
    {
      name: "High Sales Growth Compounders",
      description:
        "Rapidly scaling enterprises achieving greater than 20% annualized 5-year top-line growth.",
      formula: "Sales growth 5yrs > 20 AND Operating margin > 12",
      columns: [
        "Current Price",
        "Sales growth 5yrs",
        "Operating margin",
        "Market Capitalization",
        "Price to Earning",
      ],
      isPrebuilt: true,
    },
  ];

  for (const s of prebuiltScreens) {
    await pool.query(
      `INSERT INTO saved_screens (user_id, name, description, formula, columns, is_prebuilt, alerts_enabled)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT DO NOTHING`,
      [
        freeUserId,
        s.name,
        s.description,
        s.formula,
        JSON.stringify(s.columns),
        s.isPrebuilt,
        false,
      ],
    );
  }

  // 4. Sample Watchlist
  if (freeUserId) {
    const wlRes = await pool.query(
      `INSERT INTO watchlists (user_id, name) VALUES ($1, 'Core Bluechips') RETURNING id`,
      [freeUserId],
    );
    const wlId = wlRes.rows[0]?.id;
    if (wlId) {
      const compIds = await pool.query(`SELECT id FROM companies LIMIT 3`);
      for (const cr of compIds.rows) {
        await pool.query(
          `INSERT INTO watchlist_items (watchlist_id, company_id, notes) VALUES ($1, $2, 'Long term compounding core holding') ON CONFLICT DO NOTHING`,
          [wlId, cr.id],
        );
      }
    }
  }

  // 5. Refresh Materialized View
  console.log(
    "[Seeding]: Refreshing Materialized View mv_company_ttm_ratios...",
  );
  await refreshMaterializedView();
  console.log("[Seeding]: Materialized view refreshed successfully.");

  console.log("[Seeding]: Database seeding complete!");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[Seeding Error]:", err);
      process.exit(1);
    });
}
