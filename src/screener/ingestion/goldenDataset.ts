export interface GoldenCompanyData {
  company: {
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
  };
  annuals: Array<{
    fiscalYear: number;
    periodEnd: string;
    periodName: string;
    sales: number;
    expenses: number;
    materialCost: number;
    employeeCost: number;
    otherExpenses: number;
    operatingProfit: number;
    opmPercent: number;
    otherIncome: number;
    interest: number;
    depreciation: number;
    profitBeforeTax: number;
    taxAmount: number;
    taxPercent: number;
    netProfit: number;
    eps: number;
    dividendPayoutPercent: number;
    equityCapital: number;
    reserves: number;
    borrowings: number;
    otherLiabilities: number;
    totalLiabilities: number;
    fixedAssets: number;
    cwip: number;
    investments: number;
    otherAssets: number;
    totalAssets: number;
    cfOperating: number;
    cfInvesting: number;
    cfFinancing: number;
    cfNet: number;
  }>;
  quarters: Array<{
    periodEnd: string;
    periodName: string;
    sales: number;
    expenses: number;
    operatingProfit: number;
    opmPercent: number;
    otherIncome: number;
    interest: number;
    depreciation: number;
    profitBeforeTax: number;
    taxAmount: number;
    netProfit: number;
    eps: number;
  }>;
  shareholding: Array<{
    quarterEnd: string;
    quarterName: string;
    promoterHolding: number;
    promoterPledged: number;
    fiiHolding: number;
    diiHolding: number;
    governmentHolding: number;
    publicHolding: number;
    numShareholders: number;
  }>;
  corporateActions: Array<{
    actionType: 'SPLIT' | 'BONUS' | 'RIGHTS' | 'DIVIDEND';
    exDate: string;
    ratioNumerator: number;
    ratioDenominator: number;
    adjustmentFactor: number;
    description: string;
  }>;
  documents: Array<{
    category: 'ANNUAL_REPORT' | 'INVESTOR_PRESENTATION' | 'CONCALL_TRANSCRIPT' | 'CREDIT_RATING' | 'ANNOUNCEMENT';
    title: string;
    date: string;
    url: string;
    fileSizeMb: number;
  }>;
  insiderTrades: Array<{
    personName: string;
    category: string;
    transactionType: string;
    numShares: number;
    valueCr: number;
    date: string;
  }>;
}

