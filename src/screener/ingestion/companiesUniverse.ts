import type { GoldenCompanyData } from './goldenDataset.js';

export interface CompanySpec {
  symbol: string;
  name: string;
  isin: string;
  bseCode: string;
  nseSymbol: string;
  sector: string;
  industry: string;
  about: string;
  website: string;
  faceValue: number;
  currentPrice: number;
  high52w: number;
  low52w: number;
  marketCap: number; // ₹ Cr
  sharesOutstanding: number; // Cr
  baseSales: number; // in ₹ Cr (FY24)
  opmPercent: number;
  salesGrowth5Y: number; // %
  debtToEquity: number;
  taxRate: number; // %
  peMultiple: number;
  promoterHolding: number; // %
}

export const EXPANDED_UNIVERSE_SPECS: CompanySpec[] = [
  // --- Information Technology ---
  {
    symbol: 'TCS', name: 'Tata Consultancy Services Ltd', isin: 'INE467B01029', bseCode: '532540', nseSymbol: 'TCS',
    sector: 'Information Technology', industry: 'IT Services & Consulting',
    about: 'Tata Consultancy Services is an IT services, consulting and business solutions organization partnered with global enterprises for over 55 years.',
    website: 'https://www.tcs.com', faceValue: 1.0, currentPrice: 4120.50, high52w: 4585.90, low52w: 3313.00,
    marketCap: 1490800, sharesOutstanding: 361.8, baseSales: 240893, opmPercent: 26.7, salesGrowth5Y: 7.97, debtToEquity: 0.0, taxRate: 26.3, peMultiple: 31.4, promoterHolding: 71.8
  },
  {
    symbol: 'INFY', name: 'Infosys Ltd', isin: 'INE009A01021', bseCode: '500209', nseSymbol: 'INFY',
    sector: 'Information Technology', industry: 'IT Services & Consulting',
    about: 'Infosys is a global leader in next-generation digital services and consulting, operating in over 56 countries.',
    website: 'https://www.infosys.com', faceValue: 5.0, currentPrice: 1870.20, high52w: 1991.45, low52w: 1358.35,
    marketCap: 776500, sharesOutstanding: 415.2, baseSales: 153670, opmPercent: 23.8, salesGrowth5Y: 8.87, debtToEquity: 0.0, taxRate: 27.2, peMultiple: 28.8, promoterHolding: 14.7
  },
  {
    symbol: 'WIPRO', name: 'Wipro Ltd', isin: 'INE075A01022', bseCode: '507685', nseSymbol: 'WIPRO',
    sector: 'Information Technology', industry: 'IT Services & Consulting',
    about: 'Wipro Limited is a leading technology services and consulting company focused on building innovative solutions.',
    website: 'https://www.wipro.com', faceValue: 2.0, currentPrice: 565.40, high52w: 598.00, low52w: 375.00,
    marketCap: 295400, sharesOutstanding: 522.4, baseSales: 89760, opmPercent: 19.2, salesGrowth5Y: 6.8, debtToEquity: 0.2, taxRate: 24.5, peMultiple: 24.5, promoterHolding: 72.9
  },
  {
    symbol: 'HCLTECH', name: 'HCL Technologies Ltd', isin: 'INE860A01027', bseCode: '532281', nseSymbol: 'HCLTECH',
    sector: 'Information Technology', industry: 'IT Services & Consulting',
    about: 'HCLTech is a global technology company home to more than 224,000 people across 60 countries, delivering industry-leading capabilities.',
    website: 'https://www.hcltech.com', faceValue: 2.0, currentPrice: 1845.00, high52w: 1898.00, low52w: 1235.00,
    marketCap: 500600, sharesOutstanding: 271.3, baseSales: 109913, opmPercent: 22.1, salesGrowth5Y: 11.2, debtToEquity: 0.1, taxRate: 25.1, peMultiple: 29.5, promoterHolding: 60.8
  },
  {
    symbol: 'TECHM', name: 'Tech Mahindra Ltd', isin: 'INE669C01036', bseCode: '532755', nseSymbol: 'TECHM',
    sector: 'Information Technology', industry: 'IT Services & Consulting',
    about: 'Tech Mahindra represents the connected world, offering innovative customer-centric information technology experiences.',
    website: 'https://www.techmahindra.com', faceValue: 5.0, currentPrice: 1680.00, high52w: 1750.00, low52w: 1082.00,
    marketCap: 164200, sharesOutstanding: 97.7, baseSales: 51995, opmPercent: 12.8, salesGrowth5Y: 6.4, debtToEquity: 0.1, taxRate: 23.8, peMultiple: 42.0, promoterHolding: 35.1
  },
  {
    symbol: 'LTIM', name: 'LTIMindtree Ltd', isin: 'INE214T01019', bseCode: '540005', nseSymbol: 'LTIM',
    sector: 'Information Technology', industry: 'IT Services & Consulting',
    about: 'LTIMindtree is a global technology consulting and digital solutions company that enables enterprises across industries to reimagine business models.',
    website: 'https://www.ltimindtree.com', faceValue: 1.0, currentPrice: 5920.00, high52w: 6575.00, low52w: 4514.00,
    marketCap: 175400, sharesOutstanding: 29.6, baseSales: 35517, opmPercent: 18.5, salesGrowth5Y: 18.2, debtToEquity: 0.05, taxRate: 25.4, peMultiple: 36.2, promoterHolding: 68.6
  },

  // --- Banking & Financial Services ---
  {
    symbol: 'HDFCBANK', name: 'HDFC Bank Ltd', isin: 'INE040A01034', bseCode: '500180', nseSymbol: 'HDFCBANK',
    sector: 'Financial Services', industry: 'Private Sector Bank',
    about: 'HDFC Bank is India’s largest private sector bank offering banking products and financial services to over 85 million customers.',
    website: 'https://www.hdfcbank.com', faceValue: 1.0, currentPrice: 1780.00, high52w: 1812.00, low52w: 1363.55,
    marketCap: 1357000, sharesOutstanding: 762.3, baseSales: 285437, opmPercent: 39.4, salesGrowth5Y: 18.76, debtToEquity: 7.0, taxRate: 23.8, peMultiple: 19.5, promoterHolding: 0.0
  },
  {
    symbol: 'ICICIBANK', name: 'ICICI Bank Ltd', isin: 'INE090A01021', bseCode: '532174', nseSymbol: 'ICICIBANK',
    sector: 'Financial Services', industry: 'Private Sector Bank',
    about: 'ICICI Bank is a leading private sector bank in India offering a wide spectrum of banking products and services.',
    website: 'https://www.icicibank.com', faceValue: 2.0, currentPrice: 1285.00, high52w: 1332.00, low52w: 915.00,
    marketCap: 904200, sharesOutstanding: 703.6, baseSales: 165800, opmPercent: 38.2, salesGrowth5Y: 17.5, debtToEquity: 6.8, taxRate: 24.5, peMultiple: 18.2, promoterHolding: 0.0
  },
  {
    symbol: 'SBIN', name: 'State Bank of India', isin: 'INE062A01020', bseCode: '500112', nseSymbol: 'SBIN',
    sector: 'Financial Services', industry: 'Public Sector Bank',
    about: 'State Bank of India is a Fortune 500 company and the largest public sector commercial bank in India with over 200 years of history.',
    website: 'https://www.sbi.co.in', faceValue: 1.0, currentPrice: 840.50, high52w: 912.00, low52w: 555.00,
    marketCap: 749800, sharesOutstanding: 892.4, baseSales: 442500, opmPercent: 28.5, salesGrowth5Y: 14.8, debtToEquity: 12.0, taxRate: 24.8, peMultiple: 10.8, promoterHolding: 57.5
  },
  {
    symbol: 'KOTAKBANK', name: 'Kotak Mahindra Bank Ltd', isin: 'INE237A01028', bseCode: '500247', nseSymbol: 'KOTAKBANK',
    sector: 'Financial Services', industry: 'Private Sector Bank',
    about: 'Kotak Mahindra Bank offers complete financial solutions ranging from commercial banking to stock broking, asset management and life insurance.',
    website: 'https://www.kotak.com', faceValue: 5.0, currentPrice: 1750.00, high52w: 1908.00, low52w: 1543.00,
    marketCap: 348000, sharesOutstanding: 198.8, baseSales: 68500, opmPercent: 37.0, salesGrowth5Y: 15.2, debtToEquity: 4.5, taxRate: 24.2, peMultiple: 20.4, promoterHolding: 25.9
  },
  {
    symbol: 'AXISBANK', name: 'Axis Bank Ltd', isin: 'INE238A01034', bseCode: '532215', nseSymbol: 'AXISBANK',
    sector: 'Financial Services', industry: 'Private Sector Bank',
    about: 'Axis Bank is the third largest private sector bank in India, offering the entire spectrum of financial services to customer segments.',
    website: 'https://www.axisbank.com', faceValue: 2.0, currentPrice: 1160.00, high52w: 1339.00, low52w: 965.00,
    marketCap: 358900, sharesOutstanding: 309.4, baseSales: 114800, opmPercent: 34.0, salesGrowth5Y: 16.4, debtToEquity: 7.5, taxRate: 24.9, peMultiple: 13.8, promoterHolding: 8.2
  },
  {
    symbol: 'BAJFINANCE', name: 'Bajaj Finance Ltd', isin: 'INE296A01024', bseCode: '500034', nseSymbol: 'BAJFINANCE',
    sector: 'Financial Services', industry: 'Non-Banking Financial Company (NBFC)',
    about: 'Bajaj Finance is a deposit-taking NBFC offering lending across consumer, SME, commercial, and rural markets.',
    website: 'https://www.bajajfinserv.in', faceValue: 2.0, currentPrice: 6850.00, high52w: 7850.00, low52w: 6160.00,
    marketCap: 424000, sharesOutstanding: 61.9, baseSales: 54980, opmPercent: 42.5, salesGrowth5Y: 21.5, debtToEquity: 3.8, taxRate: 25.1, peMultiple: 28.5, promoterHolding: 54.8
  },
  {
    symbol: 'BAJAJFINSV', name: 'Bajaj Finserv Ltd', isin: 'INE918I01026', bseCode: '532978', nseSymbol: 'BAJAJFINSV',
    sector: 'Financial Services', industry: 'Financial Holding & Insurance',
    about: 'Bajaj Finserv is the holding company for the financial services businesses of the Bajaj Group including lending and insurance.',
    website: 'https://www.bajajfinserv.in', faceValue: 1.0, currentPrice: 1620.00, high52w: 1910.00, low52w: 1420.00,
    marketCap: 258000, sharesOutstanding: 159.3, baseSales: 110200, opmPercent: 24.0, salesGrowth5Y: 18.4, debtToEquity: 3.2, taxRate: 24.6, peMultiple: 32.0, promoterHolding: 60.7
  },

  // --- Fast Moving Consumer Goods (FMCG) ---
  {
    symbol: 'ITC', name: 'ITC Ltd', isin: 'INE154A01025', bseCode: '500875', nseSymbol: 'ITC',
    sector: 'Fast Moving Consumer Goods', industry: 'Diversified FMCG & Cigarettes',
    about: 'ITC is one of India’s foremost private sector companies and a multi-business conglomerate spanning FMCG, Hotels, Paperboards and Agri.',
    website: 'https://www.itcportal.com', faceValue: 1.0, currentPrice: 468.50, high52w: 528.55, low52w: 399.30,
    marketCap: 585400, sharesOutstanding: 1249.5, baseSales: 76840, opmPercent: 33.3, salesGrowth5Y: 8.5, debtToEquity: 0.0, taxRate: 22.8, peMultiple: 30.1, promoterHolding: 0.0
  },
  {
    symbol: 'HINDUNILVR', name: 'Hindustan Unilever Ltd', isin: 'INE030A01027', bseCode: '500696', nseSymbol: 'HINDUNILVR',
    sector: 'Fast Moving Consumer Goods', industry: 'Household & Personal Care',
    about: 'Hindustan Unilever is India’s largest fast-moving consumer goods company with a heritage of over 90 years in India.',
    website: 'https://www.hul.co.in', faceValue: 1.0, currentPrice: 2480.00, high52w: 3034.00, low52w: 2170.00,
    marketCap: 582700, sharesOutstanding: 235.0, baseSales: 61896, opmPercent: 23.4, salesGrowth5Y: 9.8, debtToEquity: 0.02, taxRate: 25.5, peMultiple: 56.4, promoterHolding: 61.9
  },
  {
    symbol: 'NESTLEIND', name: 'Nestle India Ltd', isin: 'INE239A01024', bseCode: '500790', nseSymbol: 'NESTLEIND',
    sector: 'Fast Moving Consumer Goods', industry: 'Packaged Food & Beverages',
    about: 'Nestle India is a subsidiary of Nestle S.A. of Switzerland, known for Maggi, Nescafe, KitKat and baby nutrition products.',
    website: 'https://www.nestle.in', faceValue: 1.0, currentPrice: 2260.00, high52w: 2770.00, low52w: 2140.00,
    marketCap: 217900, sharesOutstanding: 96.4, baseSales: 24275, opmPercent: 24.2, salesGrowth5Y: 11.5, debtToEquity: 0.05, taxRate: 25.8, peMultiple: 68.2, promoterHolding: 62.8
  },
  {
    symbol: 'BRITANNIA', name: 'Britannia Industries Ltd', isin: 'INE216A01030', bseCode: '500825', nseSymbol: 'BRITANNIA',
    sector: 'Fast Moving Consumer Goods', industry: 'Bakery & Confectionery',
    about: 'Britannia Industries is one of India’s leading food companies with popular brands like Good Day, Marie Gold, and NutriChoice.',
    website: 'https://www.britannia.co.in', faceValue: 1.0, currentPrice: 5120.00, high52w: 6040.00, low52w: 4620.00,
    marketCap: 123300, sharesOutstanding: 24.1, baseSales: 16760, opmPercent: 19.4, salesGrowth5Y: 8.8, debtToEquity: 0.7, taxRate: 25.2, peMultiple: 54.0, promoterHolding: 50.5
  },
  {
    symbol: 'TATACONSUM', name: 'Tata Consumer Products Ltd', isin: 'INE192A01025', bseCode: '500770', nseSymbol: 'TATACONSUM',
    sector: 'Fast Moving Consumer Goods', industry: 'Tea, Coffee & Consumer Foods',
    about: 'Tata Consumer Products unites the food and beverage interests of the Tata Group including Tata Tea, Tetley, Tata Salt and Sampann.',
    website: 'https://www.tataconsumer.com', faceValue: 1.0, currentPrice: 980.00, high52w: 1269.00, low52w: 915.00,
    marketCap: 93400, sharesOutstanding: 95.3, baseSales: 15206, opmPercent: 14.8, salesGrowth5Y: 15.6, debtToEquity: 0.15, taxRate: 24.5, peMultiple: 64.0, promoterHolding: 33.5
  },
  {
    symbol: 'MARICO', name: 'Marico Ltd', isin: 'INE196A01026', bseCode: '531642', nseSymbol: 'MARICO',
    sector: 'Fast Moving Consumer Goods', industry: 'Edible Oils & Hair Care',
    about: 'Marico is one of India’s leading consumer goods companies operating in global beauty and wellness categories with Parachute and Saffola.',
    website: 'https://www.marico.com', faceValue: 1.0, currentPrice: 635.00, high52w: 708.00, low52w: 486.00,
    marketCap: 82100, sharesOutstanding: 129.3, baseSales: 9653, opmPercent: 20.2, salesGrowth5Y: 6.2, debtToEquity: 0.1, taxRate: 21.5, peMultiple: 55.0, promoterHolding: 59.3
  },

  // --- Energy, Oil & Utilities ---
  {
    symbol: 'RELIANCE', name: 'Reliance Industries Ltd', isin: 'INE002A01018', bseCode: '500325', nseSymbol: 'RELIANCE',
    sector: 'Energy & Petrochemicals', industry: 'Refining, Retail & Telecom',
    about: 'Reliance Industries Limited is India’s largest private sector enterprise spanning oil-to-chemicals, retail, and digital telecom services.',
    website: 'https://www.ril.com', faceValue: 10.0, currentPrice: 1265.40, high52w: 1608.80, low52w: 1215.00,
    marketCap: 1712000, sharesOutstanding: 1352.9, baseSales: 901064, opmPercent: 17.2, salesGrowth5Y: 13.13, debtToEquity: 0.42, taxRate: 24.0, peMultiple: 22.8, promoterHolding: 50.3
  },
  {
    symbol: 'ONGC', name: 'Oil & Natural Gas Corporation Ltd', isin: 'INE213A01029', bseCode: '500312', nseSymbol: 'ONGC',
    sector: 'Energy & Petrochemicals', industry: 'Oil & Gas Exploration',
    about: 'ONGC is the largest crude oil and natural gas company in India, contributing around 71% to domestic production.',
    website: 'https://www.ongcindia.com', faceValue: 5.0, currentPrice: 260.00, high52w: 344.00, low52w: 182.00,
    marketCap: 327000, sharesOutstanding: 1258.0, baseSales: 642000, opmPercent: 14.5, salesGrowth5Y: 8.2, debtToEquity: 0.45, taxRate: 26.0, peMultiple: 7.8, promoterHolding: 58.9
  },
  {
    symbol: 'NTPC', name: 'NTPC Ltd', isin: 'INE733E01010', bseCode: '532555', nseSymbol: 'NTPC',
    sector: 'Utilities & Power', industry: 'Power Generation & Renewables',
    about: 'NTPC is India’s largest power generation company, driving India’s energy transition through thermal, hydro, solar and wind assets.',
    website: 'https://www.ntpc.co.in', faceValue: 10.0, currentPrice: 380.00, high52w: 448.00, low52w: 240.00,
    marketCap: 368000, sharesOutstanding: 969.7, baseSales: 181165, opmPercent: 24.8, salesGrowth5Y: 12.8, debtToEquity: 1.4, taxRate: 23.5, peMultiple: 17.5, promoterHolding: 51.1
  },
  {
    symbol: 'POWERGRID', name: 'Power Grid Corporation of India Ltd', isin: 'INE752E01010', bseCode: '532898', nseSymbol: 'POWERGRID',
    sector: 'Utilities & Power', industry: 'Power Transmission',
    about: 'Power Grid is India’s principal electric power transmission utility, transmitting about 85% of the country’s power generated.',
    website: 'https://www.powergrid.in', faceValue: 10.0, currentPrice: 325.00, high52w: 366.00, low52w: 205.00,
    marketCap: 302000, sharesOutstanding: 930.1, baseSales: 46200, opmPercent: 88.0, salesGrowth5Y: 6.8, debtToEquity: 1.5, taxRate: 20.0, peMultiple: 18.9, promoterHolding: 51.3
  },
  {
    symbol: 'COALINDIA', name: 'Coal India Ltd', isin: 'INE522F01014', bseCode: '533278', nseSymbol: 'COALINDIA',
    sector: 'Energy & Petrochemicals', industry: 'Mining & Coal',
    about: 'Coal India is the single largest coal producer in the world, operating across eight states in India.',
    website: 'https://www.coalindia.in', faceValue: 10.0, currentPrice: 420.00, high52w: 543.00, low52w: 320.00,
    marketCap: 258800, sharesOutstanding: 616.3, baseSales: 142324, opmPercent: 32.0, salesGrowth5Y: 8.5, debtToEquity: 0.1, taxRate: 25.5, peMultiple: 7.2, promoterHolding: 63.1
  },

  // --- Automobile & Auto Ancillary ---
  {
    symbol: 'TATAMOTORS', name: 'Tata Motors Ltd', isin: 'INE155A01022', bseCode: '500570', nseSymbol: 'TATAMOTORS',
    sector: 'Automobile', industry: 'Commercial Vehicles & Passenger Cars',
    about: 'Tata Motors Group is a leading global automobile manufacturer with iconic brands including Tata, Jaguar and Land Rover.',
    website: 'https://www.tatamotors.com', faceValue: 2.0, currentPrice: 835.60, high52w: 1179.05, low52w: 755.00,
    marketCap: 307200, sharesOutstanding: 367.6, baseSales: 437928, opmPercent: 13.3, salesGrowth5Y: 11.88, debtToEquity: 1.02, taxRate: 17.5, peMultiple: 9.5, promoterHolding: 46.4
  },
  {
    symbol: 'MARUTI', name: 'Maruti Suzuki India Ltd', isin: 'INE585B01010', bseCode: '532500', nseSymbol: 'MARUTI',
    sector: 'Automobile', industry: 'Passenger Cars & Utility Vehicles',
    about: 'Maruti Suzuki is India’s largest passenger car maker, holding around 42% share in the Indian passenger vehicle market.',
    website: 'https://www.marutisuzuki.com', faceValue: 5.0, currentPrice: 11450.00, high52w: 13680.00, low52w: 10005.00,
    marketCap: 359800, sharesOutstanding: 31.4, baseSales: 141858, opmPercent: 12.4, salesGrowth5Y: 10.2, debtToEquity: 0.01, taxRate: 24.5, peMultiple: 26.8, promoterHolding: 58.2
  },
  {
    symbol: 'M&M', name: 'Mahindra & Mahindra Ltd', isin: 'INE101A01026', bseCode: '500520', nseSymbol: 'M&M',
    sector: 'Automobile', industry: 'SUVs, Commercial Vehicles & Tractors',
    about: 'Mahindra & Mahindra is one of India’s most diversified automotive and farm equipment giants, leader in utility vehicles and tractors.',
    website: 'https://www.mahindra.com', faceValue: 5.0, currentPrice: 2980.00, high52w: 3222.00, low52w: 1520.00,
    marketCap: 370400, sharesOutstanding: 124.3, baseSales: 139078, opmPercent: 14.2, salesGrowth5Y: 15.8, debtToEquity: 1.2, taxRate: 22.8, peMultiple: 32.5, promoterHolding: 19.3
  },
  {
    symbol: 'BAJAJ-AUTO', name: 'Bajaj Auto Ltd', isin: 'INE917I01017', bseCode: '532977', nseSymbol: 'BAJAJ-AUTO',
    sector: 'Automobile', industry: 'Two & Three Wheelers',
    about: 'Bajaj Auto is the world’s third-largest manufacturer of motorcycles and the largest manufacturer of three-wheelers.',
    website: 'https://www.bajajauto.com', faceValue: 10.0, currentPrice: 9150.00, high52w: 12774.00, low52w: 5900.00,
    marketCap: 256000, sharesOutstanding: 28.0, baseSales: 44870, opmPercent: 19.8, salesGrowth5Y: 8.5, debtToEquity: 0.0, taxRate: 25.0, peMultiple: 34.0, promoterHolding: 54.9
  },

  // --- Healthcare & Pharmaceuticals ---
  {
    symbol: 'SUNPHARMA', name: 'Sun Pharmaceutical Industries Ltd', isin: 'INE044A01036', bseCode: '524715', nseSymbol: 'SUNPHARMA',
    sector: 'Healthcare & Pharmaceuticals', industry: 'Specialty & Generic Pharmaceuticals',
    about: 'Sun Pharma is the world’s fourth-largest specialty generic pharmaceutical company with presence across 100+ markets.',
    website: 'https://www.sunpharma.com', faceValue: 1.0, currentPrice: 1740.00, high52w: 1960.00, low52w: 1205.00,
    marketCap: 417400, sharesOutstanding: 239.9, baseSales: 48497, opmPercent: 26.5, salesGrowth5Y: 11.2, debtToEquity: 0.05, taxRate: 15.5, peMultiple: 39.5, promoterHolding: 54.5
  },
  {
    symbol: 'DRREDDY', name: 'Dr. Reddy’s Laboratories Ltd', isin: 'INE089A01023', bseCode: '500124', nseSymbol: 'DRREDDY',
    sector: 'Healthcare & Pharmaceuticals', industry: 'Generics & Active Pharmaceutical Ingredients',
    about: 'Dr. Reddy’s is a global pharmaceutical company providing affordable and innovative medicines across global markets.',
    website: 'https://www.drreddys.com', faceValue: 5.0, currentPrice: 1280.00, high52w: 1410.00, low52w: 1040.00,
    marketCap: 106800, sharesOutstanding: 83.4, baseSales: 28360, opmPercent: 28.2, salesGrowth5Y: 12.0, debtToEquity: 0.1, taxRate: 24.0, peMultiple: 19.4, promoterHolding: 26.7
  },
  {
    symbol: 'CIPLA', name: 'Cipla Ltd', isin: 'INE059A01026', bseCode: '500087', nseSymbol: 'CIPLA',
    sector: 'Healthcare & Pharmaceuticals', industry: 'Respiratory & Formulation Pharmaceuticals',
    about: 'Cipla is a global pharmaceutical company focused on respiratory, anti-retroviral and generic health remedies.',
    website: 'https://www.cipla.com', faceValue: 2.0, currentPrice: 1540.00, high52w: 1702.00, low52w: 1180.00,
    marketCap: 124300, sharesOutstanding: 80.7, baseSales: 25774, opmPercent: 24.5, salesGrowth5Y: 9.8, debtToEquity: 0.05, taxRate: 26.2, peMultiple: 29.5, promoterHolding: 31.2
  },

  // --- Infrastructure, Capital Goods & Conglomerates ---
  {
    symbol: 'LT', name: 'Larsen & Toubro Ltd', isin: 'INE018A01030', bseCode: '500510', nseSymbol: 'LT',
    sector: 'Infrastructure & Capital Goods', industry: 'Civil Construction & EPC',
    about: 'Larsen & Toubro is an Indian multinational conglomerate engaged in EPC projects, engineering, hi-tech manufacturing and financial services.',
    website: 'https://www.larsentoubro.com', faceValue: 2.0, currentPrice: 3620.00, high52w: 3948.60, low52w: 2962.00,
    marketCap: 497600, sharesOutstanding: 137.45, baseSales: 221113, opmPercent: 11.5, salesGrowth5Y: 10.4, debtToEquity: 1.23, taxRate: 27.0, peMultiple: 32.7, promoterHolding: 0.0
  },
  {
    symbol: 'ULTRACEMCO', name: 'UltraTech Cement Ltd', isin: 'INE481G01011', bseCode: '532538', nseSymbol: 'ULTRACEMCO',
    sector: 'Infrastructure & Capital Goods', industry: 'Cement & Building Materials',
    about: 'UltraTech Cement is the largest manufacturer of grey cement, Ready Mix Concrete and white cement in India and 3rd largest globally.',
    website: 'https://www.ultratechcement.com', faceValue: 10.0, currentPrice: 11200.00, high52w: 12150.00, low52w: 9250.00,
    marketCap: 323000, sharesOutstanding: 28.8, baseSales: 70908, opmPercent: 18.2, salesGrowth5Y: 12.8, debtToEquity: 0.25, taxRate: 26.0, peMultiple: 46.0, promoterHolding: 59.9
  },
  {
    symbol: 'ADANIENT', name: 'Adani Enterprises Ltd', isin: 'INE423A01024', bseCode: '512599', nseSymbol: 'ADANIENT',
    sector: 'Infrastructure & Capital Goods', industry: 'Incubation & Infrastructure Conglomerate',
    about: 'Adani Enterprises is the flagship business incubator of the Adani Group focused on airports, roads, data centers and green hydrogen.',
    website: 'https://www.adanienterprises.com', faceValue: 1.0, currentPrice: 2820.00, high52w: 3743.00, low52w: 2150.00,
    marketCap: 321500, sharesOutstanding: 114.0, baseSales: 96420, opmPercent: 10.5, salesGrowth5Y: 22.0, debtToEquity: 1.6, taxRate: 24.5, peMultiple: 95.0, promoterHolding: 74.7
  },
  {
    symbol: 'ADANIPORTS', name: 'Adani Ports & SEZ Ltd', isin: 'INE742F01042', bseCode: '532921', nseSymbol: 'ADANIPORTS',
    sector: 'Infrastructure & Capital Goods', industry: 'Port Operators & Logistics',
    about: 'Adani Ports and Special Economic Zone is India’s largest commercial ports operator and integrated logistics provider.',
    website: 'https://www.adaniports.com', faceValue: 2.0, currentPrice: 1240.00, high52w: 1621.00, low52w: 980.00,
    marketCap: 267800, sharesOutstanding: 216.0, baseSales: 26710, opmPercent: 58.2, salesGrowth5Y: 18.5, debtToEquity: 1.1, taxRate: 18.0, peMultiple: 34.0, promoterHolding: 65.9
  },

  // --- Metals & Mining ---
  {
    symbol: 'TATASTEEL', name: 'Tata Steel Ltd', isin: 'INE081A01020', bseCode: '500470', nseSymbol: 'TATASTEEL',
    sector: 'Metals & Mining', industry: 'Iron & Steel',
    about: 'Tata Steel is among the top global steel companies with an annual crude steel capacity of 35 million tonnes per annum.',
    website: 'https://www.tatasteel.com', faceValue: 1.0, currentPrice: 148.50, high52w: 184.60, low52w: 120.00,
    marketCap: 185400, sharesOutstanding: 1248.5, baseSales: 229171, opmPercent: 10.2, salesGrowth5Y: 8.4, debtToEquity: 0.9, taxRate: 28.0, peMultiple: 48.0, promoterHolding: 33.2
  },
  {
    symbol: 'JSWSTEEL', name: 'JSW Steel Ltd', isin: 'INE019A01038', bseCode: '500228', nseSymbol: 'JSWSTEEL',
    sector: 'Metals & Mining', industry: 'Iron & Steel',
    about: 'JSW Steel is the flagship business of the diversified JSW Group and India’s leading integrated steel manufacturer.',
    website: 'https://www.jswsteel.in', faceValue: 1.0, currentPrice: 940.00, high52w: 1066.00, low52w: 750.00,
    marketCap: 229800, sharesOutstanding: 244.5, baseSales: 175000, opmPercent: 15.5, salesGrowth5Y: 16.5, debtToEquity: 1.1, taxRate: 26.5, peMultiple: 24.0, promoterHolding: 44.8
  },
  {
    symbol: 'HINDALCO', name: 'Hindalco Industries Ltd', isin: 'INE038A01020', bseCode: '500440', nseSymbol: 'HINDALCO',
    sector: 'Metals & Mining', industry: 'Aluminium & Copper',
    about: 'Hindalco is the metals flagship company of the Aditya Birla Group, a global leader in aluminum and copper manufacturing.',
    website: 'https://www.hindalco.com', faceValue: 1.0, currentPrice: 650.00, high52w: 772.00, low52w: 480.00,
    marketCap: 146100, sharesOutstanding: 224.7, baseSales: 215962, opmPercent: 11.8, salesGrowth5Y: 12.2, debtToEquity: 0.6, taxRate: 27.0, peMultiple: 14.5, promoterHolding: 34.6
  },

  // --- Consumer Discretionary & Retail ---
  {
    symbol: 'TITAN', name: 'Titan Company Ltd', isin: 'INE280A01028', bseCode: '500114', nseSymbol: 'TITAN',
    sector: 'Consumer Discretionary', industry: 'Jewellery, Watches & Eyewear',
    about: 'Titan Company is India’s leading lifestyle company with leadership in jewellery (Tanishq) and watches (Titan, Fastrack).',
    website: 'https://www.titancompany.in', faceValue: 1.0, currentPrice: 3260.00, high52w: 3886.00, low52w: 3055.00,
    marketCap: 289400, sharesOutstanding: 88.8, baseSales: 51084, opmPercent: 10.4, salesGrowth5Y: 19.8, debtToEquity: 0.8, taxRate: 25.2, peMultiple: 82.0, promoterHolding: 52.9
  },
  {
    symbol: 'ASIANPAINT', name: 'Asian Paints Ltd', isin: 'INE021A01026', bseCode: '500820', nseSymbol: 'ASIANPAINT',
    sector: 'Consumer Discretionary', industry: 'Paints & Home Decor',
    about: 'Asian Paints is India’s leading and Asia’s third largest paint company, operating in 15 countries with 27 manufacturing sites.',
    website: 'https://www.asianpaints.com', faceValue: 1.0, currentPrice: 2420.00, high52w: 3422.00, low52w: 2360.00,
    marketCap: 232100, sharesOutstanding: 95.9, baseSales: 35494, opmPercent: 21.2, salesGrowth5Y: 12.5, debtToEquity: 0.1, taxRate: 26.0, peMultiple: 43.5, promoterHolding: 52.6
  },
  {
    symbol: 'TRENT', name: 'Trent Ltd', isin: 'INE849A01020', bseCode: '500251', nseSymbol: 'TRENT',
    sector: 'Consumer Discretionary', industry: 'Apparel & Lifestyle Retail',
    about: 'Trent is part of the Tata Group and operates prominent retail formats like Westside, Zudio, and Star Bazaar across India.',
    website: 'https://www.mywestside.com', faceValue: 1.0, currentPrice: 6680.00, high52w: 8345.00, low52w: 2750.00,
    marketCap: 237400, sharesOutstanding: 35.5, baseSales: 12375, opmPercent: 16.5, salesGrowth5Y: 34.0, debtToEquity: 0.4, taxRate: 26.0, peMultiple: 155.0, promoterHolding: 37.0
  },
  {
    symbol: 'DMART', name: 'Avenue Supermarts Ltd (DMart)', isin: 'INE192R01011', bseCode: '540376', nseSymbol: 'DMART',
    sector: 'Consumer Discretionary', industry: 'Hypermarkets & Supermarkets',
    about: 'Avenue Supermarts owns and operates DMart stores, a national supermarket chain offering value products for Indian households.',
    website: 'https://www.dmartindia.com', faceValue: 10.0, currentPrice: 3820.00, high52w: 5484.00, low52w: 3620.00,
    marketCap: 248600, sharesOutstanding: 65.1, baseSales: 50789, opmPercent: 8.5, salesGrowth5Y: 18.2, debtToEquity: 0.05, taxRate: 25.5, peMultiple: 98.0, promoterHolding: 74.6
  },
  {
    symbol: 'ZOMATO', name: 'Zomato Ltd', isin: 'INE758T01015', bseCode: '543320', nseSymbol: 'ZOMATO',
    sector: 'Consumer Discretionary', industry: 'Online Food Delivery & Quick Commerce',
    about: 'Zomato is an Indian multinational restaurant aggregator and food delivery company, owner of quick commerce pioneer Blinkit.',
    website: 'https://www.zomato.com', faceValue: 1.0, currentPrice: 265.00, high52w: 298.00, low52w: 112.00,
    marketCap: 234100, sharesOutstanding: 883.4, baseSales: 12114, opmPercent: 5.2, salesGrowth5Y: 48.0, debtToEquity: 0.02, taxRate: 20.0, peMultiple: 120.0, promoterHolding: 0.0
  },

  // --- Telecommunication ---
  {
    symbol: 'BHARTIARTL', name: 'Bharti Airtel Ltd', isin: 'INE397D01024', bseCode: '532454', nseSymbol: 'BHARTIARTL',
    sector: 'Telecommunication', industry: 'Wireless Telecom & Data Services',
    about: 'Bharti Airtel is a leading global telecommunications company with over 500 million customers across 17 countries in South Asia and Africa.',
    website: 'https://www.airtel.in', faceValue: 5.0, currentPrice: 1595.00, high52w: 1779.00, low52w: 975.00,
    marketCap: 945200, sharesOutstanding: 592.6, baseSales: 149982, opmPercent: 52.4, salesGrowth5Y: 16.5, debtToEquity: 1.85, taxRate: 26.5, peMultiple: 48.2, promoterHolding: 53.2
  },

  // --- Chemicals & Specialty ---
  {
    symbol: 'PIDILITIND', name: 'Pidilite Industries Ltd', isin: 'INE318A01026', bseCode: '500331', nseSymbol: 'PIDILITIND',
    sector: 'Chemicals', industry: 'Adhesives & Specialty Chemicals',
    about: 'Pidilite Industries is a leading manufacturer of adhesives and sealants, construction chemicals, and polymer specialties (Fevicol, M-Seal, Dr. Fixit).',
    website: 'https://www.pidilite.com', faceValue: 1.0, currentPrice: 3040.00, high52w: 3330.00, low52w: 2420.00,
    marketCap: 154600, sharesOutstanding: 50.8, baseSales: 12380, opmPercent: 22.4, salesGrowth5Y: 11.2, debtToEquity: 0.05, taxRate: 25.0, peMultiple: 85.0, promoterHolding: 69.8
  },

  // --- Consumer Electricals & Cables ---
  {
    symbol: 'HAVELLS', name: 'Havells India Ltd', isin: 'INE176B01034', bseCode: '517354', nseSymbol: 'HAVELLS',
    sector: 'Consumer Durables', industry: 'Consumer Electricals & Appliances',
    about: 'Havells India is a leading Fast Moving Electrical Goods (FMEG) company and a major power distribution equipment manufacturer with brands like Havells, Lloyd, Crabtree.',
    website: 'https://www.havells.com', faceValue: 1.0, currentPrice: 1720.00, high52w: 2106.00, low52w: 1280.00,
    marketCap: 107800, sharesOutstanding: 62.7, baseSales: 18590, opmPercent: 9.9, salesGrowth5Y: 13.5, debtToEquity: 0.0, taxRate: 25.2, peMultiple: 68.0, promoterHolding: 59.4
  },
  {
    symbol: 'POLYCAB', name: 'Polycab India Ltd', isin: 'INE455K01017', bseCode: '542652', nseSymbol: 'POLYCAB',
    sector: 'Capital Goods', industry: 'Cables & Electrical Wires',
    about: 'Polycab is Indias largest manufacturer of wires and cables and one of the fastest growing FMEG companies.',
    website: 'https://www.polycab.com', faceValue: 10.0, currentPrice: 6520.00, high52w: 7300.00, low52w: 4620.00,
    marketCap: 98100, sharesOutstanding: 15.0, baseSales: 18039, opmPercent: 13.8, salesGrowth5Y: 18.2, debtToEquity: 0.02, taxRate: 25.5, peMultiple: 54.0, promoterHolding: 65.2
  },

  // --- Healthcare & Diagnostics ---
  {
    symbol: 'APOLLOHOSP', name: 'Apollo Hospitals Enterprise Ltd', isin: 'INE437A01024', bseCode: '508869', nseSymbol: 'APOLLOHOSP',
    sector: 'Healthcare', industry: 'Hospital Chains & Healthcare Services',
    about: 'Apollo Hospitals is Indias premier integrated healthcare provider, operating hospitals, pharmacies, telehealth clinics, and Apollo 24/7 digital platform.',
    website: 'https://www.apollohospitals.com', faceValue: 5.0, currentPrice: 7150.00, high52w: 7550.00, low52w: 5200.00,
    marketCap: 102800, sharesOutstanding: 14.4, baseSales: 19062, opmPercent: 12.8, salesGrowth5Y: 15.6, debtToEquity: 0.65, taxRate: 25.8, peMultiple: 78.0, promoterHolding: 29.3
  },
  {
    symbol: 'DIVISLAB', name: 'Divis Laboratories Ltd', isin: 'INE361B01024', bseCode: '532488', nseSymbol: 'DIVISLAB',
    sector: 'Healthcare', industry: 'Active Pharmaceutical Ingredients (API)',
    about: 'Divis Laboratories is a leading manufacturer of active pharmaceutical ingredients (APIs) and custom synthesis for innovator global pharma giants.',
    website: 'https://www.divislabs.com', faceValue: 2.0, currentPrice: 5890.00, high52w: 6200.00, low52w: 3400.00,
    marketCap: 156300, sharesOutstanding: 26.5, baseSales: 7849, opmPercent: 28.5, salesGrowth5Y: 9.8, debtToEquity: 0.0, taxRate: 23.4, peMultiple: 82.0, promoterHolding: 51.9
  },

  // --- Defence & Aerospace ---
  {
    symbol: 'HAL', name: 'Hindustan Aeronautics Ltd', isin: 'INE066F01012', bseCode: '541154', nseSymbol: 'HAL',
    sector: 'Capital Goods', industry: 'Aerospace & Defence Manufacturing',
    about: 'HAL is a Navratna defence public sector enterprise engaged in design, development, manufacture, repair, and overhaul of aircraft, helicopters, aero-engines, and avionics.',
    website: 'https://www.hal-india.co.in', faceValue: 5.0, currentPrice: 4280.00, high52w: 5675.00, low52w: 2240.00,
    marketCap: 286200, sharesOutstanding: 66.9, baseSales: 30381, opmPercent: 32.5, salesGrowth5Y: 10.4, debtToEquity: 0.0, taxRate: 25.0, peMultiple: 36.5, promoterHolding: 71.6
  },
  {
    symbol: 'BEL', name: 'Bharat Electronics Ltd', isin: 'INE263A01024', bseCode: '500049', nseSymbol: 'BEL',
    sector: 'Capital Goods', industry: 'Defence Electronics & Radars',
    about: 'Bharat Electronics Limited is a Navratna PSU company manufacturing advanced electronic products for the Indian Armed Forces, including radars, sonars, and missile systems.',
    website: 'https://www.bel-india.in', faceValue: 1.0, currentPrice: 288.00, high52w: 340.50, low52w: 138.00,
    marketCap: 210500, sharesOutstanding: 731.0, baseSales: 20268, opmPercent: 24.8, salesGrowth5Y: 12.8, debtToEquity: 0.0, taxRate: 25.5, peMultiple: 46.0, promoterHolding: 51.1
  },

  // --- Aviation & Two Wheelers ---
  {
    symbol: 'INDIGO', name: 'InterGlobe Aviation Ltd (IndiGo)', isin: 'INE646L01027', bseCode: '539448', nseSymbol: 'INDIGO',
    sector: 'Services', industry: 'Aviation & Airline Operations',
    about: 'InterGlobe Aviation (IndiGo) is Indias largest passenger airline with over 60% domestic market share and expanding international operations.',
    website: 'https://www.goindigo.in', faceValue: 10.0, currentPrice: 4050.00, high52w: 4890.00, low52w: 2600.00,
    marketCap: 156400, sharesOutstanding: 38.6, baseSales: 68904, opmPercent: 25.4, salesGrowth5Y: 22.0, debtToEquity: 1.2, taxRate: 25.0, peMultiple: 20.4, promoterHolding: 35.8
  },
  {
    symbol: 'EICHERMOT', name: 'Eicher Motors Ltd', isin: 'INE066A01021', bseCode: '505200', nseSymbol: 'EICHERMOT',
    sector: 'Automobile', industry: 'Motorcycles (Royal Enfield) & Commercial Vehicles',
    about: 'Eicher Motors is the parent company of Royal Enfield, the global leader in middleweight motorcycles, and operates VECV commercial vehicles JV with Volvo.',
    website: 'https://www.eichermotors.com', faceValue: 1.0, currentPrice: 4780.00, high52w: 5104.00, low52w: 3600.00,
    marketCap: 131200, sharesOutstanding: 27.4, baseSales: 16536, opmPercent: 26.2, salesGrowth5Y: 11.5, debtToEquity: 0.03, taxRate: 24.8, peMultiple: 32.5, promoterHolding: 49.1
  }
];

