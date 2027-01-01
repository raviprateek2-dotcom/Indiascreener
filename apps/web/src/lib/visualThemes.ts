export type CardTheme =
  | "card-theme-emerald"
  | "card-theme-crimson"
  | "card-theme-sapphire"
  | "card-theme-violet"
  | "card-theme-amber"
  | "card-theme-cyan"
  | "card-theme-magenta"
  | "card-theme-gold";

export type MotifKind =
  | "filter"
  | "shield"
  | "trend"
  | "layers"
  | "pie"
  | "table"
  | "bolt"
  | "grid"
  | "vault"
  | "chip"
  | "pulse"
  | "signal";

export interface VisualThemeSpec {
  theme: CardTheme;
  motif: MotifKind;
}

export function getSectorVisualTheme(sector: string): VisualThemeSpec {
  const s = sector.toLowerCase();
  if (s.includes("financ"))
    return { theme: "card-theme-sapphire", motif: "vault" };
  if (s.includes("energy") || s.includes("power"))
    return { theme: "card-theme-amber", motif: "bolt" };
  if (s.includes("infra") || s.includes("capital"))
    return { theme: "card-theme-gold", motif: "layers" };
  if (s.includes("tech") || s.includes("it"))
    return { theme: "card-theme-cyan", motif: "chip" };
  if (s.includes("consumer") || s.includes("retail"))
    return { theme: "card-theme-magenta", motif: "pie" };
  if (s.includes("health") || s.includes("pharma"))
    return { theme: "card-theme-emerald", motif: "pulse" };
  if (s.includes("auto"))
    return { theme: "card-theme-crimson", motif: "trend" };
  if (s.includes("media") || s.includes("telecom"))
    return { theme: "card-theme-violet", motif: "signal" };
  if (s.includes("metal") || s.includes("mining"))
    return { theme: "card-theme-gold", motif: "shield" };
  if (s.includes("chemical"))
    return { theme: "card-theme-emerald", motif: "filter" };
  if (s.includes("textile"))
    return { theme: "card-theme-magenta", motif: "grid" };
  if (s.includes("logistic"))
    return { theme: "card-theme-cyan", motif: "trend" };
  return { theme: "card-theme-sapphire", motif: "layers" };
}

export function getScreenVisualTheme(name: string): VisualThemeSpec {
  const s = name.toLowerCase();
  if (s.includes("magic") || s.includes("dividend"))
    return { theme: "card-theme-gold", motif: "bolt" };
  if (s.includes("debt") || s.includes("piotroski") || s.includes("quality"))
    return { theme: "card-theme-emerald", motif: "shield" };
  if (s.includes("value") || s.includes("bargain") || s.includes("low p/e"))
    return { theme: "card-theme-sapphire", motif: "vault" };
  if (s.includes("margin") || s.includes("operating"))
    return { theme: "card-theme-amber", motif: "pie" };
  if (s.includes("growth") || s.includes("compound"))
    return { theme: "card-theme-cyan", motif: "trend" };
  return { theme: "card-theme-violet", motif: "filter" };
}

export function getArticleVisualTheme(category: string): VisualThemeSpec {
  const s = category.toLowerCase();
  if (s.includes("forensic"))
    return { theme: "card-theme-crimson", motif: "shield" };
  if (s.includes("valuation"))
    return { theme: "card-theme-sapphire", motif: "trend" };
  if (s.includes("sector"))
    return { theme: "card-theme-violet", motif: "layers" };
  if (s.includes("mood") || s.includes("market"))
    return { theme: "card-theme-emerald", motif: "pulse" };
  return { theme: "card-theme-amber", motif: "table" };
}

export function getForumVisualTheme(category: string): VisualThemeSpec {
  const s = category.toLowerCase();
  if (s.includes("thesis"))
    return { theme: "card-theme-emerald", motif: "trend" };
  if (s.includes("earning"))
    return { theme: "card-theme-sapphire", motif: "table" };
  if (s.includes("valuation"))
    return { theme: "card-theme-violet", motif: "pie" };
  return { theme: "card-theme-amber", motif: "signal" };
}
