import { SupplyChainChokepoint } from "../globalMarketsTypes";

export const SUPPLY_CHAIN_CHOKEPOINTS: SupplyChainChokepoint[] = [
  {
    name: "Bab el-Mandeb / Red Sea & Suez Canal",
    location: "Yemen / Egypt",
    globalMaritimeTradeSharePct: 12.0,
    currentStatus: "DISRUPTED / HIGH RISK",
    freightImpactEstimate: "+40-60% shipping freight cost on Asia-to-Europe routes due to Cape of Good Hope rerouting.",
    affectedIndianSectors: ["Textile Exporters", "Specialty Chemicals", "Auto Ancillaries", "Basmati Rice Exporters"],
  },
  {
    name: "Strait of Hormuz",
    location: "Oman / Iran / UAE",
    globalMaritimeTradeSharePct: 21.0,
    currentStatus: "CONGESTED",
    freightImpactEstimate: "Critical chokepoint for ~65% of India crude oil imports and LPG shipments.",
    affectedIndianSectors: ["Oil Marketing Companies (OMCs)", "Petrochemicals", "Fertilizers"],
  },
  {
    name: "Strait of Malacca",
    location: "Singapore / Malaysia / Indonesia",
    globalMaritimeTradeSharePct: 25.0,
    currentStatus: "NORMAL",
    freightImpactEstimate: "Primary maritime corridor for India trade with China, Japan, Korea, and Southeast Asia.",
    affectedIndianSectors: ["Electronics Components", "Coal Imports", "Palm Oil"],
  },
  {
    name: "Panama Canal",
    location: "Central America",
    globalMaritimeTradeSharePct: 5.0,
    currentStatus: "NORMAL",
    freightImpactEstimate: "Water levels stabilized; daily ship transits recovered to 36 slots/day.",
    affectedIndianSectors: ["US East Coast Grain & LNG Imports"],
  },
];
