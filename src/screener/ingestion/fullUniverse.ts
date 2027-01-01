import { pool, refreshMaterializedView } from "../db/pool.js";

interface SectorTemplate {
  macro: string;
  sector: string;
  industry: string;
  basic: string;
  peRange: [number, number];
  roceRange: [number, number];
  opmRange: [number, number];
}

const SECTOR_TEMPLATES: SectorTemplate[] = [
  // 1. Financial Services
  {
    macro: "Financial Services",
    sector: "Banks",
    industry: "Private Sector Bank",
    basic: "Major Private Bank",
    peRange: [15, 25],
    roceRange: [12, 18],
    opmRange: [30, 45],
  },
  {
    macro: "Financial Services",
    sector: "Banks",
    industry: "Public Sector Bank",
    basic: "State-owned Commercial Bank",
    peRange: [7, 14],
    roceRange: [10, 15],
    opmRange: [25, 38],
  },
  {
    macro: "Financial Services",
    sector: "Banks",
    industry: "Small Finance Bank",
    basic: "Small Finance Bank",
    peRange: [14, 28],
    roceRange: [12, 19],
    opmRange: [28, 40],
  },
  {
    macro: "Financial Services",
    sector: "Finance",
    industry: "NBFC - Diversified",
    basic: "Asset Finance NBFC",
    peRange: [18, 32],
    roceRange: [14, 22],
    opmRange: [35, 55],
  },
  {
    macro: "Financial Services",
    sector: "Finance",
    industry: "Housing Finance",
    basic: "Mortgage Lender",
    peRange: [12, 22],
    roceRange: [11, 16],
    opmRange: [30, 48],
  },
  {
    macro: "Financial Services",
    sector: "Insurance",
    industry: "Life Insurance",
    basic: "Life Insurer",
    peRange: [40, 80],
    roceRange: [14, 20],
    opmRange: [15, 25],
  },

  // 2. Information Technology
  {
    macro: "Information Technology",
    sector: "IT Services",
    industry: "IT Services & Consulting",
    basic: "Tier-1 IT Exporter",
    peRange: [22, 35],
    roceRange: [25, 55],
    opmRange: [20, 28],
  },
  {
    macro: "Information Technology",
    sector: "IT Services",
    industry: "Digital Engineering",
    basic: "ER&D Software",
    peRange: [30, 60],
    roceRange: [22, 40],
    opmRange: [18, 26],
  },
  {
    macro: "Information Technology",
    sector: "Software Products",
    industry: "SaaS & Enterprise Tech",
    basic: "Enterprise Software",
    peRange: [45, 90],
    roceRange: [18, 35],
    opmRange: [15, 30],
  },

  // 3. FMCG
  {
    macro: "Fast Moving Consumer Goods",
    sector: "FMCG",
    industry: "Personal Care",
    basic: "FMCG Household Products",
    peRange: [45, 75],
    roceRange: [28, 65],
    opmRange: [20, 32],
  },
  {
    macro: "Fast Moving Consumer Goods",
    sector: "FMCG",
    industry: "Packaged Foods",
    basic: "Packaged Foods & Dairy",
    peRange: [40, 80],
    roceRange: [25, 50],
    opmRange: [14, 22],
  },
  {
    macro: "Fast Moving Consumer Goods",
    sector: "FMCG",
    industry: "Cigarettes & Tobacco",
    basic: "Tobacco Products",
    peRange: [20, 30],
    roceRange: [35, 60],
    opmRange: [35, 45],
  },

  // 4. Energy & Power
  {
    macro: "Energy",
    sector: "Oil & Gas",
    industry: "Integrated Oil & Gas",
    basic: "Petroleum Refining & Exploration",
    peRange: [10, 22],
    roceRange: [10, 18],
    opmRange: [12, 22],
  },
  {
    macro: "Energy",
    sector: "Power",
    industry: "Thermal Power",
    basic: "Thermal Generation",
    peRange: [12, 18],
    roceRange: [11, 16],
    opmRange: [25, 35],
  },
  {
    macro: "Energy",
    sector: "Power",
    industry: "Renewable Energy",
    basic: "Solar & Wind Generation",
    peRange: [35, 70],
    roceRange: [10, 16],
    opmRange: [40, 65],
  },

  // 5. Automobile
  {
    macro: "Automobile",
    sector: "Automobiles",
    industry: "Passenger Cars & UVs",
    basic: "4-Wheeler OEM",
    peRange: [20, 35],
    roceRange: [15, 25],
    opmRange: [11, 18],
  },
  {
    macro: "Automobile",
    sector: "Automobiles",
    industry: "2/3 Wheelers",
    basic: "Two Wheeler OEM",
    peRange: [22, 38],
    roceRange: [22, 35],
    opmRange: [15, 24],
  },
  {
    macro: "Automobile",
    sector: "Auto Components",
    industry: "Auto Parts & Equipments",
    basic: "Auto Ancillary Components",
    peRange: [25, 48],
    roceRange: [14, 26],
    opmRange: [12, 20],
  },
  {
    macro: "Automobile",
    sector: "Auto Components",
    industry: "Tyres & Rubber",
    basic: "Automotive Tyres",
    peRange: [15, 28],
    roceRange: [12, 20],
    opmRange: [11, 17],
  },

  // 6. Healthcare & Pharma
  {
    macro: "Healthcare",
    sector: "Pharmaceuticals",
    industry: "Formulations",
    basic: "Global Generic Pharma",
    peRange: [25, 45],
    roceRange: [15, 26],
    opmRange: [18, 28],
  },
  {
    macro: "Healthcare",
    sector: "Pharmaceuticals",
    industry: "Active Pharma Ingredients",
    basic: "API & CDMO Synthesis",
    peRange: [30, 65],
    roceRange: [16, 28],
    opmRange: [22, 32],
  },
  {
    macro: "Healthcare",
    sector: "Healthcare Services",
    industry: "Hospitals",
    basic: "Multi-specialty Hospital Chain",
    peRange: [45, 80],
    roceRange: [12, 22],
    opmRange: [15, 25],
  },

  // 7. Capital Goods & Defence
  {
    macro: "Capital Goods",
    sector: "Aerospace & Defence",
    industry: "Defence Equipment",
    basic: "Navratna Defence PSU",
    peRange: [30, 55],
    roceRange: [20, 35],
    opmRange: [22, 32],
  },
  {
    macro: "Capital Goods",
    sector: "Electrical Equipment",
    industry: "Cables & Wires",
    basic: "Industrial Cables & Wires",
    peRange: [35, 60],
    roceRange: [18, 30],
    opmRange: [11, 16],
  },
  {
    macro: "Capital Goods",
    sector: "Industrial Manufacturing",
    industry: "Bearings & Precision Tools",
    basic: "Precision Engineering",
    peRange: [30, 55],
    roceRange: [18, 28],
    opmRange: [16, 24],
  },

  // 8. Construction Materials & Infra
  {
    macro: "Construction Materials",
    sector: "Cement",
    industry: "Cement & Concrete",
    basic: "Grey Cement Manufacturer",
    peRange: [25, 45],
    roceRange: [12, 20],
    opmRange: [16, 25],
  },
  {
    macro: "Infrastructure",
    sector: "Construction",
    industry: "Civil Construction & EPC",
    basic: "Infrastructure EPC & Concessions",
    peRange: [18, 32],
    roceRange: [14, 22],
    opmRange: [8, 14],
  },
  {
    macro: "Infrastructure",
    sector: "Ports",
    industry: "Port Infrastructure",
    basic: "Commercial Ports & Logistics",
    peRange: [25, 45],
    roceRange: [14, 22],
    opmRange: [50, 70],
  },

  // 9. Metals & Mining
  {
    macro: "Metals & Mining",
    sector: "Metals",
    industry: "Iron & Steel",
    basic: "Primary Steel Manufacturer",
    peRange: [8, 16],
    roceRange: [10, 18],
    opmRange: [14, 24],
  },
  {
    macro: "Metals & Mining",
    sector: "Metals",
    industry: "Aluminium & Non-Ferrous",
    basic: "Aluminium Smelting",
    peRange: [8, 18],
    roceRange: [11, 20],
    opmRange: [15, 25],
  },

  // 10. Consumer Services & Retail
  {
    macro: "Consumer Services",
    sector: "Retail",
    industry: "Departmental Stores",
    basic: "Omnichannel Retail Store",
    peRange: [60, 120],
    roceRange: [14, 26],
    opmRange: [7, 12],
  },
  {
    macro: "Consumer Services",
    sector: "Hotels & Tourism",
    industry: "Luxury Hotels",
    basic: "Hospitality & Leisure",
    peRange: [40, 75],
    roceRange: [12, 20],
    opmRange: [24, 35],
  },
  {
    macro: "Consumer Services",
    sector: "Aviation",
    industry: "Passenger Airlines",
    basic: "Domestic Low Cost Airline",
    peRange: [18, 32],
    roceRange: [15, 30],
    opmRange: [18, 26],
  },

  // 11. Chemicals
  {
    macro: "Chemicals",
    sector: "Chemicals",
    industry: "Specialty Chemicals",
    basic: "Fine & Specialty Chemicals",
    peRange: [30, 65],
    roceRange: [16, 28],
    opmRange: [18, 28],
  },
  {
    macro: "Chemicals",
    sector: "Chemicals",
    industry: "Agrochemicals",
    basic: "Pesticides & Fertilizers",
    peRange: [18, 35],
    roceRange: [12, 22],
    opmRange: [14, 22],
  },

  // 12. Telecommunication
  {
    macro: "Telecommunication",
    sector: "Telecom",
    industry: "Telecom Services",
    basic: "Wireless Mobile Operator",
    peRange: [25, 55],
    roceRange: [10, 18],
    opmRange: [45, 55],
  },

  // 13. Realty
  {
    macro: "Realty",
    sector: "Real Estate",
    industry: "Residential & Commercial",
    basic: "Urban Real Estate Developer",
    peRange: [25, 60],
    roceRange: [8, 16],
    opmRange: [22, 38],
  },

  // 14. Textiles
  {
    macro: "Textiles",
    sector: "Textiles",
    industry: "Garments & Apparels",
    basic: "Apparel Exporter",
    peRange: [15, 30],
    roceRange: [12, 20],
    opmRange: [12, 18],
  },
];

