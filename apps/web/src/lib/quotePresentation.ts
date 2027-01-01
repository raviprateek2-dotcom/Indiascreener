// Market-session state describes the exchange, not the freshness of a quote.
// Display only source observation evidence; a 15s polling interval is not a
// real-time data guarantee, and updatedAt is a fetch timestamp, not a trade.
export interface QuoteObservation {
  price: number | null;
  available?: boolean;
  source?: string;
  asOfDate?: string | null;
  exchangeTime?: string | null;
  changePct?: number | null;
}

export function hasObservedPrice(quote?: QuoteObservation | null): boolean {
  return Boolean(
    quote &&
    quote.available !== false &&
    typeof quote.price === "number" &&
    Number.isFinite(quote.price) &&
    quote.price > 0,
  );
}

export function quoteObservationLabel(quote?: QuoteObservation | null): string {
  if (!hasObservedPrice(quote)) return "Quote unavailable";
  const date = quote?.asOfDate || "date unreported";
  if (quote?.source === "DB EOD Fallback") return `EOD · ${date}`;
  return `Provider quote · ${date}`;
}
