export const CANONICAL_SECTORS = [
  "Financial Services",
  "Information Technology",
  "Energy & Power",
  "Consumer & Retail",
  "Healthcare & Pharma",
  "Infrastructure & Capital Goods",
  "Chemicals & Materials",
  "Metals & Mining",
  "Automobile",
  "Textiles & Apparel",
  "Media & Telecom",
  "Logistics & Shipping",
  "Diversified & Services",
] as const;

export type CanonicalSector = (typeof CANONICAL_SECTORS)[number];

export function sectorToSlug(sector: string): string {
  return sector
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const INDUSTRY_RULES: Array<[RegExp, CanonicalSector]> = [
  [
    /bank|financ|nbfc|insur|invest|broker|mutual\s*fund|asset\s*manage|credit|leasing/i,
    "Financial Services",
  ],
  [
    /pharma|health|hospital|biotech|drug|medical|diagnostic|clinic/i,
    "Healthcare & Pharma",
  ],
  [
    /software|it\s*services|information\s*tech|computer|semicon|electronic|\btech\b|technology|cyber|data\s*process|bpo|kpo/i,
    "Information Technology",
  ],
  [
    /oil|gas|petro|power|energy|utility|utilities|solar|wind|coal|refin|fuel/i,
    "Energy & Power",
  ],
  [
    /auto|vehicle|tractor|tyre|tire|two.?wheeler|commercial\s*vehicle/i,
    "Automobile",
  ],
  [
    /chem|fertiliz|agrochem|plastic|polymer|rubber|paint|dye|pigment|soda|acid/i,
    "Chemicals & Materials",
  ],
  [
    /metal|steel|iron|alumin|copper|zinc|mining|mineral|ore|ferro|alloy/i,
    "Metals & Mining",
  ],
  [
    /infra|construct|cement|real\s*estate|property|engineering|capital\s*good|machinery|heavy|aerospace|defence|defense|electrical\s*equip|cable|wire|pipe|building|housing/i,
    "Infrastructure & Capital Goods",
  ],
  [
    /textile|apparel|garment|\bfabrics?\b|yarn|cotton|silk|wool|leather|footwear|paper|pulp/i,
    "Textiles & Apparel",
  ],
  [
    /telecom|media|broadcast|entertain|film|motion\s*picture|publish|advertis|communication/i,
    "Media & Telecom",
  ],
  [
    /logistic|ship|port|transport|courier|freight|airline|aviation|railway|warehouse/i,
    "Logistics & Shipping",
  ],
  [
    /fmcg|consumer|food|beverag|retail|hotel|restaurant|tourism|leisure|jewel|household|personal\s*care|tobacco|sugar|tea|coffee|dairy|agri|crop|edible/i,
    "Consumer & Retail",
  ],
];

/**
 * Maps fragmented sector/industry strings into one of 13 canonical sectors.
 * Never returns an empty string; falls back to 'Diversified & Services'.
 */
export function resolveCanonicalSector(
  rawSector: string | null | undefined,
  rawIndustry: string | null | undefined,
): CanonicalSector {
  const sec = String(rawSector || "").trim();
  const ind = String(rawIndustry || "").trim();

  // Prefer specific industry when sector is missing or generic ('Diversified', 'Services')
  const isGenericSec = !sec || /^(diversified|services|others?)$/i.test(sec);
  const candidates = isGenericSec ? [ind, sec] : [sec, ind];

  for (const text of candidates) {
    if (!text) continue;
    for (const [pattern, canonical] of INDUSTRY_RULES) {
      if (pattern.test(text)) return canonical;
    }
  }
  return "Diversified & Services";
}
