/**
 * Short, widely-quoted market aphorisms shown subtly across the app (loading
 * screens, empty states, quiet corners). Kept to brief, attributed sayings —
 * the kind long in common circulation — so a reader picks up a little wisdom
 * while they wait, without it ever getting in the way.
 */
export interface MarketSaying {
  quote: string;
  author: string;
}

export const MARKET_SAYINGS: readonly MarketSaying[] = [
  { quote: "Be fearful when others are greedy, and greedy when others are fearful.", author: "Warren Buffett" },
  { quote: "Price is what you pay. Value is what you get.", author: "Warren Buffett" },
  { quote: "In the short run, the market is a voting machine; in the long run, a weighing machine.", author: "Benjamin Graham" },
  { quote: "The stock market is a device for transferring money from the impatient to the patient.", author: "Warren Buffett" },
  { quote: "Know what you own, and know why you own it.", author: "Peter Lynch" },
  { quote: "The investor's chief problem — and even his worst enemy — is likely to be himself.", author: "Benjamin Graham" },
  { quote: "Risk comes from not knowing what you're doing.", author: "Warren Buffett" },
  { quote: "The four most dangerous words in investing are: 'this time it's different.'", author: "John Templeton" },
  { quote: "Bull markets are born on pessimism, grow on skepticism, mature on optimism, and die on euphoria.", author: "John Templeton" },
  { quote: "Markets can remain irrational longer than you can remain solvent.", author: "John Maynard Keynes" },
  { quote: "An investment in knowledge pays the best interest.", author: "Benjamin Franklin" },
  { quote: "Wide diversification is only required when investors do not understand what they are doing.", author: "Warren Buffett" },
  { quote: "The big money is not in the buying and the selling, but in the waiting.", author: "Charlie Munger" },
  { quote: "Emotional investment is a sure way to make a loss in the stock market.", author: "Rakesh Jhunjhunwala" },
  { quote: "Time in the market beats timing the market.", author: "Investing adage" },
  { quote: "Cut your losses short and let your winners run.", author: "Trading adage" },
];

/** A stable pick for SSR (index 0), so the client can rotate after hydration. */
export function sayingAt(index: number): MarketSaying {
  return MARKET_SAYINGS[((index % MARKET_SAYINGS.length) + MARKET_SAYINGS.length) % MARKET_SAYINGS.length];
}