export const GOLDEN_DATASET: GoldenCompanyData[] = [
  // 1. TCS (Tata Consultancy Services Ltd)
  {
    company: {
      symbol: 'TCS',
      name: 'Tata Consultancy Services Ltd',
      isin: 'INE467B01029',
      bseCode: '532540',
      nseSymbol: 'TCS',
      sector: 'Information Technology',
      industry: 'IT Services & Consulting',
      about: 'Tata Consultancy Services is an IT services, consulting and business solutions organization that has been partnering with many of the world’s largest businesses in their transformation journeys for over 55 years.',
      website: 'https://www.tcs.com',
      faceValue: 1.00,
      currentPrice: 4120.50,
      high52w: 4585.90,
      low52w: 3313.00,
      marketCap: 1490800.00,
      sharesOutstanding: 361.80,
    },
    annuals: [
      {
        fiscalYear: 2015, periodEnd: '2015-03-31', periodName: 'Mar 2015',
        sales: 94648, expenses: 69941, materialCost: 1200, employeeCost: 51200, otherExpenses: 17541,
        operatingProfit: 24707, opmPercent: 26.10, otherIncome: 3778, interest: 104, depreciation: 1800,
        profitBeforeTax: 26581, taxAmount: 6517, taxPercent: 24.52, netProfit: 20064, eps: 51.20, dividendPayoutPercent: 41.5,
        equityCapital: 196, reserves: 50439, borrowings: 240, otherLiabilities: 12850, totalLiabilities: 63725,
        fixedAssets: 11200, cwip: 1800, investments: 18400, otherAssets: 32325, totalAssets: 63725,
        cfOperating: 19400, cfInvesting: -4100, cfFinancing: -13200, cfNet: 2100
      },
      {
        fiscalYear: 2018, periodEnd: '2018-03-31', periodName: 'Mar 2018',
        sales: 123104, expenses: 90578, materialCost: 1500, employeeCost: 66800, otherExpenses: 22278,
        operatingProfit: 32526, opmPercent: 26.42, otherIncome: 3600, interest: 52, depreciation: 2014,
        profitBeforeTax: 34060, taxAmount: 8212, taxPercent: 24.11, netProfit: 25848, eps: 67.50, dividendPayoutPercent: 44.0,
        equityCapital: 191, reserves: 84937, borrowings: 245, otherLiabilities: 18200, totalLiabilities: 103573,
        fixedAssets: 12400, cwip: 2100, investments: 36000, otherAssets: 53073, totalAssets: 103573,
        cfOperating: 26400, cfInvesting: -6100, cfFinancing: -19100, cfNet: 1200
      },
      {
        fiscalYear: 2021, periodEnd: '2021-03-31', periodName: 'Mar 2021',
        sales: 164177, expenses: 117631, materialCost: 1900, employeeCost: 89000, otherExpenses: 26731,
        operatingProfit: 46546, opmPercent: 28.35, otherIncome: 3134, interest: 637, depreciation: 4065,
        profitBeforeTax: 44978, taxAmount: 11184, taxPercent: 24.87, netProfit: 33794, eps: 89.31, dividendPayoutPercent: 52.0,
        equityCapital: 370, reserves: 86063, borrowings: 0, otherLiabilities: 27400, totalLiabilities: 113833,
        fixedAssets: 21500, cwip: 1400, investments: 29500, otherAssets: 61433, totalAssets: 113833,
        cfOperating: 38800, cfInvesting: -4200, cfFinancing: -33100, cfNet: 1500
      },
      {
        fiscalYear: 2023, periodEnd: '2023-03-31', periodName: 'Mar 2023',
        sales: 225458, expenses: 166298, materialCost: 2400, employeeCost: 127500, otherExpenses: 36398,
        operatingProfit: 59160, opmPercent: 26.24, otherIncome: 3449, interest: 779, depreciation: 5022,
        profitBeforeTax: 56808, taxAmount: 14661, taxPercent: 25.81, netProfit: 42147, eps: 115.19, dividendPayoutPercent: 95.0,
        equityCapital: 366, reserves: 90058, borrowings: 0, otherLiabilities: 37200, totalLiabilities: 127624,
        fixedAssets: 24200, cwip: 1100, investments: 32000, otherAssets: 70324, totalAssets: 127624,
        cfOperating: 42000, cfInvesting: -3800, cfFinancing: -38000, cfNet: 200
      },
      {
        fiscalYear: 2024, periodEnd: '2024-03-31', periodName: 'Mar 2024',
        sales: 240893, expenses: 176527, materialCost: 2600, employeeCost: 135800, otherExpenses: 38127,
        operatingProfit: 64366, opmPercent: 26.72, otherIncome: 4180, interest: 846, depreciation: 5122,
        profitBeforeTax: 62578, taxAmount: 16480, taxPercent: 26.34, netProfit: 46098, eps: 127.41, dividendPayoutPercent: 92.5,
        equityCapital: 362, reserves: 90127, borrowings: 0, otherLiabilities: 38500, totalLiabilities: 128989,
        fixedAssets: 25100, cwip: 950, investments: 34000, otherAssets: 68939, totalAssets: 128989,
        cfOperating: 44300, cfInvesting: -4100, cfFinancing: -40000, cfNet: 200
      }
    ],
    quarters: [
      { periodEnd: '2023-06-30', periodName: 'Jun 2023', sales: 59381, expenses: 43900, operatingProfit: 15481, opmPercent: 26.07, otherIncome: 1200, interest: 205, depreciation: 1250, profitBeforeTax: 15226, taxAmount: 4150, netProfit: 11076, eps: 30.28 },
      { periodEnd: '2023-09-30', periodName: 'Sep 2023', sales: 59692, expenses: 43700, operatingProfit: 15992, opmPercent: 26.79, otherIncome: 1050, interest: 210, depreciation: 1280, profitBeforeTax: 15552, taxAmount: 4110, netProfit: 11442, eps: 31.28 },
      { periodEnd: '2023-12-31', periodName: 'Dec 2023', sales: 60583, expenses: 44200, operatingProfit: 16383, opmPercent: 27.04, otherIncome: 980, interest: 215, depreciation: 1290, profitBeforeTax: 15858, taxAmount: 4761, netProfit: 11097, eps: 30.34 },
      { periodEnd: '2024-03-31', periodName: 'Mar 2024', sales: 61237, expenses: 44727, operatingProfit: 16510, opmPercent: 26.96, otherIncome: 950, interest: 216, depreciation: 1302, profitBeforeTax: 15942, taxAmount: 3459, netProfit: 12483, eps: 34.51 },
      { periodEnd: '2024-06-30', periodName: 'Jun 2024', sales: 62613, expenses: 45900, operatingProfit: 16713, opmPercent: 26.69, otherIncome: 1100, interest: 220, depreciation: 1315, profitBeforeTax: 16278, taxAmount: 4238, netProfit: 12040, eps: 33.28 },
      { periodEnd: '2024-09-30', periodName: 'Sep 2024', sales: 64259, expenses: 47300, operatingProfit: 16959, opmPercent: 26.39, otherIncome: 1250, interest: 225, depreciation: 1330, profitBeforeTax: 16654, taxAmount: 4751, netProfit: 11903, eps: 32.90 }
    ],
    shareholding: [
      { quarterEnd: '2023-12-31', quarterName: 'Dec 2023', promoterHolding: 72.30, promoterPledged: 0.00, fiiHolding: 12.46, diiHolding: 10.12, governmentHolding: 0.05, publicHolding: 5.07, numShareholders: 2840000 },
      { quarterEnd: '2024-03-31', quarterName: 'Mar 2024', promoterHolding: 71.77, promoterPledged: 0.00, fiiHolding: 12.72, diiHolding: 10.45, governmentHolding: 0.05, publicHolding: 5.01, numShareholders: 2950000 },
      { quarterEnd: '2024-06-30', quarterName: 'Jun 2024', promoterHolding: 71.77, promoterPledged: 0.00, fiiHolding: 12.81, diiHolding: 10.51, governmentHolding: 0.05, publicHolding: 4.86, numShareholders: 3010000 },
      { quarterEnd: '2024-09-30', quarterName: 'Sep 2024', promoterHolding: 71.77, promoterPledged: 0.00, fiiHolding: 12.90, diiHolding: 10.58, governmentHolding: 0.05, publicHolding: 4.70, numShareholders: 3050000 }
    ],
    corporateActions: [
      { actionType: 'BONUS', exDate: '2018-05-31', ratioNumerator: 1, ratioDenominator: 1, adjustmentFactor: 0.500000, description: 'Bonus Issue 1:1' },
      { actionType: 'DIVIDEND', exDate: '2024-01-18', ratioNumerator: 27, ratioDenominator: 1, adjustmentFactor: 1.000000, description: 'Special Dividend Rs 18 + Interim Rs 9' }
    ],
    documents: [
      { category: 'ANNUAL_REPORT', title: 'TCS Integrated Annual Report FY 2023-24', date: '2024-06-12', url: 'https://www.tcs.com/investor-relations/annual-reports/fy24', fileSizeMb: 18.5 },
      { category: 'INVESTOR_PRESENTATION', title: 'TCS Investor Presentation Q2 FY25', date: '2024-10-10', url: 'https://www.tcs.com/investor-relations/earnings-presentation-q2fy25', fileSizeMb: 4.2 },
      { category: 'CONCALL_TRANSCRIPT', title: 'TCS Q2 FY25 Earnings Call Transcript', date: '2024-10-10', url: 'https://www.tcs.com/investor-relations/concall-transcript-q2fy25', fileSizeMb: 1.8 }
    ],
    insiderTrades: [
      { personName: 'Tata Sons Pvt Ltd', category: 'Promoter', transactionType: 'Market Sale', numShares: 23400000, valueCr: 9300.00, date: '2024-03-19' }
    ]
  },

  // 2. RELIANCE (Reliance Industries Ltd)
  {
    company: {
      symbol: 'RELIANCE',
      name: 'Reliance Industries Ltd',
      isin: 'INE002A01018',
      bseCode: '500325',
      nseSymbol: 'RELIANCE',
      sector: 'Energy & Petrochemicals',
      industry: 'Refining & Marketing',
      about: 'Reliance Industries Limited is a Fortune 500 company and the largest private sector corporation in India with diverse businesses spanning energy, petrochemicals, retail, telecommunications, and media.',
      website: 'https://www.ril.com',
      faceValue: 10.00,
      currentPrice: 1265.40,
      high52w: 1608.80,
      low52w: 1215.00,
      marketCap: 1712000.00,
      sharesOutstanding: 1352.90,
    },
    annuals: [
      {
        fiscalYear: 2018, periodEnd: '2018-03-31', periodName: 'Mar 2018',
        sales: 391677, expenses: 327483, materialCost: 242000, employeeCost: 10400, otherExpenses: 75083,
        operatingProfit: 64194, opmPercent: 16.39, otherIncome: 8862, interest: 8052, depreciation: 16706,
        profitBeforeTax: 48298, taxAmount: 12214, taxPercent: 25.29, netProfit: 36084, eps: 29.80, dividendPayoutPercent: 18.0,
        equityCapital: 5922, reserves: 287592, borrowings: 218763, otherLiabilities: 185400, totalLiabilities: 697677,
        fixedAssets: 398000, cwip: 165000, investments: 82000, otherAssets: 52677, totalAssets: 697677,
        cfOperating: 71200, cfInvesting: -68000, cfFinancing: 2200, cfNet: 5400
      },
      {
        fiscalYear: 2021, periodEnd: '2021-03-31', periodName: 'Mar 2021',
        sales: 486326, expenses: 405541, materialCost: 284000, employeeCost: 14800, otherExpenses: 106741,
        operatingProfit: 80785, opmPercent: 16.61, otherIncome: 16327, interest: 21189, depreciation: 26572,
        profitBeforeTax: 49351, taxAmount: -3469, taxPercent: -7.03, netProfit: 53739, eps: 41.50, dividendPayoutPercent: 16.5,
        equityCapital: 6445, reserves: 693727, borrowings: 251811, otherLiabilities: 282400, totalLiabilities: 1234383,
        fixedAssets: 531000, cwip: 125000, investments: 364000, otherAssets: 214383, totalAssets: 1234383,
        cfOperating: 26100, cfInvesting: -141000, cfFinancing: 118000, cfNet: 3100
      },
      {
        fiscalYear: 2023, periodEnd: '2023-03-31', periodName: 'Mar 2023',
        sales: 879468, expenses: 736798, materialCost: 561000, employeeCost: 24800, otherExpenses: 150998,
        operatingProfit: 142670, opmPercent: 16.22, otherIncome: 11846, interest: 19571, depreciation: 40303,
        profitBeforeTax: 94642, taxAmount: 20718, taxPercent: 21.89, netProfit: 73924, eps: 54.80, dividendPayoutPercent: 14.8,
        equityCapital: 6766, reserves: 709600, borrowings: 314708, otherLiabilities: 384000, totalLiabilities: 1415074,
        fixedAssets: 723000, cwip: 172000, investments: 382000, otherAssets: 138074, totalAssets: 1415074,
        cfOperating: 115000, cfInvesting: -138000, cfFinancing: 24000, cfNet: 1000
      },
      {
        fiscalYear: 2024, periodEnd: '2024-03-31', periodName: 'Mar 2024',
        sales: 901064, expenses: 745842, materialCost: 564000, employeeCost: 27500, otherExpenses: 154342,
        operatingProfit: 155222, opmPercent: 17.23, otherIncome: 12890, interest: 23293, depreciation: 50832,
        profitBeforeTax: 103987, taxAmount: 24967, taxPercent: 24.01, netProfit: 79020, eps: 58.40, dividendPayoutPercent: 15.2,
        equityCapital: 6766, reserves: 785860, borrowings: 334800, otherLiabilities: 412000, totalLiabilities: 1539426,
        fixedAssets: 789000, cwip: 198000, investments: 410000, otherAssets: 142426, totalAssets: 1539426,
        cfOperating: 142000, cfInvesting: -134000, cfFinancing: -6000, cfNet: 2000
      }
    ],
    quarters: [
      { periodEnd: '2023-06-30', periodName: 'Jun 2023', sales: 207559, expenses: 172000, operatingProfit: 35559, opmPercent: 17.13, otherIncome: 3800, interest: 5837, depreciation: 11775, profitBeforeTax: 21747, taxAmount: 5742, netProfit: 16005, eps: 11.83 },
      { periodEnd: '2023-09-30', periodName: 'Sep 2023', sales: 231886, expenses: 191000, operatingProfit: 40886, opmPercent: 17.63, otherIncome: 3840, interest: 5731, depreciation: 12581, profitBeforeTax: 26414, taxAmount: 6542, netProfit: 19872, eps: 14.69 },
      { periodEnd: '2023-12-31', periodName: 'Dec 2023', sales: 225086, expenses: 185000, operatingProfit: 40086, opmPercent: 17.81, otherIncome: 3900, interest: 5790, depreciation: 12903, profitBeforeTax: 25293, taxAmount: 5650, netProfit: 19643, eps: 14.52 },
      { periodEnd: '2024-03-31', periodName: 'Mar 2024', sales: 236533, expenses: 197842, operatingProfit: 38691, opmPercent: 16.36, otherIncome: 1350, interest: 5935, depreciation: 13573, profitBeforeTax: 20533, taxAmount: 7033, netProfit: 21243, eps: 15.70 },
      { periodEnd: '2024-06-30', periodName: 'Jun 2024', sales: 232316, expenses: 193500, operatingProfit: 38816, opmPercent: 16.71, otherIncome: 3200, interest: 5910, depreciation: 13596, profitBeforeTax: 22510, taxAmount: 5072, netProfit: 17438, eps: 12.89 },
      { periodEnd: '2024-09-30', periodName: 'Sep 2024', sales: 231535, expenses: 192500, operatingProfit: 39035, opmPercent: 16.86, otherIncome: 3400, interest: 6010, depreciation: 13960, profitBeforeTax: 22465, taxAmount: 5885, netProfit: 16580, eps: 12.26 }
    ],
    shareholding: [
      { quarterEnd: '2023-12-31', quarterName: 'Dec 2023', promoterHolding: 50.30, promoterPledged: 0.00, fiiHolding: 22.13, diiHolding: 16.42, governmentHolding: 0.16, publicHolding: 10.99, numShareholders: 3750000 },
      { quarterEnd: '2024-03-31', quarterName: 'Mar 2024', promoterHolding: 50.31, promoterPledged: 0.00, fiiHolding: 21.84, diiHolding: 16.81, governmentHolding: 0.16, publicHolding: 10.88, numShareholders: 3820000 },
      { quarterEnd: '2024-06-30', quarterName: 'Jun 2024', promoterHolding: 50.33, promoterPledged: 0.00, fiiHolding: 21.65, diiHolding: 17.15, governmentHolding: 0.16, publicHolding: 10.71, numShareholders: 3910000 },
      { quarterEnd: '2024-09-30', quarterName: 'Sep 2024', promoterHolding: 50.33, promoterPledged: 0.00, fiiHolding: 21.52, diiHolding: 17.48, governmentHolding: 0.16, publicHolding: 10.51, numShareholders: 4050000 }
    ],
    corporateActions: [
      { actionType: 'BONUS', exDate: '2024-10-28', ratioNumerator: 1, ratioDenominator: 1, adjustmentFactor: 0.500000, description: 'Bonus Issue 1:1' },
      { actionType: 'RIGHTS', exDate: '2020-05-13', ratioNumerator: 1, ratioDenominator: 15, adjustmentFactor: 0.985000, description: 'Rights Issue 1:15 at Rs 1257' }
    ],
    documents: [
      { category: 'ANNUAL_REPORT', title: 'RIL Integrated Annual Report 2023-24', date: '2024-08-07', url: 'https://www.ril.com/investor-relations/annual-reports/2024', fileSizeMb: 24.1 },
      { category: 'INVESTOR_PRESENTATION', title: 'RIL Financial Presentation Q2 FY25', date: '2024-10-14', url: 'https://www.ril.com/investor-relations/presentation-q2fy25', fileSizeMb: 6.8 },
      { category: 'ANNOUNCEMENT', title: 'Outcome of Board Meeting - Bonus Share Recommendation', date: '2024-09-05', url: 'https://www.bseindia.com/xml-data/corpfiling/AttachLive/ril-bonus.pdf', fileSizeMb: 0.8 }
    ],
    insiderTrades: []
  },

  // 3. INFY (Infosys Ltd)
  {
    company: {
      symbol: 'INFY',
      name: 'Infosys Ltd',
      isin: 'INE009A01021',
      bseCode: '500209',
      nseSymbol: 'INFY',
      sector: 'Information Technology',
      industry: 'IT Services & Consulting',
      about: 'Infosys is a global leader in next-generation digital services and consulting. We enable clients in more than 56 countries to navigate their digital transformation.',
      website: 'https://www.infosys.com',
      faceValue: 5.00,
      currentPrice: 1870.20,
      high52w: 1991.45,
      low52w: 1358.35,
      marketCap: 776500.00,
      sharesOutstanding: 415.20,
    },
    annuals: [
      {
        fiscalYear: 2018, periodEnd: '2018-03-31', periodName: 'Mar 2018',
        sales: 70522, expenses: 51108, materialCost: 800, employeeCost: 38200, otherExpenses: 12108,
        operatingProfit: 19414, opmPercent: 27.53, otherIncome: 3193, interest: 0, depreciation: 1863,
        profitBeforeTax: 20744, taxAmount: 4715, taxPercent: 22.73, netProfit: 16029, eps: 36.60, dividendPayoutPercent: 48.0,
        equityCapital: 1088, reserves: 63835, borrowings: 0, otherLiabilities: 14800, totalLiabilities: 79723,
        fixedAssets: 14200, cwip: 1100, investments: 24000, otherAssets: 40423, totalAssets: 79723,
        cfOperating: 14500, cfInvesting: -2100, cfFinancing: -12100, cfNet: 300
      },
      {
        fiscalYear: 2021, periodEnd: '2021-03-31', periodName: 'Mar 2021',
        sales: 100472, expenses: 72584, materialCost: 1100, employeeCost: 55400, otherExpenses: 16084,
        operatingProfit: 27888, opmPercent: 27.76, otherIncome: 2201, interest: 195, depreciation: 3267,
        profitBeforeTax: 26627, taxAmount: 7223, taxPercent: 27.13, netProfit: 19423, eps: 45.60, dividendPayoutPercent: 55.0,
        equityCapital: 2129, reserves: 74227, borrowings: 0, otherLiabilities: 21800, totalLiabilities: 98156,
        fixedAssets: 18400, cwip: 850, investments: 28500, otherAssets: 50406, totalAssets: 98156,
        cfOperating: 24100, cfInvesting: -3500, cfFinancing: -20100, cfNet: 500
      },
      {
        fiscalYear: 2023, periodEnd: '2023-03-31', periodName: 'Mar 2023',
        sales: 146767, expenses: 111629, materialCost: 1400, employeeCost: 84600, otherExpenses: 25629,
        operatingProfit: 35138, opmPercent: 23.94, otherIncome: 2701, interest: 284, depreciation: 4225,
        profitBeforeTax: 33330, taxAmount: 9214, taxPercent: 27.65, netProfit: 24108, eps: 57.60, dividendPayoutPercent: 62.0,
        equityCapital: 2069, reserves: 73338, borrowings: 0, otherLiabilities: 28400, totalLiabilities: 103807,
        fixedAssets: 21400, cwip: 700, investments: 29800, otherAssets: 51907, totalAssets: 103807,
        cfOperating: 23500, cfInvesting: -2800, cfFinancing: -20500, cfNet: 200
      },
      {
        fiscalYear: 2024, periodEnd: '2024-03-31', periodName: 'Mar 2024',
        sales: 153670, expenses: 117088, materialCost: 1500, employeeCost: 88500, otherExpenses: 27088,
        operatingProfit: 36582, opmPercent: 23.81, otherIncome: 4516, interest: 379, depreciation: 4684,
        profitBeforeTax: 36035, taxAmount: 9787, taxPercent: 27.16, netProfit: 26248, eps: 63.30, dividendPayoutPercent: 85.0,
        equityCapital: 2070, reserves: 83952, borrowings: 0, otherLiabilities: 31200, totalLiabilities: 117222,
        fixedAssets: 22800, cwip: 650, investments: 32000, otherAssets: 61772, totalAssets: 117222,
        cfOperating: 29400, cfInvesting: -3200, cfFinancing: -25800, cfNet: 400
      }
    ],
    quarters: [
      { periodEnd: '2023-06-30', periodName: 'Jun 2023', sales: 37933, expenses: 29050, operatingProfit: 8883, opmPercent: 23.42, otherIncome: 1100, interest: 90, depreciation: 1140, profitBeforeTax: 8753, taxAmount: 2808, netProfit: 5945, eps: 14.35 },
      { periodEnd: '2023-09-30', periodName: 'Sep 2023', sales: 38994, expenses: 29700, operatingProfit: 9294, opmPercent: 23.83, otherIncome: 1150, interest: 95, depreciation: 1160, profitBeforeTax: 9189, taxAmount: 2974, netProfit: 6215, eps: 14.99 },
      { periodEnd: '2023-12-31', periodName: 'Dec 2023', sales: 38821, expenses: 29850, operatingProfit: 8971, opmPercent: 23.11, otherIncome: 1210, interest: 96, depreciation: 1180, profitBeforeTax: 8905, taxAmount: 2800, netProfit: 6106, eps: 14.74 },
      { periodEnd: '2024-03-31', periodName: 'Mar 2024', sales: 37923, expenses: 28488, operatingProfit: 9435, opmPercent: 24.88, otherIncome: 1056, interest: 98, depreciation: 1204, profitBeforeTax: 9189, taxAmount: 1206, netProfit: 7982, eps: 19.22 },
      { periodEnd: '2024-06-30', periodName: 'Jun 2024', sales: 39315, expenses: 30100, operatingProfit: 9215, opmPercent: 23.44, otherIncome: 1300, interest: 102, depreciation: 1220, profitBeforeTax: 9193, taxAmount: 2825, netProfit: 6368, eps: 15.34 },
      { periodEnd: '2024-09-30', periodName: 'Sep 2024', sales: 40986, expenses: 31200, operatingProfit: 9786, opmPercent: 23.88, otherIncome: 1420, interest: 105, depreciation: 1240, profitBeforeTax: 9861, taxAmount: 3355, netProfit: 6506, eps: 15.67 }
    ],
    shareholding: [
      { quarterEnd: '2023-12-31', quarterName: 'Dec 2023', promoterHolding: 14.78, promoterPledged: 0.00, fiiHolding: 33.70, diiHolding: 35.25, governmentHolding: 0.22, publicHolding: 16.05, numShareholders: 3550000 },
      { quarterEnd: '2024-03-31', quarterName: 'Mar 2024', promoterHolding: 14.71, promoterPledged: 0.00, fiiHolding: 34.12, diiHolding: 35.91, governmentHolding: 0.22, publicHolding: 15.04, numShareholders: 3620000 },
      { quarterEnd: '2024-06-30', quarterName: 'Jun 2024', promoterHolding: 14.71, promoterPledged: 0.00, fiiHolding: 34.35, diiHolding: 36.10, governmentHolding: 0.22, publicHolding: 14.62, numShareholders: 3680000 },
      { quarterEnd: '2024-09-30', quarterName: 'Sep 2024', promoterHolding: 14.69, promoterPledged: 0.00, fiiHolding: 34.50, diiHolding: 36.32, governmentHolding: 0.22, publicHolding: 14.27, numShareholders: 3740000 }
    ],
    corporateActions: [
      { actionType: 'BONUS', exDate: '2018-09-04', ratioNumerator: 1, ratioDenominator: 1, adjustmentFactor: 0.500000, description: 'Bonus Issue 1:1' },
      { actionType: 'DIVIDEND', exDate: '2024-10-28', ratioNumerator: 21, ratioDenominator: 1, adjustmentFactor: 1.000000, description: 'Interim Dividend Rs 21 per share' }
    ],
    documents: [
      { category: 'ANNUAL_REPORT', title: 'Infosys Annual Report 2023-24', date: '2024-05-28', url: 'https://www.infosys.com/investors/reports-filings/annual-report/fy24', fileSizeMb: 19.8 },
      { category: 'INVESTOR_PRESENTATION', title: 'Infosys Performance Factsheet Q2 FY25', date: '2024-10-17', url: 'https://www.infosys.com/investors/reports-filings/quarterly-results/q2-fy25', fileSizeMb: 3.5 }
    ],
    insiderTrades: []
  },

  // 4. HDFCBANK (HDFC Bank Ltd)
  {
    company: {
      symbol: 'HDFCBANK',
      name: 'HDFC Bank Ltd',
      isin: 'INE040A01034',
      bseCode: '500180',
      nseSymbol: 'HDFCBANK',
      sector: 'Financial Services',
      industry: 'Private Sector Bank',
      about: 'HDFC Bank is India’s leading private sector bank offering a wide range of banking services covering commercial and investment banking on the wholesale side and transactional / branch banking on the retail side.',
      website: 'https://www.hdfcbank.com',
      faceValue: 1.00,
      currentPrice: 1780.00,
      high52w: 1812.00,
      low52w: 1363.55,
      marketCap: 1357000.00,
      sharesOutstanding: 762.30,
    },
    annuals: [
      {
        fiscalYear: 2018, periodEnd: '2018-03-31', periodName: 'Mar 2018',
        sales: 80241, expenses: 47614, materialCost: 0, employeeCost: 6800, otherExpenses: 40814,
        operatingProfit: 32627, opmPercent: 40.66, otherIncome: 15220, interest: 36416, depreciation: 1200,
        profitBeforeTax: 27500, taxAmount: 9012, taxPercent: 32.77, netProfit: 18488, eps: 35.80, dividendPayoutPercent: 22.0,
        equityCapital: 519, reserves: 105776, borrowings: 963165, otherLiabilities: 93800, totalLiabilities: 1163260,
        fixedAssets: 7600, cwip: 0, investments: 242000, otherAssets: 913660, totalAssets: 1163260,
        cfOperating: 16200, cfInvesting: -2100, cfFinancing: -11000, cfNet: 3100
      },
      {
        fiscalYear: 2021, periodEnd: '2021-03-31', periodName: 'Mar 2021',
        sales: 120827, expenses: 63442, materialCost: 0, employeeCost: 10400, otherExpenses: 53042,
        operatingProfit: 57385, opmPercent: 47.49, otherIncome: 25264, interest: 55978, depreciation: 1600,
        profitBeforeTax: 42200, taxAmount: 10335, taxPercent: 24.49, netProfit: 31865, eps: 57.90, dividendPayoutPercent: 18.0,
        equityCapital: 551, reserves: 203170, borrowings: 1492000, otherLiabilities: 121000, totalLiabilities: 1816721,
        fixedAssets: 9100, cwip: 0, investments: 443000, otherAssets: 1364621, totalAssets: 1816721,
        cfOperating: 42000, cfInvesting: -5400, cfFinancing: -32000, cfNet: 4600
      },
      {
        fiscalYear: 2023, periodEnd: '2023-03-31', periodName: 'Mar 2023',
        sales: 161585, expenses: 91164, materialCost: 0, employeeCost: 15500, otherExpenses: 75664,
        operatingProfit: 70421, opmPercent: 43.58, otherIncome: 31215, interest: 74743, depreciation: 2100,
        profitBeforeTax: 59800, taxAmount: 15689, taxPercent: 26.24, netProfit: 44111, eps: 79.30, dividendPayoutPercent: 24.0,
        equityCapital: 558, reserves: 279641, borrowings: 2043000, otherLiabilities: 164000, totalLiabilities: 2487199,
        fixedAssets: 11200, cwip: 0, investments: 517000, otherAssets: 1958999, totalAssets: 2487199,
        cfOperating: 64000, cfInvesting: -8200, cfFinancing: -48000, cfNet: 7800
      },
      {
        fiscalYear: 2024, periodEnd: '2024-03-31', periodName: 'Mar 2024',
        sales: 285437, expenses: 172900, materialCost: 0, employeeCost: 28500, otherExpenses: 144400,
        operatingProfit: 112537, opmPercent: 39.43, otherIncome: 46215, interest: 158200, depreciation: 3800,
        profitBeforeTax: 84200, taxAmount: 20100, taxPercent: 23.87, netProfit: 64100, eps: 84.10, dividendPayoutPercent: 23.2,
        equityCapital: 760, reserves: 444000, borrowings: 3120000, otherLiabilities: 215000, totalLiabilities: 3779760,
        fixedAssets: 18500, cwip: 0, investments: 712000, otherAssets: 3049260, totalAssets: 3779760,
        cfOperating: 88000, cfInvesting: -12000, cfFinancing: -65000, cfNet: 11000
      }
    ],
    quarters: [
      { periodEnd: '2023-06-30', periodName: 'Jun 2023', sales: 51168, expenses: 28800, operatingProfit: 22368, opmPercent: 43.71, otherIncome: 9230, interest: 27500, depreciation: 650, profitBeforeTax: 16200, taxAmount: 4250, netProfit: 11950, eps: 21.40 },
      { periodEnd: '2023-09-30', periodName: 'Sep 2023', sales: 78406, expenses: 47200, operatingProfit: 31206, opmPercent: 39.80, otherIncome: 10700, interest: 43100, depreciation: 980, profitBeforeTax: 21800, taxAmount: 4970, netProfit: 16830, eps: 22.20 },
      { periodEnd: '2023-12-31', periodName: 'Dec 2023', sales: 81719, expenses: 49100, operatingProfit: 32619, opmPercent: 39.92, otherIncome: 11100, interest: 45800, depreciation: 1020, profitBeforeTax: 22400, taxAmount: 5180, netProfit: 17220, eps: 22.70 },
      { periodEnd: '2024-03-31', periodName: 'Mar 2024', sales: 85144, expenses: 51200, operatingProfit: 33944, opmPercent: 39.87, otherIncome: 12200, interest: 47900, depreciation: 1150, profitBeforeTax: 23800, taxAmount: 5700, netProfit: 18100, eps: 23.80 },
      { periodEnd: '2024-06-30', periodName: 'Jun 2024', sales: 83701, expenses: 50400, operatingProfit: 33301, opmPercent: 39.79, otherIncome: 10800, interest: 47600, depreciation: 1120, profitBeforeTax: 21600, taxAmount: 4900, netProfit: 16700, eps: 21.90 },
      { periodEnd: '2024-09-30', periodName: 'Sep 2024', sales: 85500, expenses: 51100, operatingProfit: 34400, opmPercent: 40.23, otherIncome: 11400, interest: 48200, depreciation: 1150, profitBeforeTax: 22800, taxAmount: 5200, netProfit: 17600, eps: 23.10 }
    ],
    shareholding: [
      { quarterEnd: '2023-12-31', quarterName: 'Dec 2023', promoterHolding: 0.00, promoterPledged: 0.00, fiiHolding: 52.18, diiHolding: 30.64, governmentHolding: 0.15, publicHolding: 17.03, numShareholders: 4120000 },
      { quarterEnd: '2024-03-31', quarterName: 'Mar 2024', promoterHolding: 0.00, promoterPledged: 0.00, fiiHolding: 47.83, diiHolding: 33.59, governmentHolding: 0.15, publicHolding: 18.43, numShareholders: 4350000 },
      { quarterEnd: '2024-06-30', quarterName: 'Jun 2024', promoterHolding: 0.00, promoterPledged: 0.00, fiiHolding: 47.16, diiHolding: 34.62, governmentHolding: 0.15, publicHolding: 18.07, numShareholders: 4450000 },
      { quarterEnd: '2024-09-30', quarterName: 'Sep 2024', promoterHolding: 0.00, promoterPledged: 0.00, fiiHolding: 46.85, diiHolding: 35.18, governmentHolding: 0.15, publicHolding: 17.82, numShareholders: 4580000 }
    ],
    corporateActions: [
      { actionType: 'SPLIT', exDate: '2019-09-19', ratioNumerator: 1, ratioDenominator: 2, adjustmentFactor: 0.500000, description: 'Stock Split from Rs 2 to Rs 1' }
    ],
    documents: [
      { category: 'ANNUAL_REPORT', title: 'HDFC Bank Annual Report FY 2023-24', date: '2024-07-15', url: 'https://www.hdfcbank.com/personal/about-us/investor-relations/annual-reports', fileSizeMb: 28.5 },
      { category: 'INVESTOR_PRESENTATION', title: 'Investor Presentation Q2 FY25', date: '2024-10-19', url: 'https://www.hdfcbank.com/investor-presentation-q2fy25', fileSizeMb: 5.1 }
    ],
    insiderTrades: []
  },

  // 5. TATAMOTORS (Tata Motors Ltd)
  {
    company: {
      symbol: 'TATAMOTORS',
      name: 'Tata Motors Ltd',
      isin: 'INE155A01022',
      bseCode: '500570',
      nseSymbol: 'TATAMOTORS',
      sector: 'Automobile',
      industry: 'Commercial Vehicles & Passenger Cars',
      about: 'Tata Motors Group is a leading global automobile manufacturer with a portfolio that includes a wide range of cars, utility vehicles, pick-ups, trucks and buses, including luxury brand Jaguar Land Rover.',
      website: 'https://www.tatamotors.com',
      faceValue: 2.00,
      currentPrice: 835.60,
      high52w: 1179.05,
      low52w: 755.00,
      marketCap: 307200.00,
      sharesOutstanding: 367.60,
    },
    annuals: [
      {
        fiscalYear: 2018, periodEnd: '2018-03-31', periodName: 'Mar 2018',
        sales: 294348, expenses: 260100, materialCost: 185000, employeeCost: 30200, otherExpenses: 44900,
        operatingProfit: 34248, opmPercent: 11.64, otherIncome: 4125, interest: 4682, depreciation: 21553,
        profitBeforeTax: 12138, taxAmount: 3150, taxPercent: 25.95, netProfit: 8988, eps: 26.40, dividendPayoutPercent: 0,
        equityCapital: 679, reserves: 94749, borrowings: 88950, otherLiabilities: 147000, totalLiabilities: 331378,
        fixedAssets: 145000, cwip: 38000, investments: 20400, otherAssets: 127978, totalAssets: 331378,
        cfOperating: 24000, cfInvesting: -35000, cfFinancing: 11200, cfNet: 200
      },
      {
        fiscalYear: 2021, periodEnd: '2021-03-31', periodName: 'Mar 2021',
        sales: 249795, expenses: 217495, materialCost: 154000, employeeCost: 27600, otherExpenses: 35895,
        operatingProfit: 32300, opmPercent: 12.93, otherIncome: 2643, interest: 8097, depreciation: 23546,
        profitBeforeTax: -10474, taxAmount: 2542, taxPercent: -24.27, netProfit: -13016, eps: -34.80, dividendPayoutPercent: 0,
        equityCapital: 766, reserves: 54497, borrowings: 142131, otherLiabilities: 146000, totalLiabilities: 343394,
        fixedAssets: 162000, cwip: 21000, investments: 24500, otherAssets: 135894, totalAssets: 343394,
        cfOperating: 29000, cfInvesting: -20000, cfFinancing: -6200, cfNet: 2800
      },
      {
        fiscalYear: 2023, periodEnd: '2023-03-31', periodName: 'Mar 2023',
        sales: 345967, expenses: 314167, materialCost: 226000, employeeCost: 33500, otherExpenses: 54667,
        operatingProfit: 31800, opmPercent: 9.19, otherIncome: 4670, interest: 10225, depreciation: 24860,
        profitBeforeTax: 3385, taxAmount: 695, taxPercent: 20.53, netProfit: 2690, eps: 7.30, dividendPayoutPercent: 27.4,
        equityCapital: 766, reserves: 44556, borrowings: 125866, otherLiabilities: 164000, totalLiabilities: 335188,
        fixedAssets: 158000, cwip: 18000, investments: 27400, otherAssets: 131788, totalAssets: 335188,
        cfOperating: 42000, cfInvesting: -25000, cfFinancing: -16000, cfNet: 1000
      },
      {
        fiscalYear: 2024, periodEnd: '2024-03-31', periodName: 'Mar 2024',
        sales: 437928, expenses: 379528, materialCost: 282000, employeeCost: 38200, otherExpenses: 59328,
        operatingProfit: 58400, opmPercent: 13.34, otherIncome: 5310, interest: 9870, depreciation: 26820,
        profitBeforeTax: 27020, taxAmount: -4770, taxPercent: -17.65, netProfit: 31807, eps: 82.80, dividendPayoutPercent: 7.2,
        equityCapital: 766, reserves: 84040, borrowings: 86450, otherLiabilities: 182000, totalLiabilities: 353256,
        fixedAssets: 172000, cwip: 16500, investments: 32000, otherAssets: 132756, totalAssets: 353256,
        cfOperating: 68000, cfInvesting: -32000, cfFinancing: -34000, cfNet: 2000
      }
    ],
    quarters: [
      { periodEnd: '2023-06-30', periodName: 'Jun 2023', sales: 102236, expenses: 88700, operatingProfit: 13536, opmPercent: 13.24, otherIncome: 1200, interest: 2600, depreciation: 6400, profitBeforeTax: 5736, taxAmount: 2530, netProfit: 3206, eps: 8.36 },
      { periodEnd: '2023-09-30', periodName: 'Sep 2023', sales: 105128, expenses: 91400, operatingProfit: 13728, opmPercent: 13.06, otherIncome: 1340, interest: 2510, depreciation: 6600, profitBeforeTax: 5958, taxAmount: 2194, netProfit: 3764, eps: 9.81 },
      { periodEnd: '2023-12-31', periodName: 'Dec 2023', sales: 110577, expenses: 94800, operatingProfit: 15777, opmPercent: 14.27, otherIncome: 1450, interest: 2480, depreciation: 6800, profitBeforeTax: 7947, taxAmount: 840, netProfit: 7107, eps: 18.52 },
      { periodEnd: '2024-03-31', periodName: 'Mar 2024', sales: 119987, expenses: 104628, operatingProfit: 15359, opmPercent: 12.80, otherIncome: 1320, interest: 2280, depreciation: 7020, profitBeforeTax: 7379, taxAmount: -10351, netProfit: 17730, eps: 46.11 },
      { periodEnd: '2024-06-30', periodName: 'Jun 2024', sales: 108048, expenses: 92800, operatingProfit: 15248, opmPercent: 14.11, otherIncome: 1400, interest: 2150, depreciation: 7100, profitBeforeTax: 7398, taxAmount: 1850, netProfit: 5548, eps: 14.46 },
      { periodEnd: '2024-09-30', periodName: 'Sep 2024', sales: 101450, expenses: 88500, operatingProfit: 12950, opmPercent: 12.76, otherIncome: 1250, interest: 2100, depreciation: 7200, profitBeforeTax: 4900, taxAmount: 1500, netProfit: 3400, eps: 8.86 }
    ],
    shareholding: [
      { quarterEnd: '2023-12-31', quarterName: 'Dec 2023', promoterHolding: 46.36, promoterPledged: 1.48, fiiHolding: 18.62, diiHolding: 17.65, governmentHolding: 0.14, publicHolding: 17.23, numShareholders: 4210000 },
      { quarterEnd: '2024-03-31', quarterName: 'Mar 2024', promoterHolding: 46.36, promoterPledged: 1.48, fiiHolding: 19.20, diiHolding: 17.41, governmentHolding: 0.14, publicHolding: 16.89, numShareholders: 4380000 },
      { quarterEnd: '2024-06-30', quarterName: 'Jun 2024', promoterHolding: 46.36, promoterPledged: 1.48, fiiHolding: 18.15, diiHolding: 17.75, governmentHolding: 0.14, publicHolding: 17.60, numShareholders: 4520000 },
      { quarterEnd: '2024-09-30', quarterName: 'Sep 2024', promoterHolding: 46.36, promoterPledged: 0.00, fiiHolding: 18.25, diiHolding: 17.90, governmentHolding: 0.14, publicHolding: 17.35, numShareholders: 4650000 }
    ],
    corporateActions: [
      { actionType: 'DIVIDEND', exDate: '2024-06-11', ratioNumerator: 6, ratioDenominator: 1, adjustmentFactor: 1.000000, description: 'Final Dividend Rs 3 + Special Rs 3' }
    ],
    documents: [
      { category: 'ANNUAL_REPORT', title: 'Tata Motors 79th Annual Report 2023-24', date: '2024-06-05', url: 'https://www.tatamotors.com/investors/annual-reports', fileSizeMb: 26.2 },
      { category: 'INVESTOR_PRESENTATION', title: 'Tata Motors Q2 FY25 Earnings Presentation', date: '2024-11-08', url: 'https://www.tatamotors.com/investor-presentation-q2fy25', fileSizeMb: 7.4 }
    ],
    insiderTrades: []
  },

  // 6. ITC (ITC Ltd)
  {
    company: {
      symbol: 'ITC',
      name: 'ITC Ltd',
      isin: 'INE154A01025',
      bseCode: '500875',
      nseSymbol: 'ITC',
      sector: 'Fast Moving Consumer Goods',
      industry: 'Diversified FMCG & Cigarettes',
      about: 'ITC is one of India’s foremost private sector companies and a diversified conglomerate with businesses spanning Consumer Goods, Hotels, Paperboards & Packaging, Agri Business and Information Technology.',
      website: 'https://www.itcportal.com',
      faceValue: 1.00,
      currentPrice: 468.50,
      high52w: 528.55,
      low52w: 399.30,
      marketCap: 585400.00,
      sharesOutstanding: 1249.50,
    },
    annuals: [
      {
        fiscalYear: 2021, periodEnd: '2021-03-31', periodName: 'Mar 2021',
        sales: 49272, expenses: 33750, materialCost: 18200, employeeCost: 4800, otherExpenses: 10750,
        operatingProfit: 15522, opmPercent: 31.50, otherIncome: 3251, interest: 45, depreciation: 1561,
        profitBeforeTax: 17167, taxAmount: 4136, taxPercent: 24.09, netProfit: 13031, eps: 10.60, dividendPayoutPercent: 101.0,
        equityCapital: 1230, reserves: 57774, borrowings: 5, otherLiabilities: 11200, totalLiabilities: 70209,
        fixedAssets: 21800, cwip: 3200, investments: 14800, otherAssets: 30409, totalAssets: 70209,
        cfOperating: 12500, cfInvesting: -2100, cfFinancing: -10400, cfNet: 0
      },
      {
        fiscalYear: 2023, periodEnd: '2023-03-31', periodName: 'Mar 2023',
        sales: 70919, expenses: 46970, materialCost: 28400, employeeCost: 5500, otherExpenses: 13070,
        operatingProfit: 23949, opmPercent: 33.77, otherIncome: 2450, interest: 42, depreciation: 1662,
        profitBeforeTax: 24695, taxAmount: 5942, taxPercent: 24.06, netProfit: 18753, eps: 15.10, dividendPayoutPercent: 84.5,
        equityCapital: 1242, reserves: 66258, borrowings: 5, otherLiabilities: 13500, totalLiabilities: 81005,
        fixedAssets: 23500, cwip: 2800, investments: 18200, otherAssets: 36505, totalAssets: 81005,
        cfOperating: 17800, cfInvesting: -2500, cfFinancing: -15300, cfNet: 0
      },
      {
        fiscalYear: 2024, periodEnd: '2024-03-31', periodName: 'Mar 2024',
        sales: 76840, expenses: 51220, materialCost: 31200, employeeCost: 6100, otherExpenses: 13920,
        operatingProfit: 25620, opmPercent: 33.34, otherIncome: 2580, interest: 46, depreciation: 1710,
        profitBeforeTax: 26444, taxAmount: 6015, taxPercent: 22.75, netProfit: 20429, eps: 16.35, dividendPayoutPercent: 84.0,
        equityCapital: 1248, reserves: 70412, borrowings: 6, otherLiabilities: 14200, totalLiabilities: 85866,
        fixedAssets: 24800, cwip: 2400, investments: 21200, otherAssets: 37466, totalAssets: 85866,
        cfOperating: 19400, cfInvesting: -2800, cfFinancing: -16600, cfNet: 0
      }
    ],
    quarters: [
      { periodEnd: '2023-06-30', periodName: 'Jun 2023', sales: 16995, expenses: 10745, operatingProfit: 6250, opmPercent: 36.78, otherIncome: 550, interest: 10, depreciation: 420, profitBeforeTax: 6370, taxAmount: 1470, netProfit: 4900, eps: 3.94 },
      { periodEnd: '2023-09-30', periodName: 'Sep 2023', sales: 17774, expenses: 11754, operatingProfit: 6020, opmPercent: 33.87, otherIncome: 580, interest: 11, depreciation: 430, profitBeforeTax: 6159, taxAmount: 1239, netProfit: 4920, eps: 3.95 },
      { periodEnd: '2023-12-31', periodName: 'Dec 2023', sales: 18018, expenses: 11994, operatingProfit: 6024, opmPercent: 33.43, otherIncome: 620, interest: 12, depreciation: 440, profitBeforeTax: 6192, taxAmount: 1613, netProfit: 4579, eps: 3.67 },
      { periodEnd: '2024-03-31', periodName: 'Mar 2024', sales: 17921, expenses: 11760, operatingProfit: 6161, opmPercent: 34.38, otherIncome: 640, interest: 13, depreciation: 420, profitBeforeTax: 6368, taxAmount: 1348, netProfit: 5020, eps: 4.02 }
    ],
    shareholding: [
      { quarterEnd: '2024-03-31', quarterName: 'Mar 2024', promoterHolding: 0.00, promoterPledged: 0.00, fiiHolding: 43.18, diiHolding: 42.12, governmentHolding: 0.08, publicHolding: 14.62, numShareholders: 3450000 },
      { quarterEnd: '2024-06-30', quarterName: 'Jun 2024', promoterHolding: 0.00, promoterPledged: 0.00, fiiHolding: 40.82, diiHolding: 44.51, governmentHolding: 0.08, publicHolding: 14.59, numShareholders: 3520000 }
    ],
    corporateActions: [
      { actionType: 'DIVIDEND', exDate: '2024-06-04', ratioNumerator: 7.50, ratioDenominator: 1, adjustmentFactor: 1.000000, description: 'Final Dividend Rs 7.50 per share' }
    ],
    documents: [
      { category: 'ANNUAL_REPORT', title: 'ITC Report & Accounts 2024', date: '2024-06-25', url: 'https://www.itcportal.com/about-itc/shareholder-value/annual-reports', fileSizeMb: 15.4 }
    ],
    insiderTrades: []
  },

  // 7. LT (Larsen & Toubro Ltd)
  {
    company: {
      symbol: 'LT',
      name: 'Larsen & Toubro Ltd',
      isin: 'INE018A01030',
      bseCode: '500510',
      nseSymbol: 'LT',
      sector: 'Infrastructure & Capital Goods',
      industry: 'Civil Construction & EPC',
      about: 'Larsen & Toubro is an Indian multinational engaged in EPC Projects, Hi-Tech Manufacturing and Services operating in over 50 countries worldwide.',
      website: 'https://www.larsentoubro.com',
      faceValue: 2.00,
      currentPrice: 3620.00,
      high52w: 3948.60,
      low52w: 2962.00,
      marketCap: 497600.00,
      sharesOutstanding: 137.45,
    },
    annuals: [
      {
        fiscalYear: 2021, periodEnd: '2021-03-31', periodName: 'Mar 2021',
        sales: 135979, expenses: 120349, materialCost: 75400, employeeCost: 24200, otherExpenses: 20749,
        operatingProfit: 15630, opmPercent: 11.49, otherIncome: 3429, interest: 3913, depreciation: 2904,
        profitBeforeTax: 12242, taxAmount: 3840, taxPercent: 31.37, netProfit: 8402, eps: 59.80, dividendPayoutPercent: 30.0,
        equityCapital: 281, reserves: 75587, borrowings: 132605, otherLiabilities: 112000, totalLiabilities: 320473,
        fixedAssets: 34500, cwip: 3200, investments: 28400, otherAssets: 254373, totalAssets: 320473,
        cfOperating: 22100, cfInvesting: -4500, cfFinancing: -16000, cfNet: 1600
      },
      {
        fiscalYear: 2023, periodEnd: '2023-03-31', periodName: 'Mar 2023',
        sales: 183341, expenses: 162590, materialCost: 104500, employeeCost: 31200, otherExpenses: 26890,
        operatingProfit: 20751, opmPercent: 11.32, otherIncome: 2927, interest: 3204, depreciation: 3502,
        profitBeforeTax: 16972, taxAmount: 4495, taxPercent: 26.48, netProfit: 12477, eps: 88.80, dividendPayoutPercent: 27.0,
        equityCapital: 281, reserves: 89033, borrowings: 118596, otherLiabilities: 128000, totalLiabilities: 335910,
        fixedAssets: 39500, cwip: 3800, investments: 32000, otherAssets: 260610, totalAssets: 335910,
        cfOperating: 24200, cfInvesting: -5800, cfFinancing: -17200, cfNet: 1200
      },
      {
        fiscalYear: 2024, periodEnd: '2024-03-31', periodName: 'Mar 2024',
        sales: 221113, expenses: 195700, materialCost: 128500, employeeCost: 36400, otherExpenses: 30800,
        operatingProfit: 25413, opmPercent: 11.49, otherIncome: 3120, interest: 3410, depreciation: 3820,
        profitBeforeTax: 21303, taxAmount: 5760, taxPercent: 27.04, netProfit: 15543, eps: 113.10, dividendPayoutPercent: 28.0,
        equityCapital: 275, reserves: 92840, borrowings: 114500, otherLiabilities: 145000, totalLiabilities: 352615,
        fixedAssets: 43200, cwip: 4100, investments: 36000, otherAssets: 269315, totalAssets: 352615,
        cfOperating: 28400, cfInvesting: -6400, cfFinancing: -20100, cfNet: 1900
      }
    ],
    quarters: [
      { periodEnd: '2023-06-30', periodName: 'Jun 2023', sales: 47882, expenses: 42680, operatingProfit: 5202, opmPercent: 10.86, otherIncome: 650, interest: 820, depreciation: 920, profitBeforeTax: 4112, taxAmount: 1020, netProfit: 3092, eps: 22.01 },
      { periodEnd: '2023-09-30', periodName: 'Sep 2023', sales: 51024, expenses: 45400, operatingProfit: 5624, opmPercent: 11.02, otherIncome: 710, interest: 840, depreciation: 940, profitBeforeTax: 4554, taxAmount: 1334, netProfit: 3220, eps: 22.92 },
      { periodEnd: '2023-12-31', periodName: 'Dec 2023', sales: 55128, expenses: 49400, operatingProfit: 5728, opmPercent: 10.39, otherIncome: 740, interest: 850, depreciation: 960, profitBeforeTax: 4658, taxAmount: 1064, netProfit: 3594, eps: 25.58 },
      { periodEnd: '2024-03-31', periodName: 'Mar 2024', sales: 67079, expenses: 58220, operatingProfit: 8859, opmPercent: 13.21, otherIncome: 1020, interest: 900, depreciation: 1000, profitBeforeTax: 7979, taxAmount: 2342, netProfit: 5637, eps: 40.12 }
    ],
    shareholding: [
      { quarterEnd: '2024-03-31', quarterName: 'Mar 2024', promoterHolding: 0.00, promoterPledged: 0.00, fiiHolding: 25.42, diiHolding: 37.81, governmentHolding: 0.18, publicHolding: 36.59, numShareholders: 3210000 },
      { quarterEnd: '2024-06-30', quarterName: 'Jun 2024', promoterHolding: 0.00, promoterPledged: 0.00, fiiHolding: 25.68, diiHolding: 38.12, governmentHolding: 0.18, publicHolding: 36.02, numShareholders: 3280000 }
    ],
    corporateActions: [
      { actionType: 'DIVIDEND', exDate: '2024-06-20', ratioNumerator: 28, ratioDenominator: 1, adjustmentFactor: 1.000000, description: 'Final Dividend Rs 28 per share' }
    ],
    documents: [
      { category: 'ANNUAL_REPORT', title: 'L&T Annual Report 2023-24', date: '2024-06-18', url: 'https://www.larsentoubro.com/investors/annual-reports', fileSizeMb: 22.1 }
    ],
    insiderTrades: []
  }
];
