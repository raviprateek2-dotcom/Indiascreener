import { GlobalMegaThemeItem } from "../globalMarketsTypes";

export const GLOBAL_MEGA_THEMES: GlobalMegaThemeItem[] = [
  {
    id: "genai_infrastructure",
    title: "Generative AI Infrastructure & Compute",
    globalMarketSizeUsdTrillions: 1.8,
    cagrExpectationPct: 32.4,
    catalystDescription: "Global capex shift toward GPU clusters, custom silicon, high-bandwidth memory (HBM), and AI software orchestration.",
    globalMarketLeaders: [
      { name: "Nvidia Corp", ticker: "NVDA", country: "United States" },
      { name: "Taiwan Semiconductor (TSMC)", ticker: "2330.TW", country: "Taiwan" },
      { name: "ASML Holding", ticker: "ASML", country: "Netherlands" },
      { name: "Microsoft Corp", ticker: "MSFT", country: "United States" },
    ],
    indianListedWinners: [
      { symbol: "TCS", name: "Tata Consultancy Services", valueChainRole: "AI Enterprise Systems Integration", upsideDriver: "Enterprise AI deal wins and multi-cloud transformation contracts." },
      { symbol: "INFY", name: "Infosys Ltd", valueChainRole: "Generative AI Platform Topaz", upsideDriver: "Large deal TCV expansion and productivity acceleration." },
      { symbol: "PERSISTENT", name: "Persistent Systems", valueChainRole: "Custom AI Agent Architecture", upsideDriver: "High-growth midcap software engineering pipeline." },
    ],
  },
  {
    id: "energy_transition",
    title: "Energy Transition, Grid Upgrades & Critical Minerals",
    globalMarketSizeUsdTrillions: 4.2,
    cagrExpectationPct: 18.6,
    catalystDescription: "Global decarbonization, renewable capacity additions (Solar/Wind), High-Voltage Direct Current (HVDC) transmission lines, and battery energy storage.",
    globalMarketLeaders: [
      { name: "NextEra Energy", ticker: "NEE", country: "United States" },
      { name: "Schneider Electric", ticker: "SU.PA", country: "France" },
      { name: "Contemporary Amperex (CATL)", ticker: "300750.SZ", country: "China" },
      { name: "Freeport-McMoRan (Copper)", ticker: "FCX", country: "United States" },
    ],
    indianListedWinners: [
      { symbol: "POWERGRID", name: "Power Grid Corp of India", valueChainRole: "Inter-State HVDC Green Corridors", upsideDriver: "Rs 2.2 Lakh Cr transmission capex pipeline." },
      { symbol: "NTPC", name: "NTPC Green Energy Ltd", valueChainRole: "Renewable Generation Utility", upsideDriver: "Targeting 60GW clean energy capacity by 2032." },
      { symbol: "SUZLON", name: "Suzlon Energy Ltd", valueChainRole: "Wind Turbine Generator (WTG) Manufacturing", upsideDriver: "Record 5.4GW wind order book." },
      { symbol: "HINDALCO", name: "Hindalco Industries", valueChainRole: "Copper & Lightweight Aluminum", upsideDriver: "EV and electrical grid structural metal demand." },
    ],
  },
  {
    id: "defense_rearmament",
    title: "Global Defense & Aerospace Rearmament",
    globalMarketSizeUsdTrillions: 2.6,
    cagrExpectationPct: 12.8,
    catalystDescription: "NATO countries raising defense budgets to >2% of GDP, Indo-Pacific deterrence, and global military modernization programs.",
    globalMarketLeaders: [
      { name: "Lockheed Martin", ticker: "LMT", country: "United States" },
      { name: "Rheinmetall AG", ticker: "RHM.DE", country: "Germany" },
      { name: "BAE Systems", ticker: "BA.L", country: "United Kingdom" },
    ],
    indianListedWinners: [
      { symbol: "HAL", name: "Hindustan Aeronautics Ltd", valueChainRole: "Fighter Jets & Attack Helicopters (Tejas, Prachand)", upsideDriver: "Rs 1.4 Lakh Cr sovereign order book & export orders." },
      { symbol: "BEL", name: "Bharat Electronics Ltd", valueChainRole: "Radars, Electronic Warfare & Avionics", upsideDriver: "Indigenous defense electronics content mandates." },
      { symbol: "SOLARINDS", name: "Solar Industries Ltd", valueChainRole: "Propellants, Warheads & Drone Munitions", upsideDriver: "High-margin defense export explosive contracts." },
    ],
  },
  {
    id: "glp1_biotech",
    title: "GLP-1 Weight Loss & Peptide Therapeutics",
    globalMarketSizeUsdTrillions: 0.85,
    cagrExpectationPct: 26.2,
    catalystDescription: "Semaglutide and Tirzepatide transforming obesity, diabetes, and cardiovascular therapy, creating unprecedented CDMO and API supply shortages.",
    globalMarketLeaders: [
      { name: "Novo Nordisk", ticker: "NVO", country: "Denmark" },
      { name: "Eli Lilly & Co", ticker: "LLY", country: "United States" },
    ],
    indianListedWinners: [
      { symbol: "BIOCON", name: "Biocon Ltd", valueChainRole: "Synthetic Peptide & Generic Liraglutide API", upsideDriver: "Commercial GLP-1 generic launches across global markets." },
      { symbol: "DIVISLAB", name: "Divis Laboratories", valueChainRole: "Custom Peptide Synthesis & API CDMO", upsideDriver: "Dedicated multi-million dollar API supply agreements." },
      { symbol: "SYNGENE", name: "Syngene International", valueChainRole: "Biologics Research & Development (CRMO)", upsideDriver: "Expanded clinical trial peptide pipeline." },
    ],
  },
  {
    id: "nuclear_energy",
    title: "Nuclear Power Renaissance & Small Modular Reactors (SMRs)",
    globalMarketSizeUsdTrillions: 0.95,
    cagrExpectationPct: 14.8,
    catalystDescription: "24/7 baseline clean power required for AI hyperscaler data centers, driving uranium spot prices and new reactor approvals.",
    globalMarketLeaders: [
      { name: "Constellation Energy", ticker: "CEG", country: "United States" },
      { name: "Cameco Corp (Uranium)", ticker: "CCJ", country: "Canada" },
    ],
    indianListedWinners: [
      { symbol: "LT", name: "Larsen & Toubro Ltd", valueChainRole: "Pressurized Heavy Water Reactor (PHWR) Vessels", upsideDriver: "Manufacturing 10 indigenous fleet reactors." },
      { symbol: "BHEL", name: "Bharat Heavy Electricals", valueChainRole: "Nuclear Steam Turbine Generators", upsideDriver: "Sole domestic supplier for nuclear secondary plants." },
    ],
  },
  {
    id: "china_plus_one",
    title: "China+1 Reshoring & Global Electronics EMS",
    globalMarketSizeUsdTrillions: 1.4,
    cagrExpectationPct: 19.5,
    catalystDescription: "Multinationals localizing manufacturing to India, Vietnam, and Mexico to build resilient, tariff-resistant supply chains.",
    globalMarketLeaders: [
      { name: "Hon Hai (Foxconn)", ticker: "2317.TW", country: "Taiwan" },
      { name: "Pegatron Corp", ticker: "4938.TW", country: "Taiwan" },
    ],
    indianListedWinners: [
      { symbol: "DIXON", name: "Dixon Technologies", valueChainRole: "Smartphones, IT Hardware, Telecom EMS", upsideDriver: "Capturing ~35% of Indian domestic smartphone assembly." },
      { symbol: "KAYNES", name: "Kaynes Technology", valueChainRole: "High-Spec Industrial & Aerospace PCBAs", upsideDriver: "Sanand OSAT semiconductor packaging plant." },
    ],
  },
  {
    id: "dedollarization_gold",
    title: "Central Bank De-Dollarization & Gold Reserve Accumulation",
    globalMarketSizeUsdTrillions: 16.5,
    cagrExpectationPct: 11.2,
    catalystDescription: "Central banks purchasing over 1,000 tonnes of gold annually for 3 consecutive years to diversify foreign exchange reserves.",
    globalMarketLeaders: [
      { name: "SPDR Gold Trust", ticker: "GLD", country: "United States" },
      { name: "Newmont Corp", ticker: "NEM", country: "United States" },
    ],
    indianListedWinners: [
      { symbol: "MUTHOOTFIN", name: "Muthoot Finance Ltd", valueChainRole: "Gold-Backed Retail Lending", upsideDriver: "Higher collateral values expand credit growth." },
      { symbol: "TITAN", name: "Titan Company Ltd", valueChainRole: "Organized Jewelry Retail Dominance", upsideDriver: "Consolidation of Rs 4 Lakh Cr jewelry market." },
    ],
  },
  {
    id: "aviation_supercycle",
    title: "Global Commercial Aviation & Airport Infrastructure",
    globalMarketSizeUsdTrillions: 1.2,
    cagrExpectationPct: 10.4,
    catalystDescription: "Post-pandemic travel demand surge combined with record 14,000+ aircraft order backlogs at Boeing and Airbus.",
    globalMarketLeaders: [
      { name: "Airbus SE", ticker: "AIR.PA", country: "France" },
      { name: "Boeing Co", ticker: "BA", country: "United States" },
      { name: "Delta Air Lines", ticker: "DAL", country: "United States" },
    ],
    indianListedWinners: [
      { symbol: "INDIGO", name: "InterGlobe Aviation Ltd", valueChainRole: "Leading Domestic & Regional Airline (62% Share)", upsideDriver: "500+ aircraft order delivery pipeline and international expansion." },
      { symbol: "GMRINFRA", name: "GMR Airports Infrastructure", valueChainRole: "Delhi, Hyderabad, Goa Airport Operations", upsideDriver: "Non-aeronautical retail and passenger traffic compounder." },
    ],
  },
];
