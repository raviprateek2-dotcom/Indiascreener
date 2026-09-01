/**
 * 3-Tier Sub-Industry Taxonomy for Indian Listed Equities
 *
 * Hierarchy: Sector → Industry → Sub-Industry
 *
 * Design Principles (CLAUDE.md):
 *  - Pure data module — no JSX, no CSS, no hex colours.
 *  - All symbol lists are representative samples; production data should come
 *    from a backend endpoint that returns the full universe per sub-industry.
 *  - SEBI-compliant: no buy/sell recommendation language in descriptions.
 */

export interface SubIndustry {
  /** Machine-readable slug for routing */
  slug: string;
  /** Display name */
  label: string;
  /** Short description of what companies in this sub-industry do */
  description: string;
  /** Representative NSE symbols (not exhaustive) */
  sampleSymbols: string[];
}

export interface Industry {
  slug: string;
  label: string;
  subIndustries: SubIndustry[];
}

export interface Sector {
  slug: string;
  label: string;
  industries: Industry[];
}

export const TAXONOMY: Sector[] = [
  {
    slug: "financials",
    label: "Financials",
    industries: [
      {
        slug: "banks",
        label: "Banks",
        subIndustries: [
          {
            slug: "large-cap-banks",
            label: "Large-Cap Banks",
            description: "Systemically important scheduled commercial banks with Nifty 50/100 presence.",
            sampleSymbols: ["HDFCBANK", "ICICIBANK", "SBIN", "KOTAKBANK", "AXISBANK"],
          },
          {
            slug: "small-finance-banks",
            label: "Small Finance Banks",
            description: "RBI-licensed SFBs serving underbanked segments — microfinance, rural, and MSME credit.",
            sampleSymbols: ["AUBANK", "EQUITASBNK", "SURYODAY", "UJJIVANSFB"],
          },
        ],
      },
      {
        slug: "nbfc",
        label: "NBFC",
        subIndustries: [
          {
            slug: "housing-finance",
            label: "Housing Finance (HFC)",
            description: "NHB-regulated entities offering home loans and LAP to retail and affordable segments.",
            sampleSymbols: ["LICHSGFIN", "CANFINHOME", "HOMEFIRST", "AAVAS"],
          },
          {
            slug: "gold-loans",
            label: "Gold Loans",
            description: "Secured gold-collateralised consumer and MSME lending with rapid disbursement cycles.",
            sampleSymbols: ["MUTHOOTFIN", "MANAPPURAM"],
          },
          {
            slug: "microfinance",
            label: "Microfinance (MFI)",
            description: "NBFC-MFIs extending group-based unsecured credit to low-income borrowers (JLG model).",
            sampleSymbols: ["CREDITACC", "SPANDANA", "ARMANFIN"],
          },
          {
            slug: "consumer-lending",
            label: "Consumer & Retail Lending",
            description: "Consumer durables finance, personal loans, credit cards, and retail BNPL.",
            sampleSymbols: ["BAJFINANCE", "CHOLAFIN", "SHRIRAMFIN"],
          },
        ],
      },
      {
        slug: "insurance",
        label: "Insurance",
        subIndustries: [
          {
            slug: "life-insurance",
            label: "Life Insurance",
            description: "IRDAI-regulated life insurers offering protection, ULIP, and annuity products.",
            sampleSymbols: ["LICI", "HDFCLIFE", "SBILIFE", "ICICIPRULI"],
          },
          {
            slug: "general-insurance",
            label: "General / Health Insurance",
            description: "Non-life insurers covering motor, health, property, and commercial lines.",
            sampleSymbols: ["NIACL", "GICRE", "STARHEALTH", "NUVOCO"],
          },
        ],
      },
    ],
  },
  {
    slug: "healthcare",
    label: "Healthcare",
    industries: [
      {
        slug: "pharmaceuticals",
        label: "Pharmaceuticals",
        subIndustries: [
          {
            slug: "api-formulations",
            label: "API / Bulk Drugs",
            description: "Manufacturers of Active Pharmaceutical Ingredients exported to regulated markets (US, EU).",
            sampleSymbols: ["DIVIS", "LAURUS", "AARTI-DRUGS", "SOLARA"],
          },
          {
            slug: "cdmo",
            label: "CDMO / Contract Manufacturing",
            description: "Contract Development and Manufacturing Organisations providing outsourced synthesis and fill-finish.",
            sampleSymbols: ["DIVI", "PIRAMALPHA", "SUVEN"],
          },
          {
            slug: "branded-formulations",
            label: "Branded Formulations (Domestic)",
            description: "Prescription pharmaceutical companies selling branded generics to the domestic Indian market.",
            sampleSymbols: ["SUNPHARMA", "CIPLA", "TORNTPHARM", "AUROPHARMA", "ABBOTINDIA"],
          },
          {
            slug: "specialty-pharma",
            label: "Specialty & Innovator Pharma",
            description: "R&D-driven companies with NDA filings, novel drug delivery systems, or complex generics.",
            sampleSymbols: ["BIOCON", "GLENMARK", "NATCOPHARM"],
          },
        ],
      },
      {
        slug: "hospitals",
        label: "Hospitals & Healthcare Services",
        subIndustries: [
          {
            slug: "multispecialty-hospitals",
            label: "Multi-Specialty Hospital Chains",
            description: "Corporate hospital networks operating tertiary and quaternary care across metros.",
            sampleSymbols: ["APOLLOHOSP", "FORTIS", "MAXHEALTH", "KIMS"],
          },
          {
            slug: "diagnostics",
            label: "Diagnostics & Pathology",
            description: "Standalone diagnostic chains offering imaging, pathology, and preventive health packages.",
            sampleSymbols: ["METROPOLIS", "DRREDDY", "KRSNAA", "VIJAYALAB"],
          },
        ],
      },
    ],
  },
  {
    slug: "information-technology",
    label: "Information Technology",
    industries: [
      {
        slug: "it-services",
        label: "IT Services",
        subIndustries: [
          {
            slug: "large-cap-it",
            label: "Tier-1 IT (>USD 2B Revenue)",
            description: "Large global IT services providers with diversified BFSI, retail, and manufacturing verticals.",
            sampleSymbols: ["TCS", "INFY", "WIPRO", "HCLTECH", "TECHM"],
          },
          {
            slug: "mid-cap-it",
            label: "Mid-Cap IT (USD 200M–2B)",
            description: "Mid-tier IT firms with niche vertical depth or geographic concentration.",
            sampleSymbols: ["MPHASIS", "LTIM", "PERSISTENT", "COFORGE", "BIRLASOFT"],
          },
          {
            slug: "product-saas",
            label: "Product / SaaS",
            description: "Software product companies and SaaS platforms listed in India.",
            sampleSymbols: ["HAPPSTMNDS", "KPIGREEN", "ROUTE"],
          },
        ],
      },
    ],
  },
  {
    slug: "consumer-discretionary",
    label: "Consumer Discretionary",
    industries: [
      {
        slug: "automobiles",
        label: "Automobiles",
        subIndustries: [
          {
            slug: "passenger-vehicles",
            label: "Passenger Vehicles",
            description: "OEMs manufacturing cars and SUVs for the domestic retail market.",
            sampleSymbols: ["MARUTI", "TATAMOTORS", "M&M", "HYUNDAI"],
          },
          {
            slug: "two-wheelers",
            label: "Two-Wheelers",
            description: "Mass-market two-wheeler OEMs with dominant rural and semi-urban distribution.",
            sampleSymbols: ["HEROMOTOCO", "BAJAJ-AUTO", "TVSMOTORS", "EICHERMOT"],
          },
          {
            slug: "auto-ancillaries",
            label: "Auto Ancillaries / Components",
            description: "Tier-1 and Tier-2 component suppliers across drivetrain, body, and electrical systems.",
            sampleSymbols: ["MOTHERSON", "BOSCHLTD", "BHARATFORG", "SUNDRMFAST"],
          },
          {
            slug: "ev-ev-battery",
            label: "Electric Vehicles & EV Components",
            description: "EV OEMs, battery pack assemblers, and charging infrastructure companies.",
            sampleSymbols: ["OLECTRA", "GREENPANEL", "EXIDEIND", "AMARA"],
          },
        ],
      },
      {
        slug: "retail",
        label: "Retail & Lifestyle",
        subIndustries: [
          {
            slug: "organised-retail",
            label: "Organised Retail",
            description: "Multi-format hypermarkets, supermarkets, and value retail chains.",
            sampleSymbols: ["DMART", "TRENT", "VMART", "SPENCERS"],
          },
          {
            slug: "fashion-apparel",
            label: "Fashion & Apparel",
            description: "Branded apparel, footwear, and accessories retailers.",
            sampleSymbols: ["PAGEIND", "ABFRL", "RUPA", "KPRMILL"],
          },
          {
            slug: "qsr",
            label: "Quick Service Restaurants (QSR)",
            description: "Listed QSR franchisee operators and homegrown fast-food chains.",
            sampleSymbols: ["JUBLFOOD", "DEVYANI", "SAPPHIRE", "WESTLIFE"],
          },
        ],
      },
    ],
  },
  {
    slug: "energy",
    label: "Energy",
    industries: [
      {
        slug: "oil-gas",
        label: "Oil & Gas",
        subIndustries: [
          {
            slug: "upstream",
            label: "Upstream Exploration & Production",
            description: "Hydrocarbon E&P companies with domestic and overseas acreage.",
            sampleSymbols: ["ONGC", "OIL", "CAIRN"],
          },
          {
            slug: "downstream-refining",
            label: "Downstream Refining & Marketing",
            description: "PSU and private oil refiners and fuel retailers.",
            sampleSymbols: ["RELIANCE", "IOC", "BPCL", "HPCL"],
          },
          {
            slug: "city-gas",
            label: "City Gas Distribution (CGD)",
            description: "CNG and PNG city gas distributors with exclusive zonal licences.",
            sampleSymbols: ["IGL", "MGL", "GUJGAS", "ATGL"],
          },
        ],
      },
      {
        slug: "renewables",
        label: "Renewables",
        subIndustries: [
          {
            slug: "solar",
            label: "Solar Power & EPC",
            description: "Utility-scale solar IPPs, rooftop developers, and solar EPC contractors.",
            sampleSymbols: ["ADANIGREEN", "NTPCGREEN", "SOLARINDS", "WEBSOL"],
          },
          {
            slug: "wind",
            label: "Wind Power",
            description: "Wind turbine manufacturers and wind farm developers/IPPs.",
            sampleSymbols: ["INOXWIND", "SUZLON", "TPWR"],
          },
        ],
      },
    ],
  },
  {
    slug: "industrials",
    label: "Industrials",
    industries: [
      {
        slug: "capital-goods",
        label: "Capital Goods & Engineering",
        subIndustries: [
          {
            slug: "heavy-engineering",
            label: "Heavy Engineering & Defence",
            description: "Capital equipment, industrial machinery, and defence platform manufacturers.",
            sampleSymbols: ["LT", "BHEL", "HAL", "BEL", "COCHINSHIP"],
          },
          {
            slug: "power-transmission",
            label: "Power Transmission & T&D",
            description: "Transformers, cables, switchgear, and power transmission equipment.",
            sampleSymbols: ["POWERGRID", "SIEMENS", "ABB", "CUMMINSIND", "KECL"],
          },
        ],
      },
      {
        slug: "logistics",
        label: "Logistics & Infrastructure",
        subIndustries: [
          {
            slug: "express-logistics",
            label: "Express & 3PL Logistics",
            description: "Road-express parcel, 3PL warehousing, and last-mile delivery operators.",
            sampleSymbols: ["DELHIVERY", "BLUEDART", "GATI", "MAHINDLOG"],
          },
          {
            slug: "ports",
            label: "Ports & Terminals",
            description: "Listed port trusts and private terminal concession operators.",
            sampleSymbols: ["ADANIPORTS", "JPPOWER", "ESCOMSUG"],
          },
        ],
      },
    ],
  },
];

