export function createStockSlug(symbol: string, name?: string): string {
  if (!name) return symbol;
  const normalizedName = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
  return `${symbol}-${normalizedName}`;
}

export function parseSymbolFromSlug(slug: string): string {
  const decoded = decodeURIComponent(slug).trim();
  const upper = decoded.toUpperCase();

  const knownAliases: Record<string, string> = {
    "M-AND-M": "M&M",
    "M-AND-MFIN": "M&MFIN",
    "L-AND-TFH": "L&TFH",
  };
  for (const [alias, canonical] of Object.entries(knownAliases)) {
    if (upper === alias || upper.startsWith(`${alias}-`)) {
      return canonical;
    }
  }

  const knownDashSymbols = ["BAJAJ-AUTO", "NAM-INDIA", "MCDOWELL-N"];
  for (const sym of knownDashSymbols) {
    if (upper === sym || upper.startsWith(`${sym}-`)) {
      return sym;
    }
  }
  const parts = decoded.split(/-(?=[a-z])/);
  return (parts[0] || decoded).toUpperCase();
}
