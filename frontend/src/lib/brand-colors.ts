/**
 * Company Brand Color System
 * Derives rich, harmonious theme colors and dynamic ambient backdrop gradients
 * based on the company symbol and logo palette.
 */

export interface CompanyBrandTheme {
  primary: string;
  secondary: string;
  glow: string;
  subtleGlow: string;
  gradient: string;
  borderGlow: string;
  accentBadge: string;
}

const KNOWN_BRAND_THEMES: Record<string, { primary: string; secondary: string }> = {
  TCS: { primary: "#0070BA", secondary: "#00C4FF" },
  RELIANCE: { primary: "#003A70", secondary: "#00BFA5" },
  HDFCBANK: { primary: "#004C8F", secondary: "#0099FF" },
  ICICIBANK: { primary: "#9B111E", secondary: "#F58220" },
  INFY: { primary: "#007CC3", secondary: "#00C0F3" },
  TATAMOTORS: { primary: "#1B365D", secondary: "#3B82F6" },
  ITC: { primary: "#800020", secondary: "#D4AF37" },
  BHARTIARTL: { primary: "#E60000", secondary: "#FF6B6B" },
  SBIN: { primary: "#00457C", secondary: "#00A3FF" },
  LT: { primary: "#E5A800", secondary: "#004D99" },
  KOTAKBANK: { primary: "#ED1C24", secondary: "#FF6584" },
  WIPRO: { primary: "#D62828", secondary: "#F77F00" },
  BAJFINANCE: { primary: "#003399", secondary: "#00A8FF" },
  MARUTI: { primary: "#003366", secondary: "#E60000" },
  HINDUNILVR: { primary: "#1E3A8A", secondary: "#38BDF8" },
  SUNPHARMA: { primary: "#EA580C", secondary: "#FBBF24" },
  TITAN: { primary: "#D4AF37", secondary: "#A16207" },
  ASIANPAINT: { primary: "#DC2626", secondary: "#F59E0B" },
  ZOMATO: { primary: "#E23744", secondary: "#FF6B6B" },
  PAYTM: { primary: "#002E6E", secondary: "#00BAF2" },
  NYKAA: { primary: "#FC2779", secondary: "#FF758F" },
  DMART: { primary: "#00875A", secondary: "#84CC16" },
  SWIGGY: { primary: "#FC8019", secondary: "#FDBA74" },
  ADANIENT: { primary: "#004B87", secondary: "#00A3E0" },
  ADANIPORTS: { primary: "#004B87", secondary: "#10B981" },
  NTPC: { primary: "#1E40AF", secondary: "#06B6D4" },
  POWERGRID: { primary: "#047857", secondary: "#10B981" },
  ONGC: { primary: "#B91C1C", secondary: "#F97316" },
  COALINDIA: { primary: "#374151", secondary: "#F59E0B" },
  HCLTECH: { primary: "#0284C7", secondary: "#38BDF8" },
  TECHM: { primary: "#B91C1C", secondary: "#EF4444" },
  AXISBANK: { primary: "#97144D", secondary: "#F43F5E" },
  INDUSINDBK: { primary: "#7F1D1D", secondary: "#EA580C" },
  BAJAJFINSV: { primary: "#003399", secondary: "#38BDF8" },
};

function hexToRgba(hex: string, alpha: number): string {
  const cleanHex = hex.replace("#", "");
  const num = parseInt(cleanHex, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function stringToHsl(str: string): { h: number; s: number; l: number } {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const h = Math.abs(hash) % 360;
  return { h, s: 75, l: 50 };
}

function hslToHex(h: number, s: number, l: number): string {
  l /= 100;
  const a = (s * Math.min(l, 1 - l)) / 100;
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

export function getCompanyBrandTheme(symbol: string): CompanyBrandTheme {
  const cleanSymbol = symbol.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");

  let primary: string;
  let secondary: string;

  if (KNOWN_BRAND_THEMES[cleanSymbol]) {
    primary = KNOWN_BRAND_THEMES[cleanSymbol].primary;
    secondary = KNOWN_BRAND_THEMES[cleanSymbol].secondary;
  } else {
    const hsl = stringToHsl(cleanSymbol || "EQUITY");
    primary = hslToHex(hsl.h, 75, 48);
    secondary = hslToHex((hsl.h + 35) % 360, 85, 58);
  }

  return {
    primary,
    secondary,
    glow: hexToRgba(primary, 0.18),
    subtleGlow: hexToRgba(secondary, 0.10),
    borderGlow: hexToRgba(primary, 0.35),
    accentBadge: hexToRgba(primary, 0.15),
    gradient: `linear-gradient(135deg, ${primary} 0%, ${secondary} 100%)`,
  };
}