/** Flat lookup: symbol → { sector, industry, subIndustry } */
export interface SymbolTaxonomyEntry {
  sectorSlug: string;
  sectorLabel: string;
  industrySlug: string;
  industryLabel: string;
  subIndustrySlug: string;
  subIndustryLabel: string;
}

let _index: Map<string, SymbolTaxonomyEntry> | null = null;

export function buildSymbolIndex(): Map<string, SymbolTaxonomyEntry> {
  if (_index) return _index;
  _index = new Map<string, SymbolTaxonomyEntry>();
  for (const sector of TAXONOMY) {
    for (const industry of sector.industries) {
      for (const si of industry.subIndustries) {
        for (const sym of si.sampleSymbols) {
          _index.set(sym, {
            sectorSlug: sector.slug,
            sectorLabel: sector.label,
            industrySlug: industry.slug,
            industryLabel: industry.label,
            subIndustrySlug: si.slug,
            subIndustryLabel: si.label,
          });
        }
      }
    }
  }
  return _index;
}

/** Find the sub-industry a given symbol belongs to (sample data) */
export function getSubIndustryForSymbol(symbol: string): SymbolTaxonomyEntry | null {
  const idx = buildSymbolIndex();
  return idx.get(symbol) ?? null;
}

/** Find a SubIndustry node by its slug */
export function findSubIndustry(subIndustrySlug: string): SubIndustry | null {
  for (const sector of TAXONOMY) {
    for (const industry of sector.industries) {
      const si = industry.subIndustries.find((s) => s.slug === subIndustrySlug);
      if (si) return si;
    }
  }
  return null;
}

/** All sub-industries flattened (useful for search/autocomplete) */
export function allSubIndustries(): (SubIndustry & { sectorLabel: string; industryLabel: string })[] {
  const result: (SubIndustry & { sectorLabel: string; industryLabel: string })[] = [];
  for (const sector of TAXONOMY) {
    for (const industry of sector.industries) {
      for (const si of industry.subIndustries) {
        result.push({ ...si, sectorLabel: sector.label, industryLabel: industry.label });
      }
    }
  }
  return result;
}
