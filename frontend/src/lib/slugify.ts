export function createStockSlug(symbol: string, name?: string): string {
  if (!name) return symbol;
  const normalizedName = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
  return `${symbol}-${normalizedName}`;
}