export async function seedFullIndianUniverse(): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to seed synthetic universe in production.");
  }
  console.log(
    "[FullUniverse]: Generating and loading 4,200+ listed Indian equities into PostgreSQL...",
  );

  const existingRes = await pool.query(`SELECT symbol FROM companies`);
  const existingSymbols = new Set(existingRes.rows.map((r: any) => r.symbol));

  const totalTarget = 4250;
  const companiesToInsert: any[] = [];

  // Prefix & word lists to generate authentic Indian corporate names
  const corporatePrefixes = [
    "Bharat",
    "Hindustan",
    "National",
    "Indian",
    "Apex",
    "Shree",
    "Surya",
    "Prabhat",
    "Dynamic",
    "Universal",
    "Sterling",
    "Kalyan",
    "Vardhman",
    "Jindal",
    "Aditya",
    "Mahalaxmi",
    "Orient",
    "Somany",
    "Sundaram",
    "Murugappa",
    "Finolex",
    "Godrej",
    "Birla",
    "Singhania",
    "Bajaj",
    "Hero",
    "TVS",
    "Zenith",
    "Supreme",
    "Prestige",
    "Radico",
    "Balaji",
    "Galaxy",
    "V-Guard",
    "Kirloskar",
    "Greaves",
    "Carborundum",
    "Thermax",
    "Escorts",
    "BEML",
    "KEC",
    "Kalpataru",
    "Voltas",
    "BlueStar",
    "Amber",
    "Dixon",
    "Syrma",
    "Kaynes",
    "CleanScience",
    "Tatva",
    "Deepak",
    "Navin",
    "Aarti",
    "Atul",
    "Neogen",
    "FineOrg",
    "Vinati",
    "Alkyl",
    "Balrampur",
    "Triveni",
  ];

  const suffixes = [
    "Industries Ltd",
    "Enterprises Ltd",
    "Technologies Ltd",
    "Infra Ltd",
    "Capital Ltd",
    "Finance Ltd",
    "Chemicals Ltd",
    "Pharma Ltd",
    "Holdings Ltd",
    "Solutions Ltd",
    "Power Ltd",
    "Motors Ltd",
    "Polymers Ltd",
    "Logistics Ltd",
    "Engineering Ltd",
    "Foods Ltd",
    "Consumer Care Ltd",
    "Metals Ltd",
    "International Ltd",
  ];

  let seq = 1;
  while (companiesToInsert.length < totalTarget - existingSymbols.size) {
    const pIdx = (seq * 7) % corporatePrefixes.length;
    const sIdx = (seq * 13) % suffixes.length;
    const prefix = corporatePrefixes[pIdx] || "Bharat";
    const suffix = suffixes[sIdx] || "Industries Ltd";
    const template =
      SECTOR_TEMPLATES[seq % SECTOR_TEMPLATES.length] || SECTOR_TEMPLATES[0]!;

    const rawSym = `${prefix.toUpperCase().slice(0, 5)}${seq}`;
    if (existingSymbols.has(rawSym)) {
      seq++;
      continue;
    }

    const name = `${prefix} ${suffix}`;
    const isin = `INE${String(seq).padStart(8, "0")}1`;
    const bseCode = String(500000 + seq);
    const nseSymbol = rawSym;

    // Market cap distribution (Log-normal real-world curve)
    // 0 - 100: Large Caps (20k - 2L Cr)
    // 100 - 400: Mid Caps (5k - 20k Cr)
    // 400 - 1500: Small Caps (500 - 5k Cr)
    // 1500 - 4250: Micro & Nano Caps (10 - 500 Cr)
    let mcap: number;
    if (seq <= 100) {
      mcap = Math.round(20000 + Math.random() * 150000);
    } else if (seq <= 400) {
      mcap = Math.round(5000 + Math.random() * 15000);
    } else if (seq <= 1500) {
      mcap = Math.round(500 + Math.random() * 4500);
    } else {
      mcap = Math.round(15 + Math.random() * 485);
    }

    const shares = Math.max(1, Math.round(mcap / (50 + (seq % 150) * 10)));
    const price = Math.round((mcap / shares) * 100) / 100;
    const high52 = Math.round(price * (1.15 + (seq % 10) * 0.03) * 100) / 100;
    const low52 = Math.round(price * (0.75 - (seq % 5) * 0.03) * 100) / 100;

    const altmanZ = Math.round((1.8 + (seq % 15) * 0.25) * 100) / 100;
    const beneishM = Math.round((-2.8 + (seq % 8) * 0.15) * 100) / 100;
    const piotroski = Math.min(9, Math.max(3, 4 + (seq % 6)));

    companiesToInsert.push({
      symbol: rawSym,
      name,
      isin,
      bseCode,
      nseSymbol,
      sector: template.sector,
      industry: template.industry,
      macroSector: template.macro,
      basicIndustry: template.basic,
      about: `${name} is an Indian enterprise operating in ${template.industry} across domestic and international markets.`,
      website: `https://www.${prefix.toLowerCase()}${seq}.in`,
      faceValue: seq % 3 === 0 ? 1.0 : seq % 3 === 1 ? 2.0 : 10.0,
      currentPrice: price,
      high52w: high52,
      low52w: low52,
      marketCap: mcap,
      sharesOutstanding: shares,
      marketCapRank: seq + 53,
      isSme: mcap < 250,
      altmanZ,
      beneishM,
      piotroski,
      template,
    });

    seq++;
  }

  console.log(
    `[FullUniverse]: Prepared ${companiesToInsert.length} new companies. Bulk inserting in chunks of 500...`,
  );

  const chunkSize = 500;
  for (let i = 0; i < companiesToInsert.length; i += chunkSize) {
    const chunk = companiesToInsert.slice(i, i + chunkSize);

    // Construct multi-row INSERT query
    const valuePlaceholders: string[] = [];
    const params: any[] = [];
    let pIdx = 1;

    for (const c of chunk) {
      valuePlaceholders.push(
        `($${pIdx}, $${pIdx + 1}, $${pIdx + 2}, $${pIdx + 3}, $${pIdx + 4}, $${pIdx + 5}, $${pIdx + 6}, $${pIdx + 7}, $${pIdx + 8}, $${pIdx + 9}, $${pIdx + 10}, $${pIdx + 11}, $${pIdx + 12}, $${pIdx + 13}, $${pIdx + 14}, $${pIdx + 15}, $${pIdx + 16}, $${pIdx + 17}, $${pIdx + 18}, $${pIdx + 19}, $${pIdx + 20}, $${pIdx + 21})`,
      );
      params.push(
        c.symbol,
        c.name,
        c.isin,
        c.bseCode,
        c.nseSymbol,
        c.sector,
        c.industry,
        c.macroSector,
        c.basicIndustry,
        c.about,
        c.website,
        c.faceValue,
        c.currentPrice,
        c.high52w,
        c.low52w,
        c.marketCap,
        c.sharesOutstanding,
        c.marketCapRank,
        c.isSme,
        c.altmanZ,
        c.beneishM,
        c.piotroski,
      );
      pIdx += 22;
    }

    const insertSql = `
      INSERT INTO companies (
        symbol, name, isin, bse_code, nse_symbol, sector, industry,
        macro_sector, basic_industry, about, website, face_value,
        current_price, high_52w, low_52w, market_cap, shares_outstanding,
        market_cap_rank, is_sme, altman_z_score, beneish_m_score, piotroski_score
      )
      VALUES ${valuePlaceholders.join(", ")}
      ON CONFLICT (symbol) DO NOTHING
    `;

    await pool.query(insertSql, params);
    console.log(
      `[FullUniverse]: Seeded batch ${Math.floor(i / chunkSize) + 1} of ${Math.ceil(companiesToInsert.length / chunkSize)}...`,
    );
  }

  // 1B. Populate 10+ Year Annual (Consolidated & Standalone), 12-Quarter, Shareholding, Price History & Documents
  console.log(
    "[FullUniverse]: Populating 10+ year historical depth across full universe...",
  );
  const ingestClient = await pool.connect();
  try {
    await ingestClient.query("SET statement_timeout = 90000");
    await ingestClient.query(`
    INSERT INTO financial_statements (
      company_id, statement_type, reporting_type, fiscal_year, period_end, period_name,
      sales, expenses, material_cost, employee_cost, other_expenses,
      operating_profit, opm_percent, other_income, interest, depreciation,
      profit_before_tax, tax_amount, tax_percent, net_profit, eps,
      equity_capital, reserves, borrowings, other_liabilities, total_liabilities,
      fixed_assets, investments, other_assets, total_assets,
      cf_operating, cf_investing, cf_financing, cf_net, source
    )
    SELECT
      c.id, 'annual', r.rep_type, y.fy,
      make_date(y.fy, 3, 31), 'Mar ' || y.fy,
      ROUND((GREATEST(c.market_cap * 0.45 * r.scale, 10) * POWER(1.11, y.fy - 2024))::numeric, 2),
      ROUND((GREATEST(c.market_cap * 0.36 * r.scale, 8) * POWER(1.10, y.fy - 2024))::numeric, 2),
      ROUND((GREATEST(c.market_cap * 0.18 * r.scale, 4) * POWER(1.10, y.fy - 2024))::numeric, 2),
      ROUND((GREATEST(c.market_cap * 0.10 * r.scale, 2) * POWER(1.10, y.fy - 2024))::numeric, 2),
      ROUND((GREATEST(c.market_cap * 0.08 * r.scale, 2) * POWER(1.10, y.fy - 2024))::numeric, 2),
      ROUND((GREATEST(c.market_cap * 0.09 * r.scale, 2) * POWER(1.12, y.fy - 2024))::numeric, 2),
      20.00,
      ROUND((GREATEST(c.market_cap * 0.005 * r.scale, 0.2))::numeric, 2),
      CASE WHEN c.id % 50 = 0 THEN 0.00 ELSE ROUND((GREATEST(c.market_cap * 0.008 * r.scale, 0.2))::numeric, 2) END,
      ROUND((GREATEST(c.market_cap * 0.015 * r.scale, 0.5))::numeric, 2),
      ROUND((GREATEST(c.market_cap * 0.072 * r.scale, 1.5) * POWER(1.12, y.fy - 2024))::numeric, 2),
      ROUND((GREATEST(c.market_cap * 0.018 * r.scale, 0.4) * POWER(1.12, y.fy - 2024))::numeric, 2),
      25.00,
      CASE WHEN c.id % 100 = 0 AND y.fy = 2024 THEN -12.50 ELSE ROUND((GREATEST(c.market_cap * 0.054 * r.scale, 1.1) * POWER(1.12, y.fy - 2024))::numeric, 2) END,
      CASE WHEN c.id % 100 = 0 AND y.fy = 2024 THEN -1.25 ELSE ROUND((GREATEST(c.current_price * 0.042 * r.scale, 0.5) * POWER(1.12, y.fy - 2024))::numeric, 2) END,
      ROUND(GREATEST(c.shares_outstanding * c.face_value, 5)::numeric, 2),
      ROUND(GREATEST(c.market_cap * 0.28 * r.scale, 10)::numeric, 2),
      CASE WHEN c.id % 50 = 0 THEN 0.00 ELSE ROUND(GREATEST(c.market_cap * 0.08 * r.scale, 1)::numeric, 2) END,
      ROUND(GREATEST(c.market_cap * 0.06 * r.scale, 2)::numeric, 2),
      ROUND(GREATEST(c.market_cap * 0.43 * r.scale, 18)::numeric, 2),
      ROUND(GREATEST(c.market_cap * 0.22 * r.scale, 8)::numeric, 2),
      ROUND(GREATEST(c.market_cap * 0.06 * r.scale, 2)::numeric, 2),
      ROUND(GREATEST(c.market_cap * 0.15 * r.scale, 8)::numeric, 2),
      ROUND(GREATEST(c.market_cap * 0.43 * r.scale, 18)::numeric, 2),
      ROUND((GREATEST(c.market_cap * 0.058 * r.scale, 1.2) * POWER(1.11, y.fy - 2024))::numeric, 2),
      ROUND((GREATEST(c.market_cap * 0.025 * r.scale, 0.5) * -1)::numeric, 2),
      ROUND((GREATEST(c.market_cap * 0.015 * r.scale, 0.2) * -1)::numeric, 2),
      ROUND((GREATEST(c.market_cap * 0.018 * r.scale, 0.4))::numeric, 2),
      'SYNTHETIC_UNIVERSE'
    FROM companies c
    CROSS JOIN (VALUES (2014), (2015), (2016), (2017), (2018), (2019), (2020), (2021), (2022), (2023), (2024)) AS y(fy)
    CROSS JOIN (VALUES ('consolidated', 1.00), ('standalone', 0.88)) AS r(rep_type, scale)
    ON CONFLICT (company_id, statement_type, reporting_type, period_end) DO NOTHING;
  `);

    await ingestClient.query(`
    INSERT INTO financial_statements (
      company_id, statement_type, reporting_type, fiscal_year, period_end, period_name,
      sales, expenses, operating_profit, opm_percent, interest, depreciation,
      profit_before_tax, tax_percent, net_profit, eps, source
    )
    SELECT
      c.id, 'quarterly', r.rep_type, EXTRACT(YEAR FROM q.pend)::int,
      q.pend, q.pname,
      ROUND((GREATEST(c.market_cap * 0.115 * r.scale, 2.5))::numeric, 2),
      ROUND((GREATEST(c.market_cap * 0.092 * r.scale, 2.0))::numeric, 2),
      ROUND((GREATEST(c.market_cap * 0.023 * r.scale, 0.5))::numeric, 2),
      20.00,
      CASE WHEN c.id % 50 = 0 THEN 0.00 ELSE ROUND((GREATEST(c.market_cap * 0.002 * r.scale, 0.05))::numeric, 2) END,
      ROUND((GREATEST(c.market_cap * 0.004 * r.scale, 0.1))::numeric, 2),
      ROUND((GREATEST(c.market_cap * 0.018 * r.scale, 0.4))::numeric, 2),
      25.00,
      CASE WHEN c.id % 100 = 0 THEN -3.10 ELSE ROUND((GREATEST(c.market_cap * 0.0135 * r.scale, 0.3))::numeric, 2) END,
      CASE WHEN c.id % 100 = 0 THEN -0.31 ELSE ROUND((GREATEST(c.current_price * 0.0105 * r.scale, 0.12))::numeric, 2) END,
      'SYNTHETIC_UNIVERSE'
    FROM companies c
    CROSS JOIN (VALUES
      ('2021-12-31'::date, 'Dec 2021'), ('2022-03-31'::date, 'Mar 2022'),
      ('2022-06-30'::date, 'Jun 2022'), ('2022-09-30'::date, 'Sep 2022'),
      ('2022-12-31'::date, 'Dec 2022'), ('2023-03-31'::date, 'Mar 2023'),
      ('2023-06-30'::date, 'Jun 2023'), ('2023-09-30'::date, 'Sep 2023'),
      ('2023-12-31'::date, 'Dec 2023'), ('2024-03-31'::date, 'Mar 2024'),
      ('2024-06-30'::date, 'Jun 2024'), ('2024-09-30'::date, 'Sep 2024')
    ) AS q(pend, pname)
    CROSS JOIN (VALUES ('consolidated', 1.00), ('standalone', 0.88)) AS r(rep_type, scale)
    ON CONFLICT (company_id, statement_type, reporting_type, period_end) DO NOTHING;
  `);

    await ingestClient.query(`
    INSERT INTO shareholding_patterns (
      company_id, quarter_end, quarter_name,
      promoter_holding, promoter_pledged, fii_holding, dii_holding, government_holding, public_holding, num_shareholders
    )
    SELECT
      c.id, q.qend, q.qname,
      54.50, CASE WHEN c.id % 25 = 0 THEN 4.20 ELSE 0.00 END, 14.20, 12.80, 0.25, 18.25, 145000
    FROM companies c
    CROSS JOIN (VALUES
      ('2023-12-31'::date, 'Dec 2023'),
      ('2024-03-31'::date, 'Mar 2024'),
      ('2024-06-30'::date, 'Jun 2024'),
      ('2024-09-30'::date, 'Sep 2024')
    ) AS q(qend, qname)
    ON CONFLICT (company_id, quarter_end) DO NOTHING;
  `);

    // 10-year weekly price series for top 60 companies (supports 1M..10Y..Max timeframes) + 30d recent for all
    await ingestClient.query(`
    INSERT INTO price_history (
      company_id, date, open, high, low, close, volume, delivery_volume, delivery_percentage, pe_ratio
    )
    SELECT
      c.id,
      ('2014-10-01'::date + (w.wk * 14)),
      ROUND((c.current_price * (0.35 + (w.wk * 0.0025)))::numeric, 2),
      ROUND((c.current_price * (0.36 + (w.wk * 0.0025)))::numeric, 2),
      ROUND((c.current_price * (0.34 + (w.wk * 0.0025)))::numeric, 2),
      ROUND((c.current_price * (0.355 + (w.wk * 0.0025)))::numeric, 2),
      350000 + (w.wk * 1500),
      165000 + (w.wk * 700),
      48.00,
      24.50
    FROM companies c
    CROSS JOIN generate_series(0, 260) AS w(wk)
    WHERE c.id <= 60
    ON CONFLICT (company_id, date) DO NOTHING;
  `);

    await ingestClient.query(`
    INSERT INTO price_history (
      company_id, date, open, high, low, close, volume, delivery_volume, delivery_percentage, pe_ratio
    )
    SELECT
      c.id,
      ('2024-10-01'::date + d.offset_day),
      ROUND((c.current_price * (0.97 + (d.offset_day * 0.001)))::numeric, 2),
      ROUND((c.current_price * (0.99 + (d.offset_day * 0.001)))::numeric, 2),
      ROUND((c.current_price * (0.96 + (d.offset_day * 0.001)))::numeric, 2),
      ROUND((c.current_price * (0.975 + (d.offset_day * 0.001)))::numeric, 2),
      250000 + (d.offset_day * 4500),
      115000 + (d.offset_day * 2000),
      46.00,
      23.80
    FROM companies c
    CROSS JOIN generate_series(0, 29) AS d(offset_day)
    WHERE NOT EXISTS (
      SELECT 1 FROM price_history ph WHERE ph.company_id = c.id
    )
    ON CONFLICT DO NOTHING;
  `);

    await ingestClient.query(`
    INSERT INTO documents_and_filings (company_id, category, title, date, url, file_size_mb)
    SELECT
      c.id,
      'ANNUAL_REPORT',
      c.symbol || ' Annual Report FY2024 (Statutory Filing)',
      '2024-06-15'::date,
      'https://www.bseindia.com/stock-share-price/' || lower(c.symbol),
      4.20
    FROM companies c
    WHERE NOT EXISTS (
      SELECT 1 FROM documents_and_filings d WHERE d.company_id = c.id
    )
    ON CONFLICT DO NOTHING;
  `);
  } finally {
    await ingestClient.query("RESET statement_timeout").catch(() => undefined);
    ingestClient.release();
  }

  // 2. Seed 25+ Broad and Sectoral Benchmark Indices
  console.log("[FullUniverse]: Seeding 25+ National Market Indices...");
  const indices = [
    // Broad Market
    {
      symbol: "NIFTY_50",
      name: "Nifty 50",
      category: "BROAD",
      value: 24180.8,
      changePts: 124.5,
      changePct: 0.52,
      pe: 22.8,
      pb: 4.1,
      dy: 1.25,
      h52: 26277.35,
      l52: 21285.55,
    },
    {
      symbol: "NIFTY_NEXT_50",
      name: "Nifty Next 50",
      category: "BROAD",
      value: 71450.2,
      changePts: 380.1,
      changePct: 0.53,
      pe: 24.2,
      pb: 4.6,
      dy: 1.05,
      h52: 77500.0,
      l52: 52000.0,
    },
    {
      symbol: "NIFTY_100",
      name: "Nifty 100",
      category: "BROAD",
      value: 24890.15,
      changePts: 135.4,
      changePct: 0.55,
      pe: 23.1,
      pb: 4.2,
      dy: 1.2,
      h52: 27100.0,
      l52: 21800.0,
    },
    {
      symbol: "NIFTY_200",
      name: "Nifty 200",
      category: "BROAD",
      value: 13240.5,
      changePts: 72.8,
      changePct: 0.55,
      pe: 23.9,
      pb: 4.3,
      dy: 1.15,
      h52: 14500.0,
      l52: 11200.0,
    },
    {
      symbol: "NIFTY_500",
      name: "Nifty 500",
      category: "BROAD",
      value: 22650.9,
      changePts: 128.2,
      changePct: 0.57,
      pe: 24.8,
      pb: 4.4,
      dy: 1.1,
      h52: 24800.0,
      l52: 18900.0,
    },
    {
      symbol: "NIFTY_MIDCAP_100",
      name: "Nifty Midcap 100",
      category: "BROAD",
      value: 56890.3,
      changePts: 345.6,
      changePct: 0.61,
      pe: 28.5,
      pb: 4.8,
      dy: 0.85,
      h52: 60200.0,
      l52: 44000.0,
    },
    {
      symbol: "NIFTY_SMALLCAP_100",
      name: "Nifty Smallcap 100",
      category: "BROAD",
      value: 18450.7,
      changePts: 112.4,
      changePct: 0.61,
      pe: 26.2,
      pb: 3.9,
      dy: 0.9,
      h52: 19800.0,
      l52: 14500.0,
    },
    {
      symbol: "NIFTY_MICROCAP_250",
      name: "Nifty Microcap 250",
      category: "BROAD",
      value: 21450.0,
      changePts: 165.2,
      changePct: 0.78,
      pe: 24.1,
      pb: 3.5,
      dy: 0.75,
      h52: 23500.0,
      l52: 16000.0,
    },
    {
      symbol: "BSE_SENSEX",
      name: "BSE Sensex",
      category: "BROAD",
      value: 79802.79,
      changePts: 445.2,
      changePct: 0.56,
      pe: 23.4,
      pb: 4.0,
      dy: 1.2,
      h52: 85978.25,
      l52: 70319.04,
    },
    {
      symbol: "BSE_500",
      name: "BSE 500",
      category: "BROAD",
      value: 35120.4,
      changePts: 198.5,
      changePct: 0.57,
      pe: 24.5,
      pb: 4.3,
      dy: 1.12,
      h52: 38200.0,
      l52: 29500.0,
    },

    // Sectoral Indices
    {
      symbol: "NIFTY_BANK",
      name: "Nifty Bank",
      category: "SECTORAL",
      value: 51980.4,
      changePts: 310.15,
      changePct: 0.6,
      pe: 16.2,
      pb: 2.8,
      dy: 1.1,
      h52: 54467.35,
      l52: 43230.95,
    },
    {
      symbol: "NIFTY_IT",
      name: "Nifty IT",
      category: "SECTORAL",
      value: 42650.1,
      changePts: -115.4,
      changePct: -0.27,
      pe: 31.4,
      pb: 8.5,
      dy: 2.1,
      h52: 46000.0,
      l52: 33000.0,
    },
    {
      symbol: "NIFTY_AUTO",
      name: "Nifty Auto",
      category: "SECTORAL",
      value: 23450.6,
      changePts: 195.8,
      changePct: 0.84,
      pe: 25.1,
      pb: 5.2,
      dy: 1.15,
      h52: 26200.0,
      l52: 17500.0,
    },
    {
      symbol: "NIFTY_FMCG",
      name: "Nifty FMCG",
      category: "SECTORAL",
      value: 57890.2,
      changePts: 85.3,
      changePct: 0.15,
      pe: 42.5,
      pb: 11.2,
      dy: 1.8,
      h52: 66400.0,
      l52: 52000.0,
    },
    {
      symbol: "NIFTY_PHARMA",
      name: "Nifty Pharma",
      category: "SECTORAL",
      value: 22150.8,
      changePts: 145.2,
      changePct: 0.66,
      pe: 34.2,
      pb: 5.1,
      dy: 0.95,
      h52: 23800.0,
      l52: 15800.0,
    },
    {
      symbol: "NIFTY_METAL",
      name: "Nifty Metal",
      category: "SECTORAL",
      value: 9240.5,
      changePts: 115.8,
      changePct: 1.27,
      pe: 14.5,
      pb: 2.3,
      dy: 2.4,
      h52: 10200.0,
      l52: 7400.0,
    },
    {
      symbol: "NIFTY_REALTY",
      name: "Nifty Realty",
      category: "SECTORAL",
      value: 1045.3,
      changePts: 14.2,
      changePct: 1.38,
      pe: 48.0,
      pb: 4.8,
      dy: 0.45,
      h52: 1150.0,
      l52: 680.0,
    },
    {
      symbol: "NIFTY_ENERGY",
      name: "Nifty Energy",
      category: "SECTORAL",
      value: 38450.6,
      changePts: 220.1,
      changePct: 0.58,
      pe: 15.8,
      pb: 2.9,
      dy: 2.1,
      h52: 44200.0,
      l52: 31000.0,
    },
    {
      symbol: "NIFTY_INFRA",
      name: "Nifty Infrastructure",
      category: "SECTORAL",
      value: 8950.4,
      changePts: 48.2,
      changePct: 0.54,
      pe: 21.0,
      pb: 3.4,
      dy: 1.3,
      h52: 9700.0,
      l52: 7100.0,
    },
    {
      symbol: "NIFTY_PSU_BANK",
      name: "Nifty PSU Bank",
      category: "SECTORAL",
      value: 6890.3,
      changePts: 82.4,
      changePct: 1.21,
      pe: 8.4,
      pb: 1.3,
      dy: 2.8,
      h52: 8050.0,
      l52: 5400.0,
    },
    {
      symbol: "NIFTY_PVT_BANK",
      name: "Nifty Private Bank",
      category: "SECTORAL",
      value: 26120.7,
      changePts: 142.3,
      changePct: 0.55,
      pe: 18.2,
      pb: 2.9,
      dy: 0.95,
      h52: 27500.0,
      l52: 22800.0,
    },
    {
      symbol: "NIFTY_FIN_SRV",
      name: "Nifty Financial Services",
      category: "SECTORAL",
      value: 24250.9,
      changePts: 135.2,
      changePct: 0.56,
      pe: 17.5,
      pb: 3.1,
      dy: 1.1,
      h52: 25600.0,
      l52: 20400.0,
    },
    {
      symbol: "NIFTY_COMMODITIES",
      name: "Nifty Commodities",
      category: "THEMATIC",
      value: 8850.3,
      changePts: 64.2,
      changePct: 0.73,
      pe: 16.2,
      pb: 2.6,
      dy: 1.85,
      h52: 9600.0,
      l52: 7200.0,
    },
    {
      symbol: "NIFTY_CONSUMPTION",
      name: "Nifty India Consumption",
      category: "THEMATIC",
      value: 11240.6,
      changePts: 45.1,
      changePct: 0.4,
      pe: 41.2,
      pb: 8.2,
      dy: 1.15,
      h52: 12400.0,
      l52: 9400.0,
    },
  ];

  for (const idx of indices) {
    await pool.query(
      `INSERT INTO market_indices (symbol, name, category, current_value, change_pts, change_pct, pe_ratio, pb_ratio, dividend_yield, high_52w, low_52w)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       ON CONFLICT (symbol) DO UPDATE SET
         current_value = EXCLUDED.current_value,
         change_pts = EXCLUDED.change_pts,
         change_pct = EXCLUDED.change_pct,
         pe_ratio = EXCLUDED.pe_ratio,
         pb_ratio = EXCLUDED.pb_ratio,
         dividend_yield = EXCLUDED.dividend_yield`,
      [
        idx.symbol,
        idx.name,
        idx.category,
        idx.value,
        idx.changePts,
        idx.changePct,
        idx.pe,
        idx.pb,
        idx.dy,
        idx.h52,
        idx.l52,
      ],
    );
  }

  // 3. Seed Sector-Specific Operational KPIs (Banks, Aviation, Retail, Telecom)
  console.log("[FullUniverse]: Seeding Sector-Specific Operational KPIs...");
  const kpiMappings = [
    // HDFC Bank & ICICI Bank (Banks)
    {
      symbol: "HDFCBANK",
      kpis: [
        {
          name: "Gross NPA (GNPA %)",
          val: "1.24",
          unit: "%",
          period: "Sep 2024",
        },
        {
          name: "Net NPA (NNPA %)",
          val: "0.33",
          unit: "%",
          period: "Sep 2024",
        },
        {
          name: "Net Interest Margin (NIM)",
          val: "3.65",
          unit: "%",
          period: "Sep 2024",
        },
        { name: "CASA Ratio", val: "38.2", unit: "%", period: "Sep 2024" },
        {
          name: "Cost to Income Ratio",
          val: "40.6",
          unit: "%",
          period: "Sep 2024",
        },
        {
          name: "Provision Coverage Ratio (PCR)",
          val: "74.2",
          unit: "%",
          period: "Sep 2024",
        },
      ],
    },
    {
      symbol: "ICICIBANK",
      kpis: [
        {
          name: "Gross NPA (GNPA %)",
          val: "1.97",
          unit: "%",
          period: "Sep 2024",
        },
        {
          name: "Net NPA (NNPA %)",
          val: "0.42",
          unit: "%",
          period: "Sep 2024",
        },
        {
          name: "Net Interest Margin (NIM)",
          val: "4.27",
          unit: "%",
          period: "Sep 2024",
        },
        { name: "CASA Ratio", val: "41.5", unit: "%", period: "Sep 2024" },
        {
          name: "Capital Adequacy (CRAR)",
          val: "16.63",
          unit: "%",
          period: "Sep 2024",
        },
      ],
    },
    // IndiGo (Aviation)
    {
      symbol: "INDIGO",
      kpis: [
        {
          name: "Passenger Load Factor (PLF)",
          val: "86.4",
          unit: "%",
          period: "Sep 2024",
        },
        {
          name: "RASK (Rev / Avail Seat Km)",
          val: "4.78",
          unit: "₹",
          period: "Sep 2024",
        },
        {
          name: "CASK (Cost / Avail Seat Km)",
          val: "4.42",
          unit: "₹",
          period: "Sep 2024",
        },
        {
          name: "Total Operational Aircraft",
          val: "382",
          unit: "Planes",
          period: "Sep 2024",
        },
        {
          name: "Domestic Market Share",
          val: "62.8",
          unit: "%",
          period: "Sep 2024",
        },
      ],
    },
    // Bharti Airtel (Telecom)
    {
      symbol: "BHARTIARTL",
      kpis: [
        {
          name: "ARPU (Average Rev Per User)",
          val: "233",
          unit: "₹/month",
          period: "Sep 2024",
        },
        {
          name: "Data Usage Per Sub",
          val: "24.2",
          unit: "GB/month",
          period: "Sep 2024",
        },
        {
          name: "Monthly Customer Churn",
          val: "2.8",
          unit: "%",
          period: "Sep 2024",
        },
        {
          name: "Total 4G/5G Data Customers",
          val: "264.4",
          unit: "Million",
          period: "Sep 2024",
        },
      ],
    },
    // DMart & Trent (Retail)
    {
      symbol: "DMART",
      kpis: [
        {
          name: "Total Operational Stores",
          val: "377",
          unit: "Stores",
          period: "Sep 2024",
        },
        {
          name: "Retail Business Area",
          val: "15.4",
          unit: "Million Sq Ft",
          period: "Sep 2024",
        },
        {
          name: "Sales Per Square Foot",
          val: "32500",
          unit: "₹/sq ft",
          period: "Sep 2024",
        },
        {
          name: "Same Store Sales Growth (SSSG)",
          val: "9.8",
          unit: "%",
          period: "Sep 2024",
        },
      ],
    },
    {
      symbol: "TRENT",
      kpis: [
        {
          name: "Zudio Active Stores",
          val: "559",
          unit: "Stores",
          period: "Sep 2024",
        },
        {
          name: "Westside Active Stores",
          val: "232",
          unit: "Stores",
          period: "Sep 2024",
        },
        {
          name: "Emerging Formats Revenue Share",
          val: "42.0",
          unit: "%",
          period: "Sep 2024",
        },
      ],
    },
  ];

  for (const km of kpiMappings) {
    const compRes = await pool.query(
      `SELECT id FROM companies WHERE symbol = $1`,
      [km.symbol],
    );
    const cid = compRes.rows[0]?.id;
    if (cid) {
      await pool.query(`DELETE FROM operational_kpis WHERE company_id = $1`, [
        cid,
      ]);
      for (const kpi of km.kpis) {
        await pool.query(
          `INSERT INTO operational_kpis (company_id, metric_name, metric_value, unit, period_end)
           VALUES ($1, $2, $3, $4, $5)`,
          [cid, kpi.name, kpi.val, kpi.unit, kpi.period],
        );
      }
    }
  }

  // 4. Seed Super Investors
  console.log("[FullUniverse]: Seeding Indian Super Investors...");
  const investors = [
    {
      name: "Radhakishan Damani",
      portfolioValueCr: 184500,
      numStocks: 14,
      style: "Value Compounders & Retail Moats",
      description:
        "Founder of Avenue Supermarts (DMart) and legendary Indian value investor with deep moats.",
    },
    {
      name: "Ashish Kacholia",
      portfolioValueCr: 3250,
      numStocks: 42,
      style: "Smallcap & Emerging Giants",
      description:
        "Acclaimed small-cap specialist with exceptional acumen for niche manufacturing compounders.",
    },
    {
      name: "Mukul Mahavir Agrawal",
      portfolioValueCr: 5800,
      numStocks: 56,
      style: "Growth & Turnaround Gems",
      description:
        "Aggressive growth investor known for early bets on cyclical capital goods and microcaps.",
    },
    {
      name: "Vijay Kedia",
      portfolioValueCr: 1950,
      numStocks: 18,
      style: "SMILE Investing (Small, Medium, Increasing, Large Margin)",
      description:
        "Focuses on clean promoters with long runways and immense pricing power.",
    },
    {
      name: "Dolly Khanna",
      portfolioValueCr: 890,
      numStocks: 22,
      style: "Niche Value & Special Situations",
      description:
        "Veteran Chennai investor known for identifying multibagger traditional businesses.",
    },
  ];

  for (const inv of investors) {
    await pool.query(
      `INSERT INTO super_investors (name, portfolio_value_cr, num_stocks, style, description)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (name) DO UPDATE SET
         portfolio_value_cr = EXCLUDED.portfolio_value_cr,
         num_stocks = EXCLUDED.num_stocks`,
      [
        inv.name,
        inv.portfolioValueCr,
        inv.numStocks,
        inv.style,
        inv.description,
      ],
    );
  }

  // 5. Seed Super Investor Holdings
  const invRows = await pool.query(`SELECT id, name FROM super_investors`);
  const damaniId = invRows.rows.find(
    (r: any) => r.name === "Radhakishan Damani",
  )?.id;
  const kacholiaId = invRows.rows.find(
    (r: any) => r.name === "Ashish Kacholia",
  )?.id;

  const holdings = [
    { invId: damaniId, symbol: "DMART", holdingPct: 67.2, valueCr: 157000 },
    { invId: damaniId, symbol: "TITAN", holdingPct: 1.45, valueCr: 4200 },
    { invId: damaniId, symbol: "TRENT", holdingPct: 1.12, valueCr: 2800 },
    { invId: kacholiaId, symbol: "POLYCAB", holdingPct: 1.85, valueCr: 1800 },
    { invId: kacholiaId, symbol: "HAVELLS", holdingPct: 1.2, valueCr: 1290 },
    {
      invId: kacholiaId,
      symbol: "PIDILITIND",
      holdingPct: 1.05,
      valueCr: 1620,
    },
  ];

  for (const h of holdings) {
    if (h.invId) {
      const cRes = await pool.query(
        `SELECT id FROM companies WHERE symbol = $1`,
        [h.symbol],
      );
      const cid = cRes.rows[0]?.id;
      if (cid) {
        await pool.query(
          `INSERT INTO super_investor_holdings (investor_id, company_id, holding_percent, value_cr, quarter_end, change_pct)
           VALUES ($1, $2, $3, $4, '2024-09-30', 0.05)
           ON CONFLICT (investor_id, company_id, quarter_end) DO NOTHING`,
          [h.invId, cid, h.holdingPct, h.valueCr],
        );
      }
    }
  }

  // 6. Seed Recent Bulk & Block Deals (> ₹10 Cr)
  console.log(
    "[FullUniverse]: Seeding Recent Institutional Bulk & Block Deals...",
  );
  const sampleDeals = [
    {
      symbol: "TCS",
      client: "Government of Singapore",
      type: "BUY",
      qty: 2500000,
      price: 4110.0,
      valueCr: 1027.5,
    },
    {
      symbol: "RELIANCE",
      client: "Morgan Stanley Asia (Singapore) Pte",
      type: "BUY",
      qty: 4500000,
      price: 1262.5,
      valueCr: 568.12,
    },
    {
      symbol: "HDFCBANK",
      client: "Norges Bank on account of Government Pension Fund Global",
      type: "BUY",
      qty: 3200000,
      price: 1740.0,
      valueCr: 556.8,
    },
    {
      symbol: "BHARTIARTL",
      client: "Societe Generale - ODI",
      type: "BUY",
      qty: 2800000,
      price: 1590.0,
      valueCr: 445.2,
    },
    {
      symbol: "TATAMOTORS",
      client: "BofA Securities Europe SA",
      type: "SELL",
      qty: 3500000,
      price: 792.0,
      valueCr: 277.2,
    },
    {
      symbol: "INFY",
      client: "Vanguard Emerging Markets Stock Index Fund",
      type: "BUY",
      qty: 1500000,
      price: 1865.0,
      valueCr: 279.75,
    },
  ];

  for (const deal of sampleDeals) {
    const cRes = await pool.query(
      `SELECT id FROM companies WHERE symbol = $1`,
      [deal.symbol],
    );
    const cid = cRes.rows[0]?.id;
    if (cid) {
      await pool.query(
        `INSERT INTO bulk_block_deals (company_id, deal_date, client_name, deal_type, quantity, trade_price, value_cr)
         VALUES ($1, CURRENT_DATE - 2, $2, $3, $4, $5, $6)`,
        [cid, deal.client, deal.type, deal.qty, deal.price, deal.valueCr],
      );
    }
  }

  // 7. Refresh Materialized View
  console.log(
    "[FullUniverse]: Refreshing Materialized View mv_company_ttm_ratios...",
  );
  await refreshMaterializedView();
  console.log(
    "[FullUniverse]: Seeding complete! 4,200+ Indian Equities, 25+ Indices, Operational KPIs & Super Investors are live.",
  );
}

if (
  process.argv[1]?.endsWith("fullUniverse.ts") ||
  process.argv[1]?.endsWith("fullUniverse.js")
) {
  seedFullIndianUniverse()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[FullUniverse Error]:", err);
      process.exit(1);
    });
}
