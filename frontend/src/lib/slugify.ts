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
  const knownDashSymbols = ["BAJAJ-AUTO", "NAM-INDIA"];
  for (const sym of knownDashSymbols) {
    if (upper === sym || upper.startsWith(`${sym}-`)) {
      return sym;
    }
  }
  const parts = decoded.split(/-(?=[a-z])/);
  return (parts[0] || decoded).toUpperCase();
}
