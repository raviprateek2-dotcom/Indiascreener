export type SupportedLanguage = "en" | "hi" | "gu" | "ta";

export interface TermTranslation {
  en: string;
  hi: string;
  gu: string;
  ta: string;
}

export const FINANCIAL_GLOSSARY: Record<string, TermTranslation> = {
  market_cap: {
    en: "Market Capitalization",
    hi: "बाज़ार पूँजीकरण (Market Cap)",
    gu: "બજાર મૂડીકરણ (Market Cap)",
    ta: "சந்தை மூலதனம் (Market Cap)",
  },
  current_price: {
    en: "Current Price",
    hi: "वर्तमान मूल्य (CMP)",
    gu: "હાલનો ભાવ (CMP)",
    ta: "தற்போதைய விலை (CMP)",
  },
  roce: {
    en: "Return on Capital Employed (ROCE)",
    hi: "नियोजित पूँजी पर प्रतिफल (ROCE)",
    gu: "રોકાયેલી મૂડી પર વળતર (ROCE)",
    ta: "பயன்படுத்தப்பட்ட மூலதனத்தின் மீதான வருவாய் (ROCE)",
  },
  roe: {
    en: "Return on Equity (ROE)",
    hi: "इक्विटी पर प्रतिफल (ROE)",
    gu: "ઇક્વિટી પર વળતર (ROE)",
    ta: "பங்கு மீதான வருவாய் (ROE)",
  },
  pe_ratio: {
    en: "Price to Earnings (P/E)",
    hi: "मूल्य से कमाई अनुपात (P/E)",
    gu: "કિંમતથી કમાણી ગુણોત્તર (P/E)",
    ta: "விலை வருவாய் விகிதம் (P/E)",
  },
  operating_cash_flow: {
    en: "Operating Cash Flow (CFO)",
    hi: "परिचालन नकदी प्रवाह (CFO)",
    gu: "ઓપરેટિંગ કેશ ફ્લો (CFO)",
    ta: "இயக்க பணப்புழக்கம் (CFO)",
  },
  free_cash_flow: {
    en: "Free Cash Flow (FCF)",
    hi: "मुक्त नकदी प्रवाह (FCF)",
    gu: "મુક્ત રોકડ પ્રવાહ (FCF)",
    ta: "இலவச பணப்புழக்கம் (FCF)",
  },
  net_profit: {
    en: "Net Profit (PAT)",
    hi: "शुद्ध लाभ (Net Profit)",
    gu: "ચોખ્ખો નફો (Net Profit)",
    ta: "நிகர லாபம் (Net Profit)",
  },
  debt_to_equity: {
    en: "Debt to Equity",
    hi: "ऋण से इक्विटी अनुपात",
    gu: "દેવું થી ઇક્વિટી ગુણોત્તર",
    ta: "கடன் மற்றும் பங்கு விகிதம்",
  },
  promoter_pledging: {
    en: "Promoter Pledging",
    hi: "प्रमोटर शेयर गिरवी (Pledging)",
    gu: "પ્રમોટર શેર ગિરવે (Pledging)",
    ta: "பங்குதாரர் அடமானம் (Pledging)",
  },
};

export function translateTerm(termKey: string, lang: SupportedLanguage = "en"): string {
  const term = FINANCIAL_GLOSSARY[termKey];
  if (!term) return termKey;
  return term[lang] || term.en;
}