export function generateCompanyDataset(spec: CompanySpec): GoldenCompanyData {
  const years = [2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024];
  const annuals = years.map((yr, idx) => {
    // Growth multiplier
    const factor = Math.pow(1 + (spec.salesGrowth5Y / 100), yr - 2024);
    const sales = Math.round(spec.baseSales * factor);
    const op = Math.round(sales * (spec.opmPercent / 100));
    const expenses = sales - op;
    const materialCost = Math.round(expenses * 0.55);
    const employeeCost = Math.round(expenses * 0.25);
    const otherExpenses = expenses - materialCost - employeeCost;
    const depr = Math.round(sales * 0.04);
    const interest = Math.round(sales * (spec.debtToEquity > 0.5 ? 0.03 : 0.005));
    const otherIncome = Math.round(sales * 0.02);
    const pbt = op + otherIncome - depr - interest;
    const taxAmount = Math.round(pbt * (spec.taxRate / 100));
    const netProfit = pbt - taxAmount;
    const eps = Math.round((netProfit / spec.sharesOutstanding) * 100) / 100;
    const netWorth = Math.round(spec.marketCap / Math.max(spec.peMultiple * 0.2, 1));
    const equityCapital = Math.round(spec.sharesOutstanding * spec.faceValue);
    const reserves = netWorth - equityCapital;
    const borrowings = Math.round(netWorth * spec.debtToEquity);
    const totalLiab = netWorth + borrowings + Math.round(sales * 0.15);
    const fixedAssets = Math.round(totalLiab * 0.45);
    const investments = Math.round(totalLiab * 0.25);
    const otherAssets = totalLiab - fixedAssets - investments;

    return {
      fiscalYear: yr,
      periodEnd: `${yr}-03-31`,
      periodName: `Mar ${yr}`,
      sales,
      expenses,
      materialCost,
      employeeCost,
      otherExpenses,
      operatingProfit: op,
      opmPercent: spec.opmPercent,
      otherIncome,
      interest,
      depreciation: depr,
      profitBeforeTax: pbt,
      taxAmount,
      taxPercent: spec.taxRate,
      netProfit,
      eps,
      dividendPayoutPercent: 25.0,
      equityCapital,
      reserves,
      borrowings,
      otherLiabilities: Math.round(sales * 0.15),
      totalLiabilities: totalLiab,
      fixedAssets,
      cwip: Math.round(fixedAssets * 0.08),
      investments,
      otherAssets,
      totalAssets: totalLiab,
      cfOperating: Math.round(op * 0.8),
      cfInvesting: -Math.round(fixedAssets * 0.15),
      cfFinancing: -Math.round(netProfit * 0.4),
      cfNet: Math.round(op * 0.1),
    };
  });

  const quarterDates = [
    { end: '2023-06-30', name: 'Jun 2023' },
    { end: '2023-09-30', name: 'Sep 2023' },
    { end: '2023-12-31', name: 'Dec 2023' },
    { end: '2024-03-31', name: 'Mar 2024' },
    { end: '2024-06-30', name: 'Jun 2024' },
    { end: '2024-09-30', name: 'Sep 2024' },
  ];

  const qtrSales = Math.round(spec.baseSales / 4);
  const qtrOp = Math.round(qtrSales * (spec.opmPercent / 100));
  const quarters = quarterDates.map((qd) => ({
    periodEnd: qd.end,
    periodName: qd.name,
    sales: qtrSales,
    expenses: qtrSales - qtrOp,
    operatingProfit: qtrOp,
    opmPercent: spec.opmPercent,
    otherIncome: Math.round(qtrSales * 0.02),
    interest: Math.round(qtrSales * 0.01),
    depreciation: Math.round(qtrSales * 0.03),
    profitBeforeTax: Math.round(qtrOp * 0.9),
    taxAmount: Math.round(qtrOp * 0.9 * 0.25),
    netProfit: Math.round(qtrOp * 0.9 * 0.75),
    eps: Math.round(((qtrOp * 0.9 * 0.75) / spec.sharesOutstanding) * 100) / 100,
  }));

  const shareholding = [
    { quarterEnd: '2024-03-31', quarterName: 'Mar 2024', promoterHolding: spec.promoterHolding, promoterPledged: 0.0, fiiHolding: 25.5, diiHolding: 20.5, governmentHolding: 0.2, publicHolding: Math.max(0, 100 - spec.promoterHolding - 46.2), numShareholders: 2500000 },
    { quarterEnd: '2024-06-30', quarterName: 'Jun 2024', promoterHolding: spec.promoterHolding, promoterPledged: 0.0, fiiHolding: 25.8, diiHolding: 20.8, governmentHolding: 0.2, publicHolding: Math.max(0, 100 - spec.promoterHolding - 46.8), numShareholders: 2580000 },
    { quarterEnd: '2024-09-30', quarterName: 'Sep 2024', promoterHolding: spec.promoterHolding, promoterPledged: 0.0, fiiHolding: 26.0, diiHolding: 21.0, governmentHolding: 0.2, publicHolding: Math.max(0, 100 - spec.promoterHolding - 47.2), numShareholders: 2650000 },
  ];

  const documents = [
    { category: 'ANNUAL_REPORT' as const, title: `${spec.name} Annual Report FY24`, date: '2024-06-15', url: `${spec.website}/annual-report-fy24`, fileSizeMb: 18.2 },
    { category: 'INVESTOR_PRESENTATION' as const, title: `${spec.symbol} Q2 FY25 Investor Presentation`, date: '2024-10-20', url: `${spec.website}/investor-presentation-q2fy25`, fileSizeMb: 5.4 },
    { category: 'CONCALL_TRANSCRIPT' as const, title: `${spec.symbol} Q2 FY25 Earnings Call Transcript`, date: '2024-10-21', url: `${spec.website}/concall-q2fy25`, fileSizeMb: 1.6 },
  ];

  return {
    company: {
      symbol: spec.symbol,
      name: spec.name,
      isin: spec.isin,
      bseCode: spec.bseCode,
      nseSymbol: spec.nseSymbol,
      sector: spec.sector,
      industry: spec.industry,
      about: spec.about,
      website: spec.website,
      faceValue: spec.faceValue,
      currentPrice: spec.currentPrice,
      high52w: spec.high52w,
      low52w: spec.low52w,
      marketCap: spec.marketCap,
      sharesOutstanding: spec.sharesOutstanding,
    },
    annuals,
    quarters,
    shareholding,
    corporateActions: [
      { actionType: 'DIVIDEND' as const, exDate: '2024-07-15', ratioNumerator: Math.round(spec.currentPrice * 0.015), ratioDenominator: 1, adjustmentFactor: 1.0, description: `Annual Dividend of ₹${Math.round(spec.currentPrice * 0.015)} per share` }
    ],
    documents,
    insiderTrades: []
  };
}

export function getAllExpandedCompanies(): GoldenCompanyData[] {
  return EXPANDED_UNIVERSE_SPECS.map(generateCompanyDataset);
}
