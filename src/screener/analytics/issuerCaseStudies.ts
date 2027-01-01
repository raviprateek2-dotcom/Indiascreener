import type {
  CaseStudyContent,
  CaseStudyFigure,
  IssuerResearch,
} from "./caseStudyTypes.js";
import { additionalIssuerResearch } from "./additionalIssuerCaseStudies.js";

export type { IssuerResearch };

const fy26 = "2026-03-31";

const research: Readonly<Partial<Record<string, IssuerResearch>>> = {
  RELIANCE: {
    source: {
      title: "Reliance Industries FY2026 integrated annual report",
      url: "https://www.ril.com/reports/RIL-Integrated-Annual-Report-2025-26.pdf",
    },
    supporting: {
      title: "Reliance Industries FY2026 analyst presentation, page 7",
      url: "https://www.ril.com/sites/default/files/2026-04/FY2025-26_RIL_Analyst_Meeting.pdf#page=7",
    },
    thesis:
      "Refining and petrochemicals sell enormous volumes at a spread. Digital Services earned more EBITDA in FY2026, although Oil to Chemicals remained a much larger sales business. Retail adds another large revenue stream with different margins and working-capital needs.",
    customers:
      "Distributors and manufacturers buy fuels and chemical feedstocks. Retail consumers buy groceries, fashion and electronics, and households and businesses pay for digital connectivity and services.",
    revenue: [
      "Oil to Chemicals earns the spread between realised prices on fuels and chemicals and the cost of feedstocks and conversion. Upstream Oil and Gas earns from production volumes and realised prices.",
      "Retail earns a margin on merchandise sold through stores and online. Digital Services earns recurring plan fees and sells connectivity and enterprise services. The group’s Digital Services segment is wider than Jio Platforms alone.",
    ],
    operations: [
      "Secure feedstock, inventory and network capacity",
      "Process feedstock, stock stores or activate services",
      "Sell fuel and chemicals, merchandise or service plans",
      "Collect receipts and fund working capital and investment",
    ],
    challenge: [
      "Refining results remain exposed to crude sourcing, product spreads and trade disruptions. Management reported higher O2C EBITDA despite dislocation at year-end, while upstream Oil and Gas EBITDA fell.",
      "The FY2026 presentation includes ₹8,924 crore of gains from listed investments in Other EBITDA. It also reports soft fashion and lifestyle demand. Track operating earnings separately from treasury gains.",
    ],
    cash: "Refining and retail tie up cash in inventory. Mobile subscriptions can collect cash in advance, but network investment consumes cash. Compare segment EBITDA and group operating cash with capital expenditure.",
    advantage:
      "Integration of refining and petrochemicals gives management more choices on how to run feedstocks and sell outputs. Store and network scale can spread costs across customers, while demand and logistics still determine the payoff.",
    lessons: [
      "Compare segment earnings as well as sales. A large revenue base can carry a relatively thin spread.",
      "Separate recurring digital and retail performance from commodity cycles and investment gains. Track whether segment cash earnings keep pace with reinvestment.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 EBITDA by operating business",
        unit: "INR_CR",
        entries: [
          { label: "Digital Services", value: 76560 },
          { label: "Oil to Chemicals", value: 60546 },
          { label: "Retail", value: 27034 },
          { label: "Oil and Gas", value: 19050 },
        ],
        note: "Company presentation. Other EBITDA of ₹24,721 crore is outside this operating comparison and includes gains on listed investments.",
      },
    ],
  },
  JPL: {
    source: {
      title: "Jio Platforms FY2026 results in Reliance’s presentation, page 19",
      url: "https://www.ril.com/sites/default/files/2026-04/FY2025-26_RIL_Analyst_Meeting.pdf#page=19",
    },
    supporting: {
      title: "Jio Platforms financial statements through September 2026",
      url: "https://myjiostatic.cdn.jio.com/cms/assets/about/oct-26/Integrated-Filing-Financial-for-the-quarter-and-half-year-ended-September-30-2026.pdf",
    },
    thesis:
      "Jio Platforms turns a high fixed-cost network into recurring mobile, home broadband and enterprise payments. FY2026 operating revenue was ₹146,885 crore and EBITDA was ₹76,255 crore.",
    customers:
      "Mobile subscribers pay for data and voice bundles. Homes pay for fibre or fixed wireless broadband, and businesses pay for connectivity and digital services.",
    revenue: [
      "Subscriber additions, tariff and plan mix determine service revenue. Data usage drives network load and customer engagement, while the amount billed depends on the plan and other services purchased.",
      "Enterprise connectivity and digital services add revenue. The results combine businesses at Jio Platforms, rather than disclosing separate profit margins for all products.",
    ],
    operations: [
      "Buy spectrum and build network capacity",
      "Connect customers to mobile, home or enterprise plans",
      "Earn recurring plan fees and enterprise billings",
      "Fund network upgrades, leases and financing",
    ],
    challenge: [
      "The network must keep up with traffic without investing ahead of demand indefinitely. FY2026 depreciation and amortisation was ₹27,249 crore and finance costs were ₹8,653 crore.",
      "Subscriber growth can slow without adequate service quality or competitive tariffs. Measure revenue per subscriber alongside retention, broadband additions and network investment.",
    ],
    cash: "A prepaid recharge can bring in cash before service is supplied. Enterprise billing and collections follow contract terms. EBITDA precedes the cash costs of spectrum and network expansion.",
    advantage:
      "A network with many paying users can spread fixed costs widely and sell broadband or digital services to existing customers. Capacity upgrades and competition can erode those benefits.",
    lessons: [
      "Separate subscriber growth from pricing and mix. Usage growth alone does not tell you what a subscriber pays.",
      "Compare operating margins with capex, depreciation, and interest before judging the economics of 5G and fibre.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Jio Platforms FY2026 earnings stages",
        unit: "INR_CR",
        entries: [
          { label: "Revenue from operations", value: 146885 },
          { label: "EBITDA", value: 76255 },
          { label: "EBIT", value: 49006 },
          { label: "Profit after tax", value: 30049 },
        ],
        note: "Consolidated company results. These are sequential financial measures and should not be added together.",
      },
    ],
  },
  TCS: {
    source: {
      title: "TCS FY2026 integrated annual report",
      url: "https://www.tcs.com/content/dam/tcs/investor-relations/financial-statements/2025-26/ar/annual-report-2025-2026.pdf",
    },
    supporting: {
      title: "TCS FY2026 results and operating metrics",
      url: "https://www.tcs.com/content/dam/tcs/investor-relations/financial-statements/2025-26/q4/IND%20AS/Press%20Release%20-%20INR.pdf",
    },
    thesis:
      "TCS is paid to build, modernise and run clients’ technology. FY2026 rupee revenue rose 4.6%, while constant-currency revenue fell 2.4%. The two measures answer different questions about underlying demand and reported growth.",
    customers:
      "Banks, retailers, manufacturers and other large organisations contract TCS to run applications, modernise systems, migrate to cloud platforms and support business processes.",
    revenue: [
      "Clients pay for delivery capacity, agreed project outcomes or ongoing technology operations. Time-and-materials contracts monetise billable delivery. Fixed-price contracts earn a spread when delivery costs stay below the contracted fee.",
      "Recurring managed services can provide continuity. New deal value is spread over contract years and depends on delivery and scope, so it is not annual revenue.",
    ],
    operations: [
      "Win a contract and agree pricing",
      "Assign teams and deliver work",
      "Recognise revenue as services are performed",
      "Invoice under contract terms and collect",
    ],
    challenge: [
      "FY2026 annual reporting disclosed ₹1,388 crore of restructuring expenses, ₹2,128 crore for Labour Codes and ₹1,010 crore towards a legal claim. Reconcile reported earnings to management’s adjusted margins.",
      "AI and automation can reduce delivery hours while improving productivity. How much value TCS retains depends on fixed-price versus capacity-based pricing and contract renegotiation.",
    ],
    cash: "People are paid throughout delivery, while billing may lag until timesheets or milestones are accepted. Monitor receivables and contract assets alongside reported profit.",
    advantage:
      "Multi-year relationships and knowledge of complex client systems can help renewals. Measure the strength of these relationships through client revenue bands and renewal economics rather than relying on headline deal value.",
    lessons: [
      "Read constant-currency growth beside rupee growth before attributing the increase to client spending.",
      "Follow deal wins through start dates, billing, margin and collections. Evaluate AI on prices and margins as well as delivery efficiency.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Consolidated revenue from operations",
        unit: "INR_CR",
        entries: [
          { label: "FY2025", value: 255324 },
          { label: "FY2026", value: 267021 },
        ],
        note: "Audited rupee results. The issuer reported a 2.4% decline in FY2026 on a constant-currency basis.",
      },
    ],
  },
  SBIN: {
    source: {
      title: "State Bank of India FY2026 annual report, financial performance",
      url: "https://sbi.bank.in/documents/17836/58092042/Annual%2BReport%2BFY2026.pdf/0f165880-8752-4d67-6d87-422984f5cc3f?t=1778164340579#page=48",
    },
    supporting: {
      title: "SBI FY2026 results",
      url: "https://sbi.bank.in/documents/17836/53469043/SBI%2BPress%2BRelease%2BQ4FY26.pdf/fd1600b0-e4d6-bbf6-3c42-f572a278ca8f?t=1778230012819",
    },
    thesis:
      "SBI earns a spread by funding loans and investments with deposits and other liabilities. FY2026 net interest income rose 4.1%, while interest paid on deposits rose 7.6%. Fees and other income also materially contribute to profit.",
    customers:
      "Households, companies, farmers and government-linked customers use SBI’s deposit, lending, payment and servicing network.",
    revenue: [
      "SBI collects interest on loans and investments and pays interest on deposits and borrowings. The difference is net interest income. Fees, commissions, treasury activity and other items add non-interest income.",
      "Expense on the distribution network and provisions for credit losses reduce earnings. Bank results need a separate view from insurance or asset management subsidiaries.",
    ],
    operations: [
      "Gather deposits and funding",
      "Originate loans and invest surplus funds",
      "Earn interest spread and collect fees",
      "Pay operating costs and provide for credit losses",
    ],
    challenge: [
      "Deposit repricing can raise funding costs faster than loan yields grow. SBI’s FY2026 whole-bank net interest margin was 2.91%.",
      "Borrower defaults affect provisions and capital. Reported bank provisions and contingencies increased from ₹39,679 crore to ₹42,983 crore in FY2026.",
    ],
    cash: "Deposit and loan cash flows are core operations for a bank. Judge resilience through deposit mix, liquidity, margin, asset quality and capital rather than applying an industrial cash-conversion ratio.",
    advantage:
      "A broad deposit network can support funding and customer acquisition. Track its benefit through measurable deposit mix and funding costs.",
    lessons: [
      "Track loan growth together with deposit growth and the interest spread. Growth funded at higher prices can dilute margins.",
      "Read provisions and asset quality alongside net profit. Fee growth and treasury income have different durability.",
    ],
    figures: [
      {
        kind: "bars",
        title: "SBI FY2026 bank-level income after interest expense",
        unit: "INR_CR",
        entries: [
          { label: "Net interest income", value: 173120 },
          { label: "Other income", value: 73444 },
        ],
        note: "Bank-level results. Net interest income is after interest expense, before operating costs and credit provisions.",
      },
    ],
  },
  NSE: {
    source: {
      title: "NSE prospectus, operating revenue and regulatory exposure",
      url: "https://nsearchives.nseindia.com/web/banner/2026-06/NSEDRHP_20260617225350.pdf#page=31",
    },
    supporting: {
      title: "NSE FY2026 consolidated results",
      url: "https://nsearchives.nseindia.com/web/pressrelease/2026-05/PR_cc_05052026_20260505191148.pdf#page=16",
    },
    thesis:
      "National Stock Exchange of India earns primarily when people trade on its venues. FY2026 transaction charges generated ₹13,057 crore, about 79% of consolidated operating revenue.",
    customers:
      "Trading members connect market participants. Issuers pay for listing services, and brokerages, institutions and data vendors pay for market data and connectivity.",
    revenue: [
      "Transaction charges vary with the traded product and fee schedule. Listing fees, market-data feeds, data centre space and connectivity provide additional revenue.",
      "Volumes have a direct effect on the largest revenue line. Trading notional and statutory transaction taxes are separate from the exchange’s own revenue.",
    ],
    operations: [
      "Connect members and list products",
      "Match orders on the exchange",
      "Clear and settle obligations through clearing arrangements",
      "Collect transaction, listing and data fees",
    ],
    challenge: [
      "NSE’s filing says SEBI’s changes to option premiums, contract sizes and weekly expiries moderated trading volumes. FY2026 transaction charges fell about 4% despite revenue growth in some service lines.",
      "Trading systems require resilience and surveillance. Clearing and regulatory obligations can require resources even when transaction fees weaken.",
    ],
    cash: "Trading and related services generate exchange fees. When assessing cash available to shareholders, examine clearing-related obligations and regulatory contributions separately from cash collected in trading activity.",
    advantage:
      "Liquidity can attract more traders, whose orders in turn deepen liquidity. The business still depends on which products regulation permits and how easily participants can connect elsewhere.",
    lessons: [
      "Model transaction fees as trading activity times the effective fee rate, with separate assumptions for each product.",
      "Test how a change in derivatives rules affects fee concentration. Track the contribution of data, listing and connectivity separately.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Selected FY2026 consolidated revenue lines",
        unit: "INR_CR",
        entries: [
          { label: "Transaction charges", value: 13057 },
          { label: "Data connectivity", value: 1129 },
          { label: "Data feeds and terminals", value: 470.07 },
          { label: "Listing services", value: 352.44 },
        ],
        note: "Selected lines from the NSE filing and results. These lines do not add to total operating revenue.",
      },
    ],
  },
  SBILIFE: {
    source: {
      title: "SBI Life FY2026 annual report, premium income",
      url: "https://www.sbilife.co.in/documents/d/esg-fy-2025-26/sbi-esg-2026_pdf_sbi-life-integrated-annual-report#page=51",
    },
    supporting: {
      title: "SBI Life FY2026 results and value of new business",
      url: "https://www.sbilife.co.in/documents/d/sbil/News%2BRelease_Performance_Mar%2B2026%2BFinal",
    },
    thesis:
      "SBI Life collects new and renewal premiums. The value to shareholders depends on claims, reserves, expenses and the economics of the policy. In FY2026 renewals accounted for about 58% of gross written premium.",
    customers:
      "Individuals and employers purchase protection, savings and investment-linked policies through bank branches, agents and other channels.",
    revenue: [
      "New business generates first-year or single premiums. Existing policies contribute renewal premiums when customers retain them.",
      "Protection products price mortality risk, savings products depend on guarantees and investment returns, and linked policies recover charges under their terms. Premium received does not measure shareholder profit.",
    ],
    operations: [
      "Distribute and underwrite policies",
      "Collect new and renewal premiums",
      "Invest assets and maintain reserves",
      "Pay claims, maturities and surrender benefits",
    ],
    challenge: [
      "Linked products accounted for 60% of FY2026 annualised premium equivalent, making the product mix sensitive to capital market sentiment and retention.",
      "Bank distribution represented 60% of annualised premium equivalent. Distribution concentration, commission costs and regulatory terms matter.",
    ],
    cash: "Premiums arrive ahead of many claims and benefits. Reserves, solvency and future obligations constrain the cash available to shareholders. FY2026 value of new business margin was 27.5%.",
    advantage:
      "Access to bank customers makes policy distribution and renewals easier to scale. Persistency indicates whether that distribution translates into retained contracts.",
    lessons: [
      "Track value of new business and persistency alongside premium growth. New premiums can grow with a less profitable product mix.",
      "Separate policyholder assets from shareholder cash. Track solvency, channel mix and retention across cohorts.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 gross written premium components",
        unit: "INR_CR",
        entries: [
          { label: "Renewal premium", value: 58735 },
          { label: "Individual new business", value: 29783 },
          { label: "Group new business", value: 12768 },
        ],
        note: "Annual-report figures converted from billions of rupees to crore. Small differences reflect rounding.",
      },
    ],
  },
  BHARTIARTL: {
    source: {
      title: "Bharti Airtel Q4 FY2026 operating and financial highlights",
      url: "https://assets.airtel.in/static-assets/cms/investor/docs/quarterly_results/2025-26/Q4/Quarterly-Highlights.pdf",
    },
    thesis:
      "Airtel earns recurring fees from mobile, home broadband and business connectivity across India and Africa. In India, Q4 average monthly revenue per mobile user rose from ₹245 to ₹257.",
    customers:
      "Households buy mobile data, voice and broadband plans. Businesses buy enterprise links, managed connectivity and related services.",
    revenue: [
      "Plan price, active subscribers and premium-plan mix determine mobile revenue. Homes and business services add separate subscriptions and contracts.",
      "India reported Q4 revenue of ₹39,566 crore. Consolidated revenue of ₹55,383 crore also includes operations outside India and consolidation effects.",
    ],
    operations: [
      "Install network capacity and acquire spectrum",
      "Activate a mobile, home or enterprise connection",
      "Bill a plan or charge for contracted connectivity",
      "Collect fees and fund network capacity and leases",
    ],
    challenge: [
      "Airtel’s report distinguishes EBITDA from EBITDA after leases. Q4 group EBITDA margin was 57.8%, versus 51.7% after leases.",
      "Spectrum, sites and fibre need capital before their utilisation is known. Overseas results also need a currency and geography check.",
    ],
    cash: "Prepaid subscribers usually pay ahead of usage. Postpaid and enterprise customers are billed under their plans. Compare receipts and operating cash with lease payments and network spending.",
    advantage:
      "Dense network coverage and home broadband create the opportunity to serve more users on shared infrastructure and sell several services to the same household.",
    lessons: [
      "Track customers, average revenue per user and utilisation separately. Higher revenue per user can come from price or from better customer mix.",
      "Compare EBITDA after leases with capital expenditure and financing requirements. A higher operating margin is only part of the network-return picture.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Q4 FY2026 earnings margin before and after leases",
        unit: "%",
        entries: [
          { label: "Group EBITDA margin", value: 57.8 },
          { label: "Group EBITDA margin after leases", value: 51.7 },
        ],
        note: "Consolidated margin comparison from Airtel’s quarterly highlights.",
      },
    ],
  },
  HDFCBANK: {
    source: {
      title: "HDFC Bank FY2026 annual report, management letter",
      url: "https://www.hdfc.bank.in/content/dam/hdfcbankpws/in/en/pdf/ESG/Reports/HDFC_Bank_IR26.pdf#page=16",
    },
    thesis:
      "HDFC Bank earns interest spreads and fees. After absorbing HDFC Ltd.’s mortgage business, it has to fund longer-duration assets while protecting the spread. Deposits grew 14.4% and advances grew 12.1% in FY2026.",
    customers:
      "Households use savings and salary accounts, cards and mortgages. Businesses use cash management, payments and corporate or commercial lending.",
    revenue: [
      "The bank collects interest on loans and investments and pays interest on deposits and borrowings. It also earns fees on distribution, payments and banking services.",
      "The annual report says bank-level net revenue, which is net interest income plus other income, reached ₹191,218.6 crore. The insurance and asset management subsidiaries have separate economics.",
    ],
    operations: [
      "Gather deposits and term funding",
      "Originate and service loans, including mortgages",
      "Earn interest spread and banking fees",
      "Pay operating costs and make credit provisions",
    ],
    challenge: [
      "Management said assets repriced faster than deposits, putting pressure on the net interest margin. FY2026 net interest margin on average assets was 3.34%.",
      "A larger mortgage book increases the importance of funding maturity and deposit mobilisation. Keep an eye on credit quality and the cost of competing for deposits.",
    ],
    cash: "Funding new loans consumes liquidity. Deposit flows, credit costs and loan repayments tell more about this model than an industrial cash-conversion calculation.",
    advantage:
      "The bank can sell account, card, loan and payments services to the same customer. The annual report says 26% of FY2026 home-loan customers also took property insurance.",
    lessons: [
      "Use deposit growth, deposit mix and net interest margin together to assess funding after the merger.",
      "Separate bank spreads from insurance subsidiary results and scrutinise credit costs before extrapolating net profit growth.",
    ],
    figures: [
      {
        kind: "bars",
        title: "HDFC Bank funding and loan growth in FY2026",
        unit: "%",
        entries: [
          { label: "Deposits", value: 14.4 },
          { label: "Advances", value: 12.1 },
        ],
        note: "Year-on-year bank-level balance-sheet growth rates at the March 2026 year-end.",
      },
    ],
  },
  LICI: {
    source: {
      title: "LIC standalone FY2026 results and insurance metrics",
      url: "https://www.licindia.in/documents/d/guest/final-press-release-q4-performance_21052026",
    },
    supporting: {
      title: "LIC facts and annual-report figures at March 2026",
      url: "https://web.licindia.in/web/guest/the-particulars-of-lic",
    },
    thesis:
      "LIC earns from underwriting and investing premiums over long policy lives. FY2026 standalone premium income was ₹535,984 crore, and net value-of-new-business margin rose to 21.2%.",
    customers:
      "Households buy life protection and savings policies. Employers and institutions buy group life and retirement products.",
    revenue: [
      "New and renewal premiums fund policy obligations and investments. After claims, commissions, expenses, reserves and any bonus allocated to participating policyholders, some value accrues to shareholders.",
      "In FY2026, non-participating policies accounted for 35.11% of individual annualised premium equivalent versus 27.69% a year earlier. The product mix helps explain why premium growth and new-business value can move differently.",
    ],
    operations: [
      "Sell a policy through agents, branches or partners",
      "Collect premiums and invest within liability constraints",
      "Set reserves and account for guarantees or policyholder bonuses",
      "Pay claims and benefits as they fall due",
    ],
    challenge: [
      "Long-duration guarantees can strain spreads if reinvestment yields fall. Persistency, mortality and the cost of distribution affect the value earned over a policy’s life.",
      "LIC’s FY2026 solvency ratio was 2.35 and its expense ratio was 11.91%. Follow these alongside the shift in product mix.",
    ],
    cash: "Much of the money LIC holds supports policy obligations. Compare policyholder benefits, solvency and embedded value instead of reading gross premiums as cash available to shareholders.",
    advantage:
      "LIC’s agent network and branch footprint support access and renewals nationally. Its FY2026 first-year premium market share was 56.66% overall and 70.11% in group business.",
    lessons: [
      "Compare premium growth with value of new business and persistency. A shift in policy mix can change returns even if initial premium growth is steady.",
      "Keep policyholder returns, statutory profit and value of new business separate. They represent different interests and time horizons.",
    ],
    figures: [
      {
        kind: "bars",
        title:
          "Non-participating share of individual annualised premium equivalent",
        unit: "%",
        entries: [
          { label: "FY2025", value: 27.69 },
          { label: "FY2026", value: 35.11 },
        ],
        note: "Individual annualised premium equivalent, rather than total standalone premiums.",
      },
    ],
  },
  LT: {
    source: {
      title: "L&T FY2026 integrated annual report, segment and order review",
      url: "https://investors.larsentoubro.com/upload/AnnualRep/FY2026AnnualRepLNTIARFY2026.pdf#page=43",
    },
    thesis:
      "Larsen & Toubro earns by building infrastructure and industrial projects, alongside manufacturing and listed services businesses. FY2026 group revenue reached ₹285,874 crore as awarded work was executed.",
    customers:
      "Governments, utilities and energy customers buy project delivery. Industrial and defence customers buy engineered systems and equipment. Technology clients buy services from group businesses.",
    revenue: [
      "Engineering and construction contracts earn revenue as agreed work progresses. Procurement scale, engineering capability and site execution determine whether the contract price covers costs and risks.",
      "Separate project revenue from technology and financial services when comparing margins and capital needs. L&T says about 61% of the March 2026 order book came from government and public-sector customers worldwide.",
    ],
    operations: [
      "Bid and secure a project award",
      "Engineer, procure and mobilise at the site",
      "Build and bill according to progress and contract terms",
      "Collect milestones and release retentions",
    ],
    challenge: [
      "Execution can be slowed by site availability, subcontractors, commodity costs or customer approvals. Fixed-price bids magnify cost-estimate errors.",
      "Public-sector concentration supports large orders but introduces exposure to public budgets and payment timelines. International projects also bring currency and mobilisation risk.",
    ],
    cash: "Procurement and mobilisation can precede billing. Advances can reduce funding needs, while retention and unbilled work can absorb working capital well beyond reported revenue.",
    advantage:
      "Integration of design, sourcing and construction helps L&T bid for complex projects that require multiple disciplines and established execution records.",
    lessons: [
      "Read order intake alongside executable backlog, margin and customer funding. An award does not establish the date or profit of delivery.",
      "Track receivables, unbilled work and advances. Project profit and cash collection depend on different milestones.",
    ],
    figures: [
      {
        kind: "bars",
        title: "March 2026 order book by customer group",
        unit: "%",
        entries: [
          { label: "Government and public-sector customers", value: 61 },
          { label: "Other customers", value: 39 },
        ],
        note: "Approximately 61% reported by L&T. Other is the remainder, and both groups include domestic and international work.",
      },
    ],
  },
  HINDUNILVR: {
    source: {
      title: "Hindustan Unilever FY2026 consolidated segment results",
      url: "https://www.hul.co.in/files/hul-mq-26-results.pdf#page=41",
    },
    supporting: {
      title: "Hindustan Unilever FY2026 annual report",
      url: "https://www.hul.co.in/files/annual-report-2025-26.pdf",
    },
    thesis:
      "HUL sells frequently purchased consumer goods through distributors, retailers and online channels. Home Care contributed the most segment revenue in FY2026 while Beauty & Wellbeing had the highest EBIT margin among the four main segments.",
    customers:
      "Shoppers buy detergent, hygiene products, skincare, tea and foods through neighbourhood shops, modern trade and digital stores.",
    revenue: [
      "Units sold and realised prices determine sales. Pack sizes, product mix and retailer promotions affect both volume and the price HUL retains.",
      "Distribution carries products into many outlets and advertising supports repeat demand. Procurement, packaging, advertising, transport and trade costs determine what sales contribute to profit.",
    ],
    operations: [
      "Formulate and package branded products",
      "Supply retailers and distributors",
      "Sell across pack sizes and categories",
      "Collect retailer payments and replenish stock",
    ],
    challenge: [
      "Raw material inflation and promotions can erode the margin on each pack. Price increases can reduce volumes, especially in price-sensitive categories.",
      "The FY2026 segment comparison excludes Ice Cream. Personal Care reported underlying sales growth even as underlying volume declined, illustrating why mix and pricing matter.",
    ],
    cash: "Retail demand moves continually, but HUL still finances inventories, trade discounts and receivables. Check whether operating cash follows reported growth.",
    advantage:
      "A large range and distribution network help get products onto shelves. Trusted brands can help repeat purchases and pricing, which should be tested against volumes and share.",
    lessons: [
      "Read volumes and realised prices together. Growth through price or premium mix is different from more units sold.",
      "Compare continuing businesses consistently after the Ice Cream separation and study profit by category as well as sales size.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 consolidated segment revenue excluding Ice Cream",
        unit: "INR_CR",
        entries: [
          { label: "Home Care", value: 23672 },
          { label: "Beauty & Wellbeing", value: 14991 },
          { label: "Foods", value: 14061 },
          { label: "Personal Care", value: 9564 },
        ],
        note: "Four main segments from issuer results. Other segments are outside this chart.",
      },
    ],
  },
  SUNPHARMA: {
    source: {
      title: "Sun Pharma FY2026 consolidated results and business performance",
      url: "https://sunpharma.com/wp-content/uploads/2026/05/Press-Release-Sun-Pharma-Q4FY26-Financial-Result.pdf",
    },
    thesis:
      "Sun Pharma earns from Indian branded formulations, international generics and global innovative medicines. In FY2026 the issuer reported that innovative medicines accounted for 20.7% of sales on an ex-milestone basis.",
    customers:
      "Patients and health systems ultimately use the medicines; pharmacies, distributors, institutions and specialty channels purchase and dispense them.",
    revenue: [
      "Domestic branded formulations draw on prescribing, distribution and product breadth. Generics depend on market approvals and net selling prices. Innovative medicines monetise differentiated approved therapies through specialised channels.",
      "A reported milestone payment can affect the timing of revenue. Compare recurring innovative-product sales on the same basis across years.",
    ],
    operations: [
      "Develop or license a medicine",
      "Obtain approval and meet manufacturing requirements",
      "Launch through the appropriate distribution channel",
      "Collect net sales after discounts and rebates",
    ],
    challenge: [
      "Generic pricing can compress as competitors enter. Innovative therapies face development failure, regulatory delays, payer access and the cost of launch.",
      "Sun Pharma reported FY2026 R&D investment of ₹3,554 crore, 6.1% of sales. The benefits of that spending depend on approvals, access and repeat prescriptions.",
    ],
    cash: "R&D and launch spending can precede revenue by years. After launch, inventory and receivables affect the conversion of reported product sales into cash.",
    advantage:
      "A portfolio spanning established formulations and innovative products can diversify demand and help fund launches. The returns depend on differentiated therapies and compliant manufacturing.",
    lessons: [
      "Separate recurring innovative-product sales from milestones. Watch approvals, prescriptions and net pricing rather than announced pipeline size alone.",
      "Follow whether R&D and commercial launch costs translate into sales and cash after rebates and channel costs.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 spending and earnings as a share of sales",
        unit: "%",
        entries: [
          { label: "EBITDA margin", value: 30.3 },
          { label: "R&D investment / sales", value: 6.1 },
        ],
        note: "Issuer-reported percentages. R&D and EBITDA describe different measures and are not additive.",
      },
    ],
  },
  INFY: {
    source: {
      title: "Infosys FY2026 results and investor release",
      url: "https://www.infosys.com/investors/documents/exchange-filings/2026/outcome-board-meeting-23apr2026.pdf#page=37",
    },
    thesis:
      "Infosys earns by designing and running enterprise software and technology operations. FY2026 revenue was $20.16 billion and grew 3.1% in constant currency. Its $14.9 billion of large-deal value measures awards across contract periods, before corresponding delivery.",
    customers:
      "Large banks, retailers, manufacturers and other companies buy technology consulting, cloud migration, systems implementation and ongoing operations.",
    revenue: [
      "Infosys bills for staff time, named deliverables or contracted ongoing services. Fixed-price projects can benefit from repeatable delivery and automation when work stays within scope.",
      "Implementation, managed services and consulting carry different delivery schedules. A large contract can ramp in stages and include renewal work.",
    ],
    operations: [
      "Secure a client contract",
      "Mobilise teams and configure systems",
      "Deliver milestones or ongoing managed services",
      "Invoice and collect as work is accepted",
    ],
    challenge: [
      "Pricing for AI-enabled work may shift as clients ask to share productivity gains. Labour costs, utilisation and project mix affect profitability.",
      "Deal value includes multi-year work. Growth can be delayed by slower ramp-ups or cuts to discretionary transformation spending.",
    ],
    cash: "Employees and delivery teams are paid before or during fulfilment. Watch receivables and contract assets as invoices move through approval.",
    advantage:
      "Experience with complex systems can help earn repeat contracts. The strongest test is whether new work converts to paid delivery at sustained margins.",
    lessons: [
      "Compare constant-currency revenue with awards and delivery ramp-up.",
      "Evaluate AI contracts on pricing, margin and cash collection as well as contract value.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 growth and the next-year guidance range",
        unit: "%",
        entries: [
          { label: "FY2026 constant-currency growth", value: 3.1 },
          { label: "FY2027 guidance low", value: 1.5 },
          { label: "FY2027 guidance high", value: 3.5 },
        ],
        note: "Guidance as issued on 23 April 2026. Bounds represent management’s projection at that date.",
      },
    ],
  },
  "M&M": {
    source: {
      title: "Mahindra & Mahindra FY2026 audited consolidated results",
      url: "https://www.mahindra.com/sites/default/files/documents/Q4FY2026/M%26M_Quarterly_Results_Q4F26.pdf#page=2",
    },
    supporting: {
      title: "Mahindra & Mahindra FY2026 annual report and operating review",
      url: "https://www.mahindra.com/sites/default/files/2026-06/MM-Annual-Report-2025-26.pdf#page=84",
    },
    thesis:
      "Mahindra sells SUVs, commercial vehicles and tractors. Automotive led FY2026 consolidated segment sales, while farm equipment delivered segment results large relative to its smaller revenue base.",
    customers:
      "Households and businesses buy vehicles, and farmers buy tractors and related equipment. Financial services and other subsidiaries serve a wider customer base.",
    revenue: [
      "Vehicle and tractor revenue depends on units and realised prices, including model mix. Dealers distribute vehicles, while service and replacement parts extend the sales opportunity after manufacture.",
      "The consolidated group also includes financial and industrial services. Their asset and funding requirements differ from manufacturing.",
    ],
    operations: [
      "Design models and secure components",
      "Manufacture vehicles and tractors",
      "Dispatch through dealer and export channels",
      "Collect sales and serve the installed base",
    ],
    challenge: [
      "SUVs and EVs need investment in product launches and capacity. If demand arrives slower than production, utilisation and realised prices come under pressure.",
      "Farm volumes depend on rural income and weather. Compare automotive and farm performance separately rather than treating both as one auto cycle.",
    ],
    cash: "Plant investment, supplier costs and dealer inventory precede cash collection. Keep manufacturing working capital separate from lending-book funding.",
    advantage:
      "Established SUV and tractor brands combine with product development and dealer service coverage. Compare volumes, realised prices and margins to see whether the brands support pricing.",
    lessons: [
      "Track automotive and agricultural cycles separately.",
      "Segment sales are only one measure of contribution. Compare segment profits and capital intensity before assigning value to the fastest-growing business.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 consolidated segment revenue before eliminations",
        unit: "INR_CR",
        entries: [
          { label: "Automotive", value: 117834.13 },
          { label: "Farm equipment", value: 42568.39 },
          { label: "Industrial and consumer services", value: 22748.93 },
          { label: "Financial services", value: 20949.32 },
        ],
        note: "Audited segment values before intersegment eliminations.",
      },
    ],
  },
  MARUTI: {
    source: {
      title: "Maruti Suzuki FY2026 results and unit volumes",
      url: "https://www.marutisuzuki.com/corporate/media/press-releases/2026/april/maruti-suzuki-announces-financial-results-for-fy2025-26",
    },
    supporting: {
      title: "Maruti Suzuki FY2026 annual integrated report summary",
      url: "https://www.marutisuzuki.com/corporate/media/press-releases/2026/august/maruti-suzuki-annual-integrated-report-2025-26",
    },
    thesis:
      "Maruti Suzuki earns mainly from selling vehicles through its dealer and export networks. It sold 2.42 million units in FY2026, including 447,774 exports, 18.5% of the total.",
    customers:
      "Households and fleets buy passenger vehicles through dealers. Overseas distributors purchase exports produced in India.",
    revenue: [
      "The model depends on unit volumes, realised prices, product mix and discounts. Parts and accessories create further revenue, while dealer service is a separate part of customer ownership economics.",
      "Domestic small cars, SUVs and exports have different demand and pricing. Compare the sales mix before interpreting the average vehicle price.",
    ],
    operations: [
      "Plan models and procure parts",
      "Assemble vehicles and manage plant capacity",
      "Deliver to dealerships or export distributors",
      "Collect vehicle receipts and sell replacement parts",
    ],
    challenge: [
      "The company identified growth opportunities in small cars and SUVs. Capacity and tooling allocated to one model can take time to shift to another.",
      "Input costs, export currency and incentives can change the profit earned per vehicle. New technologies and emissions requirements also affect plant and platform spending.",
    ],
    cash: "Supplier purchases and production are funded ahead of delivery. Watch finished-vehicle inventory, cash collections and the pace of capacity spending against unit growth.",
    advantage:
      "Dealer coverage and service availability can make vehicle ownership easier and support repeat sales. Manufacturing scale matters only if utilisation and model mix hold.",
    lessons: [
      "Watch export volume separately from domestic retail and dealer shipments.",
      "Measure mix, incentives and capacity utilisation alongside record unit sales.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 vehicle volume by destination",
        unit: "%",
        entries: [
          { label: "Domestic", value: 81.52 },
          { label: "Exports", value: 18.48 },
        ],
        note: "Calculated from 1,974,939 domestic sales and 447,774 exports.",
      },
    ],
  },
  TITAN: {
    source: {
      title: "Titan FY2026 consolidated business view",
      url: "https://www.titancompany.in/sites/default/files/2026-05/Q4FY26%20Earnings%20Presentation%20-%20Uploaded.pdf#page=18",
    },
    thesis:
      "Titan mainly earns by turning gold and gemstones into branded jewellery sold through stores and digital channels. Jewellery accounted for ₹67,602 crore of FY2026 income on the company’s basis excluding bullion and digi-gold sales.",
    customers:
      "Consumers buy jewellery for weddings, occasions and daily use, along with watches and eyewear through branded stores and online channels.",
    revenue: [
      "Jewellery revenue includes the value of metal and stones and pricing for design, craftsmanship and retail. Metal-price inflation can raise the invoice value even when pieces or grams sold grow less.",
      "Watches, eyewear and other categories earn product margins with different inventory profiles and contribution sizes.",
    ],
    operations: [
      "Source gold and gemstones",
      "Design and manufacture jewellery",
      "Sell through brands and retail network",
      "Collect the ticket price and replenish stock",
    ],
    challenge: [
      "Rising gold prices can lift sales values while reducing affordability and increasing inventory funded per store.",
      "FY2026 jewellery income includes Damas from the acquisition date in Q4 and excludes bullion and digi-gold lines. Use consistent definitions when comparing growth.",
    ],
    cash: "Jewellery inventory ties up cash well before sale. Track inventory rotation, metal financing and cash generated alongside reported EBIT.",
    advantage:
      "Trust in purity, design and after-sales service can help attract customers and drive repeat purchases. Test it through buyer growth and margins when gold prices move.",
    lessons: [
      "Track buyer counts, grams and mix as well as rupee revenue.",
      "Reconcile the acquisition and bullion exclusions before comparing segment sales.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Titan FY2026 consolidated business income",
        unit: "INR_CR",
        entries: [
          { label: "Jewellery", value: 67602 },
          { label: "Watches", value: 5267 },
          { label: "EyeCare", value: 916 },
          { label: "Other businesses", value: 2006 },
        ],
        note: "Company presentation. Jewellery excludes bullion and digi-gold and includes Damas from acquisition.",
      },
    ],
  },
  HCLTECH: {
    source: {
      title: "HCLTech FY2026 operating results",
      url: "https://www.hcltech.com/en-us/press-releases/hcltech-fy26-revenue-39-led-increasing-demand-advanced-ai",
    },
    supporting: {
      title: "HCLTech historical key financial data",
      url: "https://www.hcltech.com/investor-relations/key-facts-and-data",
    },
    thesis:
      "HCLTech earns fees for operating enterprise IT, undertaking engineering and R&D, and selling or supporting software through HCLSoftware. FY2026 revenue grew 3.9% in constant currency.",
    customers:
      "Enterprises buy managed infrastructure, modernisation and business services. Product makers buy engineering delivery. Software buyers pay for product use and support.",
    revenue: [
      "The services divisions charge for delivery teams, fixed project work or continuing operations. The software business monetises subscriptions, licences and support under separate contract terms.",
      "Licences and service contracts can recognise revenue at different times. Compare products and services separately when checking growth or recurring revenue.",
    ],
    operations: [
      "Contract for service delivery or software use",
      "Deploy teams, platforms or product licences",
      "Earn fees per contract milestones or term",
      "Bill customers and renew ongoing contracts",
    ],
    challenge: [
      "The US GAAP historical series shows EBIT margin declining from 18.3% to 17.2% on the issuer’s stated FY2026 basis.",
      "Cost of skills, project restructuring and client budgets affect service economics. HCLTech disclosed a labour-code one-time impact that should be reconciled before comparing adjusted margins.",
    ],
    cash: "Services need staff paid throughout delivery. Software cash can arrive via advances or periodic renewal fees. Track collections and deferred revenue against product mix.",
    advantage:
      "Existing enterprise operations and engineering teams can support renewals and cross-selling, while the software portfolio adds monetisation beyond people-based contracts.",
    lessons: [
      "Read products and services separately because sales timing and delivery costs differ.",
      "Separate constant-currency growth, reported margins and adjustments for one-time items.",
    ],
    figures: [
      {
        kind: "bars",
        title: "HCLTech EBIT margin on stated US GAAP basis",
        unit: "%",
        entries: [
          { label: "FY2025", value: 18.3 },
          { label: "FY2026", value: 17.2 },
        ],
        note: "HCLTech key facts and data. FY2026 excludes the one-time impact of New Labour Codes.",
      },
    ],
  },
  ITC: {
    source: {
      title: "ITC FY2026 segment revenue and profit presentation",
      url: "https://itcportal.com/content/dam/itc-corporate/pdfs/financial-result/quarterly-results-2025-2026/march-2026/ITC-Quarterly-Result-Presentation-Q4-FY2026.pdf#page=34",
    },
    supporting: {
      title: "ITC FY2026 audited exchange filing",
      url: "https://itcportal.com/content/dam/itc-corporate/stock-exchange-/2026/lodr-21may26.pdf#page=6",
    },
    thesis:
      "ITC sells cigarettes, branded consumer goods, paper and packaging, and agricultural products. Cigarettes contributed substantially more standalone segment profit than the other businesses in FY2026.",
    customers:
      "Consumers buy tobacco and branded foods or household products through retail channels. Paper and agricultural businesses sell to packaging users and industrial buyers.",
    revenue: [
      "Cigarette economics depend on taxed unit volumes, mix, realised price and the price consumers face. FMCG depends on branded volumes and distribution costs.",
      "Paperboard and agriculture depend on capacity utilisation, input cost and commodity realisations. High sales in those lines can carry smaller spreads than cigarette sales.",
    ],
    operations: [
      "Source leaf, food ingredients and paper inputs",
      "Manufacture or process products",
      "Sell through distributors and industrial channels",
      "Collect proceeds and settle input charges and statutory duties",
    ],
    challenge: [
      "ITC warns that cigarette gross revenue and excise duties are not directly comparable after the tax changes effective 1 February 2026.",
      "Consumer goods have intense pricing and promotion competition, while agricultural and paper inputs can move independently of retail demand.",
    ],
    cash: "Cigarette, packaged consumer and commodity businesses hold different stocks and receivables. Evaluate cash generation by business alongside consolidated profit.",
    advantage:
      "Retail reach and brands can support distribution efficiency across categories. Test whether that reach converts into the volumes and margins of non-cigarette FMCG.",
    lessons: [
      "Compare cigarette volume and net sales after considering the tax presentation change.",
      "Do not infer an earnings mix from a sales mix. Compare segment results before estimating the scale of diversification.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 standalone selected segment results",
        unit: "INR_CR",
        entries: [
          { label: "Cigarettes", value: 21051 },
          { label: "FMCG other", value: 1803 },
          { label: "Agriculture", value: 1496 },
          { label: "Paper, paperboards and packaging", value: 797 },
        ],
        note: "Selected segment results from the issuer’s presentation before unallocated corporate items.",
      },
    ],
  },
  ADANIPORTS: {
    source: {
      title: "Adani Ports FY2026 audited results announcement",
      url: "https://www.adaniports.com/newsroom/media-releases/apsez-fy26-revenue-grows-25-outperforms-guidance",
    },
    thesis:
      "APSEZ charges for moving cargo through ports and sells connected logistics and marine services. It handled more than 500 million tonnes of port cargo in FY2026 and reported ₹38,736 crore of consolidated revenue.",
    customers:
      "Shipping lines, importers, exporters and industrial companies buy terminal handling, inland freight, warehousing and marine support.",
    revenue: [
      "Port revenue depends on handled cargo, mix and negotiable tariffs. Logistics adds charges for rail, road and warehouse movements. Marine revenue comes from vessel-based services.",
      "The same shipment can use several contracted services. Consolidated revenue growth also includes portfolio changes, such as the addition of NQXT Australia.",
    ],
    operations: [
      "Contract with shipping lines and cargo owners",
      "Handle vessels and terminal cargo",
      "Move or store freight inland under separate contracts",
      "Bill for handling, logistics and marine services",
    ],
    challenge: [
      "Trade flows vary with global tariffs, geopolitics and industrial activity. Ports and fleets require upfront capital and long payback periods.",
      "International port results include the Australia addition and Colombo ramp-up. The reported FY2026 group return on capital excludes NQXT, so the comparison needs that qualification.",
    ],
    cash: "Established terminals can generate cash from recurring throughput, while new terminals, rolling stock and vessels require heavy spending before utilisation matures.",
    advantage:
      "A connected port, rail, trucking and marine network can simplify a cargo owner’s transport chain and add services to each relationship.",
    lessons: [
      "Separate volume growth, realised tariffs and acquisition-driven sales.",
      "Track EBITDA and cash returns after expansion spending, particularly for recently added ports.",
    ],
    figures: [
      {
        kind: "bars",
        title: "APSEZ consolidated revenue",
        unit: "INR_CR",
        entries: [
          { label: "FY2025", value: 31079 },
          { label: "FY2026", value: 38736 },
        ],
        note: "Company consolidated results. Portfolio and foreign port ramp-up affect the year-on-year comparison.",
      },
    ],
  },
  ADANIPOWER: {
    source: {
      title: "Adani Power FY2026 performance and power purchase agreements",
      url: "https://www.adani.com/newsroom/media-releases/adani-power-announces-q4-fy26-results",
    },
    thesis:
      "Adani Power earns by selling electricity generated by thermal plants. It sold 99.15 billion units in FY2026, up 3.4%, while continuing revenue declined as merchant rates fell.",
    customers:
      "Electricity distribution companies buy contracted supply. Other buyers and power exchanges take uncontracted or short-term output at market-linked prices.",
    revenue: [
      "Long-term power purchase agreements set the terms for capacity and electricity supply. Depending on the contract, capacity and energy charges have separate rules and fuel-cost pass-through may be available.",
      "Merchant sales are exposed to demand and market rates. The company reported 95% of operating capacity tied to medium- and long-term agreements, which is a capacity measure rather than a revenue mix.",
    ],
    operations: [
      "Secure plant capacity, fuel and contracts",
      "Generate and dispatch electricity",
      "Meter deliveries and apply contracted or market tariffs",
      "Invoice buyers and collect receivables",
    ],
    challenge: [
      "Merchant prices respond to weather, renewable supply and demand. FY2026 average day-ahead market clearing prices fell 13.7%, and the group’s plant load factor fell to 66.5%.",
      "New capacity needs funding and fuel supply before it generates receipts. Payment timing and the wording of fuel-cost recovery matter for cash.",
    ],
    cash: "Fuel purchases and plant maintenance precede collections. A contracted tariff reduces some exposure but timely payment and contract enforceability still matter.",
    advantage:
      "Operating plants with fuel access and existing grid connections can attract long-term procurement and dispatch when customers require reliable thermal output.",
    lessons: [
      "Track electricity sold, merchant prices and contracted capacity separately.",
      "Watch fuel-cost recovery, buyer receivables and whether new capacity earns enough after financing.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Adani Power continuing revenue",
        unit: "INR_CR",
        entries: [
          { label: "FY2025", value: 56473 },
          { label: "FY2026", value: 55583 },
        ],
        note: "Reported consolidated continuing revenue. Power sale volumes nevertheless increased from 95.88 to 99.15 billion units.",
      },
    ],
  },
  HAL: {
    source: {
      title: "HAL FY2026 annual report and board operating review",
      url: "https://hal-india.co.in/backend/eechoogn/2026/07/HAL_AR-2025-26.pdf#page=36",
    },
    thesis:
      "HAL earns from aerospace manufacturing contracts and from keeping existing fleets operational through repair, overhaul, engines and spares. At the end of FY2026 it reported a ₹254,538 crore order book.",
    customers:
      "Indian public-sector customers and selected commercial and overseas customers buy aerospace platforms, components and maintenance work.",
    revenue: [
      "Manufacturing orders are monetised through delivery and contract milestones. The installed fleet creates separate demand for overhaul, repair, engines and spares.",
      "The board reported more than ₹69,600 crore of manufacturing orders and over ₹17,300 crore of repair and overhaul orders in FY2026. These are contract awards, separate from recognised annual revenue.",
    ],
    operations: [
      "Agree manufacturing or overhaul scope",
      "Source components and assign capacity",
      "Complete technical checks and customer acceptance",
      "Bill contract milestones and collect",
    ],
    challenge: [
      "The order book may take years to convert. Supplier delays, assembly capacity and acceptance schedules affect when work becomes revenue.",
      "A concentrated public-sector customer base makes procurement and acceptance timing important. Capacity investment precedes some programme deliveries.",
    ],
    cash: "Advances may arrive before delivery, while work in progress and contract assets can build between milestones. Watch advances and receivables as deliveries accelerate.",
    advantage:
      "An established production and overhaul base supports ongoing work on fleets already in use. That position still depends on on-time, compliant delivery.",
    lessons: [
      "Use delivery milestones to connect order book growth to billed revenue.",
      "Track overhaul and spares separately from platform builds. They draw on different demand and delivery schedules.",
    ],
    figures: [
      {
        kind: "bars",
        title: "HAL revenue from operations",
        unit: "INR_CR",
        entries: [
          { label: "FY2025", value: 30980.92 },
          { label: "FY2026", value: 33089.79 },
        ],
        note: "Board-report figures converted from lakh to crore. The order book is a multi-period measure and is not included in these sales.",
      },
    ],
  },
  ZOMATO: {
    source: {
      title: "Eternal FY2026 shareholder letter and results",
      url: "https://www.eternal.com/blog/q4fy26/",
    },
    thesis:
      "Eternal, formerly Zomato Limited, earns from food delivery, quick commerce, dining and event bookings, and restaurant supplies. In Q4 FY2026 its B2C net order value was ₹26,880 crore, while consolidated adjusted revenue was ₹17,680 crore.",
    customers:
      "Consumers order food and groceries or book events. Restaurants, merchants and brands use delivery, marketing and supply services.",
    revenue: [
      "Food delivery earns through restaurant commissions and fees, delivery or platform charges, ads and memberships. Order value includes what customers pay for food and other items, much of which belongs to merchants.",
      "Blinkit earns product margins and fees on quick-commerce orders. Some revenue grew as inventory ownership changed, which is why the issuer reports a like-for-like comparison as well as headline adjusted revenue.",
    ],
    operations: [
      "Acquire a consumer and merchant or stock the store",
      "Match and fulfil the order",
      "Collect order proceeds and account for product margin or platform fees",
      "Pay partners and cover fulfilment costs",
    ],
    challenge: [
      "Quick commerce has dark-store, stock and rider costs before a network reaches sufficient order density.",
      "The issuer reported Q4 adjusted revenue growth of 186% versus 64% like-for-like growth. Accounting for inventory ownership affects comparisons.",
    ],
    cash: "Food-delivery collections can settle to merchants after the order. Owned grocery inventory shifts cash needs toward purchasing and stocking the network.",
    advantage:
      "Local order density can bring more choice and shorter delivery routes. Spending on incentives and store expansion can offset those economics before volumes build.",
    lessons: [
      "Track net order value, recognised revenue and margin on different lines.",
      "Judge quick-commerce expansion by store-level density and losses as well as consolidated order growth.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Eternal Q4 FY2026 operating measures",
        unit: "INR_CR",
        entries: [
          { label: "B2C net order value", value: 26880 },
          { label: "Consolidated adjusted revenue", value: 17680 },
          { label: "Consolidated adjusted EBITDA", value: 429 },
        ],
        note: "Different measures with different scopes and accounting bases. They are shown independently.",
      },
    ],
  },
  ULTRACEMCO: {
    source: {
      title: "UltraTech Cement FY2026 consolidated financial results",
      url: "https://www.ultratechcement.com/corporate/media/press-releases/financial-results-q4fy26",
    },
    thesis:
      "UltraTech earns by selling cement and related building materials. In FY2026 consolidated net sales grew to ₹87,384 crore, while profit before interest, depreciation and tax rose to ₹17,598 crore.",
    customers:
      "Infrastructure contractors, developers, dealers and households buy cement, ready-mix and related products for construction.",
    revenue: [
      "Sales depend on tonnes shipped and realised price per tonne. A bag sold through dealers and bulk cement sold for a project can have different realisations and delivery costs.",
      "Kiln fuel, power, logistics and plant utilisation help determine what the company earns per tonne. New and acquired capacity affects volume comparisons.",
    ],
    operations: [
      "Quarry raw materials and produce clinker",
      "Grind and blend cement close to demand",
      "Dispatch in bags or bulk to dealers and projects",
      "Collect sales proceeds and fund maintenance and expansion",
    ],
    challenge: [
      "Cement is costly to transport relative to its value. Regional demand, freight and energy prices drive local margins.",
      "UltraTech crossed 200.1 million tonnes of domestic grey-cement capacity. Capacity integrations and utilisation have to justify the capital invested.",
    ],
    cash: "Fuel and stock are funded ahead of dispatch, while plant expansions require upfront spending. Watch operating cash and returns as acquired facilities reach mature utilisation.",
    advantage:
      "A distributed network of kilns, grinding units and depots can reduce freight and widen local supply options.",
    lessons: [
      "Break sales into volume and realisation per tonne.",
      "Compare energy and freight per tonne, utilisation and post-capex cash before crediting expansion with higher returns.",
    ],
    figures: [
      {
        kind: "bars",
        title: "UltraTech consolidated net sales",
        unit: "INR_CR",
        entries: [
          { label: "FY2025", value: 74936 },
          { label: "FY2026", value: 87384 },
        ],
        note: "Issuer consolidated net sales. Changes in acquired capacity affect the year-on-year comparison.",
      },
    ],
  },
  DIVISLAB: {
    source: {
      title: "Divi’s Laboratories FY2026 annual reports",
      url: "https://www.divislabs.com/investor-relations/reports-and-filings/annual-reporting/",
    },
    supporting: {
      title: "Divi’s financial filing with audited FY2026 comparatives",
      url: "https://www.divislabs.com/wp-content/uploads/2026/11/Outcome_BoardMeeting_07-11-2026_DivisLabs.pdf#page=2",
    },
    thesis:
      "Divi’s earns by supplying active pharmaceutical ingredients, intermediates and nutraceutical ingredients to other manufacturers. It reports one accounting segment, covering commercially distinct generic and custom-synthesis work.",
    customers:
      "Pharmaceutical companies buy ingredients or contract Divi’s to manufacture to an agreed specification. Nutraceutical manufacturers use its ingredients in their finished products.",
    revenue: [
      "Standard generic ingredients earn a price per unit delivered. Custom synthesis earns revenue from supplying ingredients for specific client molecules and manufacturing requirements.",
      "Volume, customer product launch schedules, contract terms and currency affect sales. The issuer’s accounting segment does not disclose a separate profit margin for each activity.",
    ],
    operations: [
      "Develop and qualify a manufacturing process",
      "Agree specifications and orders",
      "Produce and release batches after quality checks",
      "Ship under contract terms and collect invoices",
    ],
    challenge: [
      "Custom projects can ramp unevenly as customers change orders or drugs move through development and commercialisation. Generics face price and volume competition.",
      "Plant approvals and compliant process execution are necessary to supply existing customers. Foreign exchange can also change reported profit separately from operating performance.",
    ],
    cash: "Raw materials and work in progress consume cash before batches pass release and invoices are settled. Track working capital and capex as plants scale.",
    advantage:
      "Process chemistry, technical validation and a record of compliant quality can earn repeat orders. It still depends on customer demand and competitive manufacturing cost.",
    lessons: [
      "Follow volume and launches in custom synthesis separately from competition in generic active ingredients.",
      "Separate exchange gains and capacity spending from the manufacturing margin.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Divi’s audited FY2026 standalone earnings stages",
        unit: "INR_CR",
        entries: [
          { label: "Revenue from operations", value: 10388 },
          { label: "Profit before tax", value: 3436 },
          { label: "Profit after tax", value: 2607 },
        ],
        note: "Audited full-year standalone values from the issuer’s comparative financial statement; figures are not additive.",
      },
    ],
  },
  JSWSTEEL: {
    source: {
      title: "JSW Steel FY2026 management discussion and analysis",
      url: "https://www.jswsteel.in/jsw-steel-annual-report-2025-26/mda.html",
    },
    thesis:
      "JSW Steel earns the difference between steel realisations and the cost of converting ore, coal and other inputs into saleable steel. FY2026 consolidated sales volume rose 12% to 29.63 million tonnes and reported EBITDA margin rose from 13.6% to 16.1%.",
    customers:
      "Automakers, construction companies, appliance makers, distributors and industrial customers buy flat, long and value-added steels.",
    revenue: [
      "JSW sells coils, sheets and other products by grade and tonnage. Delivered steel prices and downstream finishing determine realised prices.",
      "Captive ore and mill scale affect production costs. Downstream coatings and higher-grade products can earn premiums, but their results still depend on industrial demand and product mix.",
    ],
    operations: [
      "Secure ore, coke and energy",
      "Make steel and roll or coat finished products",
      "Dispatch domestic and export orders",
      "Collect invoices and reinvest in capacity",
    ],
    challenge: [
      "Steel prices and raw-material costs can move on different timetables. A high-capacity mill still needs steady utilisation and a saleable mix.",
      "The annual report shows ₹17,359 crore of exceptional items and records the Bhushan Power and Steel transfer into the JFE venture. Compare underlying results and account for a different consolidation perimeter before extrapolating profit.",
    ],
    cash: "Steel plants carry large raw material and finished inventory balances and require continuing capital investment. Cash from a business transfer does not recur at the pace of operating sales.",
    advantage:
      "Integrated steelmaking, sourcing and downstream finishing can lower unit costs and give more choices on product mix. The advantage is best judged over multiple steel cycles.",
    lessons: [
      "Track reported EBITDA per tonne, realisations and ore and coal costs together.",
      "Remove exceptional and ownership effects before comparing returns and leverage across the Bhushan transaction.",
    ],
    figures: [
      {
        kind: "bars",
        title: "JSW Steel reported consolidated EBITDA margin",
        unit: "%",
        entries: [
          { label: "FY2025", value: 13.6 },
          { label: "FY2026", value: 16.1 },
        ],
        note: "Reported EBITDA margins from the FY2026 annual report, on the issuer’s consolidation basis for each year.",
      },
    ],
  },
  ICICIBANK: {
    source: {
      title: "ICICI Bank FY2026 annual results",
      url: "https://www.icici.bank.in/about-us/news-room/2026/performance-review-quarter-ended-march-31-2026",
    },
    thesis:
      "ICICI Bank earns an interest spread across retail and business lending and collects fees for banking services. Its FY2026 full-year net interest margin was 4.32%, similar to FY2025.",
    customers:
      "Consumers and small and large businesses use accounts, loans, cards and cash management.",
    revenue: [
      "Net interest income comes from lending and investment yields after deposit and borrowing costs. Transaction, lending and distribution services add fees.",
      "Treasury results fluctuate. The bank reported FY2026 profit before tax excluding treasury of ₹65,021 crore, up 7.1%.",
    ],
    operations: [
      "Gather deposits",
      "Originate and service loans",
      "Earn the spread and collect banking fees",
      "Pay operating costs and absorb credit losses",
    ],
    challenge: [
      "Funding competition and policy-rate changes can reprice assets and liabilities at different speeds.",
      "Core operating performance must be read after credit costs, particularly in unsecured lending and other rapidly growing portfolios.",
    ],
    cash: "Loans and deposits are core balance-sheet flows. Track funding mix, liquidity and provision coverage with reported profit.",
    advantage:
      "Serving customers across deposits, loans and payments can broaden a relationship and generate fees on top of interest income.",
    lessons: [
      "Compare core results with and without treasury gains.",
      "Read margin, funding costs and asset quality together.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Standalone net interest income in the March quarter",
        unit: "INR_CR",
        entries: [
          { label: "Q4 FY2025", value: 21193 },
          { label: "Q4 FY2026", value: 22979 },
        ],
        note: "Quarterly bank results, not interest income before funding costs.",
      },
    ],
  },
  AXISBANK: {
    source: {
      title: "Axis Bank FY2026 annual report and bank-level results",
      url: "https://www.axis.bank.in/annual-reports/2025-2026/index.html",
    },
    supporting: {
      title: "Axis Bank investor presentation, net interest margin history",
      url: "https://www.axis.bank.in/docs/default-source/investor-presentations/debt-investor-presentation-june-2026.pdf#page=24",
    },
    thesis:
      "Axis Bank earns lending spreads and banking fees. FY2026 net interest income rose to ₹56,048 crore while net profit declined to ₹24,457 crore. Its interest margin fell from 3.98% to 3.69%.",
    customers:
      "Retail and business customers use deposits, borrowed funds, cards, merchant payments and cash management.",
    revenue: [
      "Interest on loans and investments after funding costs drives net interest income. Cards, transaction banking, distribution and origination provide fees.",
      "Q4 FY2026 retail banking contributed 74% of fee income; fee revenue is separate from trading swings.",
    ],
    operations: [
      "Gather deposits and borrow",
      "Lend and provide transaction services",
      "Earn fees and net interest",
      "Absorb provisions and operating expenses",
    ],
    challenge: [
      "Growth did not prevent margin compression. Deposit pricing, competitive lending yields and asset mix influence the spread.",
      "Trading income is volatile and provisioning can change net profit even when operating revenue grows.",
    ],
    cash: "Use capital, liquidity and deposit information to interpret the bank’s ability to finance its loan book and absorb losses.",
    advantage:
      "Retail fee scale and corporate banking relationships offer several ways to earn from one customer. The benefit depends on deposit costs and credit experience.",
    lessons: [
      "Separate transaction fees from treasury results.",
      "Read margins and provisions alongside net interest income growth.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Axis Bank full-year net interest margin",
        unit: "%",
        entries: [
          { label: "FY2025", value: 3.98 },
          { label: "FY2026", value: 3.69 },
        ],
        note: "Issuer debt investor presentation.",
      },
    ],
  },
  BEL: {
    source: {
      title: "Bharat Electronics FY2026 turnover and order book release",
      url: "https://bel-india.in/news-bel/bel-achieves-record-turnover-of-rs-26750-crores/",
    },
    thesis:
      "BEL earns by supplying electronic systems to government and other institutional buyers, followed by service and support work. Its April 2026 release estimated FY2026 turnover of ₹26,750 crore and an order book of about ₹74,000 crore.",
    customers:
      "Government and industrial buyers purchase integrated electronics, communications and service support under procurement contracts.",
    revenue: [
      "Orders are priced for equipment, engineering and integration. Delivery, acceptance and contract milestones determine recognition and billing.",
      "The installed base can require repairs, upgrades and spares. Export contracts add a separate sales channel with currency and delivery exposure.",
    ],
    operations: [
      "Win tender or customer contract",
      "Build and integrate equipment",
      "Complete delivery and acceptance",
      "Collect milestone invoices and service fees",
    ],
    challenge: [
      "A large order book can require multi-year production and customer acceptance. Delays in parts, testing or delivery can move revenue between periods.",
      "Customer concentration and export approvals affect timing. Distinguish the April provisional turnover disclosure from subsequent audited results.",
    ],
    cash: "Equipment procurement and integration can tie up inventory before invoices are due. Watch advances, receivables and delivery acceptance together.",
    advantage:
      "Installed systems and integration capability can generate upgraded and repeat orders while requiring continued product and delivery investment.",
    lessons: [
      "Track booked orders through shipment and acceptance.",
      "Compare working capital with reported turnover as projects scale.",
    ],
    figures: [
      {
        kind: "bars",
        title: "BEL turnover in its April 2026 update",
        unit: "INR_CR",
        entries: [
          { label: "FY2025 turnover", value: 23024 },
          { label: "FY2026 provisional turnover", value: 26750 },
        ],
        note: "FY2026 estimate was provisional and unaudited in this company release.",
      },
    ],
  },
  NTPC: {
    source: {
      title: "NTPC FY2026 annual report, group generation",
      url: "https://www.ntpc.co.in/sites/default/files/announcement/2026/2026-09/20260804_STEX_Intimation%20of%20AGM%20and%20Annual%20Report_Signed.pdf#page=56",
    },
    thesis:
      "NTPC sells electricity through a large fleet of thermal stations and a growing hydro and renewable portfolio. Thermal plants supplied about 92% of group generation in FY2026.",
    customers:
      "Utilities and state distribution companies procure electricity under long-term arrangements, while some output is traded under different terms.",
    revenue: [
      "Many regulated thermal contracts distinguish recovery of fixed capacity-related charges from variable energy charges. Renewable contracts have their own tariffs, counterparty terms and production economics.",
      "Group generation and standalone regulated earnings have different scopes. NTPC reported group generation of 432.2 billion units in FY2026.",
    ],
    operations: [
      "Build and commission generating capacity",
      "Secure fuel or capture renewable resource",
      "Generate and dispatch under contracts",
      "Invoice capacity and energy according to tariff terms",
    ],
    challenge: [
      "Renewable generation and seasonal demand can reduce thermal dispatch. Costs and returns depend on tariff orders and commercial operation dates.",
      "Expansion needs long-duration capital. Project delays defer cash flows even where a long-term buyer is already secured.",
    ],
    cash: "Tariff recovery and collecting bills matter as capacity expands. NTPC reported collecting all bills due for realisation in FY2026 on its stated basis.",
    advantage:
      "Scale, access to contracts and established power stations help spread procurement and operating capabilities. The next test is cost-effective growth of new generation.",
    lessons: [
      "Separate plant availability from output dispatched.",
      "Check commissioning, tariff recovery and collection when reading earnings growth.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 share of NTPC Group generation",
        unit: "%",
        entries: [
          { label: "Thermal", value: 92.4 },
          { label: "Hydro, renewables and pumped storage", value: 7.6 },
        ],
        note: "Calculated from annual-report generation by source; rounded.",
      },
    ],
  },
  POWERGRID: {
    source: {
      title: "POWERGRID annual report, transmission revenue and tariff norms",
      url: "https://powergrid.in/sites/default/files/annual_reports/Powergrid%20Annual%20Report%202025-26%20Final_1.pdf#page=95",
    },
    thesis:
      "POWERGRID is paid to make transmission lines and substations available to the electricity system. Transmission and related activities represented 85.14% of standalone total income in FY2026.",
    customers:
      "Utilities and grid users pay for access and transmission availability. Telecom and consultancy customers buy connectivity and engineering services.",
    revenue: [
      "Regulated projects recover permitted charges under CERC norms. Competitively bid projects earn the tariff specified by their agreements once available for service.",
      "The return depends on commissioned assets, tariff structure and availability. Electricity generated by the plants connected to those lines is separate from POWERGRID’s sales.",
    ],
    operations: [
      "Win or receive a transmission project",
      "Build lines and substations",
      "Commission and maintain availability",
      "Bill transmission charges under tariff terms",
    ],
    challenge: [
      "Land, rights of way and connection delays can defer commercial operation. A lower bid price can leave less room for construction overruns.",
      "Regulatory decisions affect tariff recoverability. FY2026 standalone revenue from operations fell 1.27%, while total income rose 1.45%.",
    ],
    cash: "Projects require funding during construction. Cash recovery generally begins at commissioning and depends on availability and counterparty collections.",
    advantage:
      "An established interstate network and a record of commissioning large corridors help manage complexity, while future returns still depend on bid and execution discipline.",
    lessons: [
      "Track capex becoming commissioned assets rather than only capex announcements.",
      "Distinguish regulated projects from bid tariffs and operating revenue from other income.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 standalone share of total income",
        unit: "%",
        entries: [
          { label: "Transmission and related", value: 85.14 },
          { label: "Other income and activities", value: 14.86 },
        ],
        note: "Other is the remainder of standalone annual-report total income.",
      },
    ],
  },
  ONGC: {
    source: {
      title: "ONGC FY2026 results, volumes and realisations",
      url: "https://ongcindia.com/web/eng/detail?assetClassPK=83687595&assetEntry=83687600",
    },
    thesis:
      "ONGC produces crude oil and natural gas and earns the realised price on that output. FY2026 standalone nominated crude realisation fell 11% in US dollar terms to $68.40 per barrel.",
    customers:
      "Refineries buy crude. Gas marketers and downstream industrial customers buy natural gas under applicable pricing arrangements.",
    revenue: [
      "Revenue depends on production volumes and realised commodity prices. Gas prices can differ by category, including nominated and new-well gas.",
      "The parent’s upstream results are distinct from overseas production and consolidated refining or marketing subsidiaries.",
    ],
    operations: [
      "Explore and develop producing fields",
      "Lift and process oil and gas",
      "Sell production at applicable realised prices",
      "Collect receipts and fund extraction and field development",
    ],
    challenge: [
      "Mature fields decline unless replaced or improved, while oil prices and exchange rates can move margins quickly.",
      "Realised gas pricing varies by allocation and field. Standalone crude production and crude realisation both declined in FY2026.",
    ],
    cash: "Field investment and exploration spending often precede output by years. Compare operating cash with upstream capital spending and price sensitivity.",
    advantage:
      "An established domestic reserve base and operating infrastructure enable production at scale. Incremental returns depend on reserve replacement and timely development.",
    lessons: [
      "Separate price, production and currency when explaining revenue changes.",
      "Use standalone upstream figures when analysing extraction economics.",
    ],
    figures: [
      {
        kind: "bars",
        title: "ONGC standalone gross revenue",
        unit: "INR_CR",
        entries: [
          { label: "FY2025", value: 137846 },
          { label: "FY2026", value: 132509 },
        ],
        note: "Standalone gross revenue from the issuer results. The consolidated group includes other businesses.",
      },
    ],
  },
  BAJAJFINSV: {
    source: {
      title: "Bajaj Finserv FY2026 annual report",
      url: "https://www.bajajfinserv.in/finserv-digital-annual-report-fy26/chairmans-letter.html",
    },
    thesis:
      "Bajaj Finserv earns through stakes in lending, general insurance, life insurance and fee-based financial services. Its two insurers became fully Bajaj-owned during FY2026.",
    customers:
      "Households and businesses buy loans, protection, savings products and asset-management services through group companies.",
    revenue: [
      "Bajaj Finance earns lending spreads and fees. General insurance earns from underwriting and investment results, while life insurance earns from policy economics over the life of a contract.",
      "Distribution and asset management add fees. The subsidiaries' results have different scopes and should not be added to compute holding-company cash.",
    ],
    operations: [
      "Acquire and distribute customers",
      "Originate a loan, policy or investment",
      "Earn lending spread, underwriting result or fees",
      "Retain capital or remit dividends to shareholders",
    ],
    challenge: [
      "Funding costs and arrears can erode the lending spread. Insurance faces claim experience, persistency and reserve risk.",
      "Full ownership of insurers changes the share of profits available to the parent and how much capital it must supply.",
    ],
    cash: "Assess parent cash through subsidiary dividends and capital commitments. Premiums and assets under management are not funds available to the parent.",
    advantage:
      "Shared customer distribution can improve access to related products, but each regulated subsidiary requires separate capital and risk controls.",
    lessons: [
      "Value the lender, insurers and fee businesses separately.",
      "Check ownership, subsidiary dividends and capital requirements before interpreting growth in group profit.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 gross written premium by insurer",
        unit: "INR_CR",
        entries: [
          { label: "Bajaj General Insurance", value: 23326 },
          { label: "Bajaj Life Insurance", value: 32896 },
        ],
        note: "Group annual report. Premium is not profit or shareholder cash.",
      },
    ],
  },
  "BAJAJ-AUTO": {
    source: {
      title: "Bajaj Auto FY2026 annual report and MD&A",
      url: "https://investors.bajajauto.com/ar26/management-discussion-analysis/",
    },
    thesis:
      "Bajaj Auto sells motorcycles, three-wheelers and spare parts at home and abroad. FY2026 standalone revenue reached ₹58,732 crore and exports exceeded two million units.",
    customers:
      "Domestic commuters and commercial operators buy vehicles through dealers. Overseas distributors and service outlets buy vehicles and parts.",
    revenue: [
      "Unit volumes, realised prices, premium mix and export currency drive vehicle revenue.",
      "Spare parts add subsequent sales. A financing subsidiary supports vehicle purchases and has separate funding and credit risks.",
    ],
    operations: [
      "Develop models and source parts",
      "Assemble and dispatch vehicles",
      "Sell through domestic and export distributors",
      "Collect vehicle receipts and sell spares",
    ],
    challenge: [
      "Currency and import policy can shift export profitability. New electric models require investment and competitive prices.",
      "A stronger sales mix can grow revenue faster than volumes, but input and financing costs affect returns.",
    ],
    cash: "Production uses supplier and inventory funding before delivery. Separate vehicle cash generation from loan-book funding.",
    advantage:
      "Brands and dealers provide reach across different markets and uses, with spares and service extending the customer relationship.",
    lessons: [
      "Track domestic and export volumes alongside realisation per vehicle.",
      "Separate parts sales, currency benefits and finance-subsidiary risk.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Bajaj Auto standalone revenue from operations",
        unit: "INR_CR",
        entries: [
          { label: "FY2025", value: 50010 },
          { label: "FY2026", value: 58732 },
        ],
        note: "Standalone annual-report figures.",
      },
    ],
  },
  ADANIENT: {
    source: {
      title: "Adani Enterprises FY2026 investor presentation",
      url: "https://www.adanienterprises.com/-/media/project/enterprisesv1/investors/investor-downloads/results-presentations/q4-fy26---presentation.pdf#page=4",
    },
    thesis:
      "Adani Enterprises operates established coal sourcing and mining services while building airports, roads, data centres and clean-energy manufacturing. Incubating businesses contributed ₹11,288 crore in FY2026 EBITDA.",
    customers:
      "Utilities and industrial customers purchase coal and mining services. Passengers, airlines, manufacturers and enterprises use airport, industrial and digital infrastructure.",
    revenue: [
      "Established businesses earn trading spreads and service fees. Airports earn regulated aviation charges and commercial income from tenants and passengers.",
      "Solar equipment, roads and data centres bring very different revenues under manufacturing, concession or service agreements.",
    ],
    operations: [
      "Secure concessions and customers",
      "Build or procure operating capacity",
      "Operate sites and sell contracted services",
      "Collect charges and reinvest in projects",
    ],
    challenge: [
      "The company attributed weaker established EBITDA to trading volumes and price volatility. Airport growth included non-recurring income.",
      "New projects can require funding long before occupancy or traffic covers costs.",
    ],
    cash: "Track operating cash by activity against concession payments, construction and refinancing. Asset-sale gains do not fund recurring expenses reliably.",
    advantage:
      "An existing infrastructure platform can share capabilities across project development, financing and operations. Returns still depend on individual concessions.",
    lessons: [
      "Separate established cash generation, project ramp-up and exceptional gains.",
      "Track passenger traffic, aeronautical and commercial revenue, and airport capital spending individually.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 EBITDA by management grouping",
        unit: "INR_CR",
        entries: [
          { label: "Established businesses", value: 5176 },
          { label: "Incubating businesses", value: 11288 },
        ],
        note: "Group investor presentation; categories have different growth and risk characteristics.",
      },
    ],
  },
  ASIANPAINT: {
    source: {
      title: "Asian Paints FY2026 integrated annual report",
      url: "https://www.asianpaints.com/content/annualreport/annual-report-25-26.html",
    },
    thesis:
      "Asian Paints primarily sells decorative paint and related home products. Its FY2026 report attributes 86.8% of segment revenue to Decorative and Home Décor.",
    customers:
      "Homeowners and contractors buy decorative coatings and waterproofing. Industrial customers buy specialised finishes and service.",
    revenue: [
      "Revenue tracks paint volumes, pack and product mix, dealer prices and project sales. Home décor and painting services add other lines.",
      "International markets and industrial coatings have their own distribution, currency and end-market dynamics.",
    ],
    operations: [
      "Source inputs and formulate coatings",
      "Supply dealers and project customers",
      "Sell coatings, décor and paint services",
      "Collect trade receivables and replenish channels",
    ],
    challenge: [
      "New paint capacity and dealer incentives can pressure realisations. Resins, solvents and pigments can raise costs before list prices adjust.",
      "Read product mix and volume alongside nominal revenue to identify discounting or changes in premium share.",
    ],
    cash: "Inventory in factories and the dealer network ties up cash. Check receivables and discounting as distribution grows.",
    advantage:
      "Dealer availability, brand and painter relationships can improve repeat demand. Industrial formulations also benefit from customer qualification.",
    lessons: [
      "Track decorative volume and realised price per litre separately.",
      "Compare dealer incentives and raw-material costs before assigning a margin change to pricing.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 reported segment revenue mix",
        unit: "%",
        entries: [
          { label: "Decorative and Home Décor", value: 86.8 },
          { label: "International", value: 9.4 },
          { label: "Industrial", value: 3.8 },
        ],
        note: "Issuer’s reported business-segment shares.",
      },
    ],
  },
  COALINDIA: {
    source: {
      title: "Coal India FY2026 product sales and offtake presentation",
      url: "https://nsearchives.nseindia.com/corporate/COALINDIA_27042026203552_Presentation_final.pdf#page=22",
    },
    thesis:
      "Coal India earns by mining and dispatching coal under supply agreements and through auctions. It sold 743.60 million tonnes in FY2026, of which 645.99 million were under fuel-supply agreements.",
    customers:
      "Power producers and industrial users buy coal through supply agreements, auctions and other routes.",
    revenue: [
      "Contracted supply combines agreed volumes with notified grade pricing and applicable charges. E-auctions expose a smaller part of volume to prices discovered in bids.",
      "Revenue also reflects quality, transport-related charges and customer mix. Unequal prices across routes mean the volume and revenue shares differ.",
    ],
    operations: [
      "Develop mines and plan production",
      "Extract and grade coal",
      "Dispatch contracted and auctioned tonnes",
      "Invoice realised prices and applicable charges",
    ],
    challenge: [
      "A rising stockpile or transport bottleneck can separate production from cash-generating sales.",
      "FY2026 FSA volumes fell while auction volumes increased. E-auction billing realisation declined despite the higher auction tonnage.",
    ],
    cash: "Mine development and inventory consume funds before dispatch. Watch sales volume and receivables rather than production alone.",
    advantage:
      "Established mines, rail links and contracted utility demand help provide scale; land approvals, freight and material costs still shape economics.",
    lessons: [
      "Track dispatch volume, grade and realisation by route.",
      "Separate auction-price changes and other charges from contracted prices.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 share of dispatched sales by route",
        unit: "%",
        entries: [
          { label: "Fuel-supply agreements", value: 86.87 },
          { label: "E-auctions", value: 11.27 },
          { label: "Washed coal and others", value: 1.85 },
        ],
        note: "Calculated from issuer FY2026 sales quantities; rounded.",
      },
    ],
  },
  EICHERMOT: {
    source: {
      title: "Eicher Motors audited FY2026 results release",
      url: "https://www.eicher.in/content/dam/eicher-motors/investor/financial-and-reports/quarterly-results/eml-press-release-may-22-2026-Signed.pdf#page=2",
    },
    thesis:
      "Royal Enfield motorcycle sales drive Eicher Motors’ reported revenue. FY2026 unit sales exceeded 1.2 million. The Volvo Eicher commercial vehicle joint venture has separate sales and profits.",
    customers:
      "Riders purchase mid-size motorcycles, accessories and service. VECV serves freight and fleet customers through a separate commercial-vehicle business.",
    revenue: [
      "Motorcycle revenue depends on dealer shipments, prices and premium or export mix. Spares and accessories monetise the installed base.",
      "Eicher reports VECV as a joint venture. Do not add the full ₹27,076.6 crore of VECV revenue to Eicher’s ₹23,408 crore of consolidated operating revenue.",
    ],
    operations: [
      "Develop bikes and source parts",
      "Assemble motorcycles",
      "Deliver to domestic and international dealers",
      "Collect sales and provide parts or service",
    ],
    challenge: [
      "Concentration in mid-size bikes makes model refreshes and brand appeal important. Export growth brings logistics and currency exposure.",
      "VECV faces a separate freight and commercial-vehicle demand cycle.",
    ],
    cash: "Capacity and inventory are financed before dealer collections. Track domestic stock and new model ramp-ups against operating cash.",
    advantage:
      "Royal Enfield’s community, model identity and service network can support repeat demand and accessory sales.",
    lessons: [
      "Separate motorcycle unit growth from premium mix and exports.",
      "Compare the joint venture contribution on the same accounting basis.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Royal Enfield FY2026 motorcycle volume mix",
        unit: "%",
        entries: [
          { label: "Domestic", value: 90.18 },
          { label: "International", value: 9.82 },
        ],
        note: "Calculated from 1,107,343 domestic and 120,634 international units.",
      },
    ],
  },
  DMART: {
    source: {
      title: "Avenue Supermarts FY2026 results release",
      url: "https://api.dmartindia.com/corporate/content/file/v1/2/R2aWBiIpiuD39xgfm4wrqQKc1777723315/Press%20release%20dated%202nd%20May%2C%202026.pdf#page=2",
    },
    thesis:
      "DMart earns a retail spread on grocery, staples and general merchandise. FY2026 standalone revenue reached ₹66,968 crore, with 85 stores added.",
    customers:
      "Households purchase food, personal care and general merchandise through physical stores and the online service.",
    revenue: [
      "Product sales depend on footfall, baskets and store count. The difference between shelf prices and supplier costs funds staff, property and distribution.",
      "Staples attract repeat visits. Category mix matters because typical grocery and general-merchandise margins differ.",
    ],
    operations: [
      "Buy merchandise from suppliers",
      "Stock warehouse and store shelves",
      "Sell baskets through stores or online",
      "Collect at checkout and replenish inventory",
    ],
    challenge: [
      "Store openings require capital and need time to build sales density. Quick-commerce competition can affect trips and convenience demand.",
      "Watch like-for-like stores separately from growth driven by opening new locations.",
    ],
    cash: "Cash receipts arrive at checkout, but capital is tied up in inventory and new locations. Fast stock turns help sustain low retail margins.",
    advantage:
      "Bulk buying and disciplined store economics enable sharp pricing and repeat visits, provided utilisation and turnover remain high.",
    lessons: [
      "Track stock turns, mature-store growth and new-store productivity.",
      "Compare online fulfilment and physical store economics separately.",
    ],
    figures: [
      {
        kind: "bars",
        title: "DMart FY2026 standalone financial measures",
        unit: "INR_CR",
        entries: [
          { label: "Revenue", value: 66968 },
          { label: "EBITDA", value: 5255 },
          { label: "Profit after tax", value: 3224 },
        ],
        note: "Standalone company release. Measures are sequential and not additive.",
      },
    ],
  },
  HINDZINC: {
    source: {
      title: "Hindustan Zinc FY2026 integrated annual report",
      url: "https://www.hzlindia.com/uploads/Integrated-Annual-Report-2025-26.pdf#page=152",
    },
    thesis:
      "Hindustan Zinc earns from zinc, lead and by-product silver. FY2026 profit before depreciation, interest and tax reached ₹23,154 crore as zinc and silver prices and production costs improved.",
    customers:
      "Galvanisers, metal processors and industrial buyers use zinc and lead. Silver customers buy its by-product output.",
    revenue: [
      "Revenue reflects metal volume times realised prices, adjusted for product and grade. Silver contributes additional earnings from the same ore base.",
      "Profit per tonne depends on grades, recovery, power and mine development costs. Hedging can change the realised benefit of higher metal prices.",
    ],
    operations: [
      "Mine zinc and lead-bearing ore",
      "Concentrate and smelt metal",
      "Sell zinc, lead and by-product silver",
      "Collect realised prices and reinvest in mines",
    ],
    challenge: [
      "Ore grades and power costs move unit economics independently of metal quotations.",
      "FY2026 annual reporting notes higher zinc and silver prices and lower cost, offset in part by hedging losses and lower silver volume.",
    ],
    cash: "Inventory and development capex precede metal sales. Compare operating cash and capital spending across the metal price cycle.",
    advantage:
      "Captive mining, smelting and by-product recovery integrate the value chain, but ore quality and output remain variable.",
    lessons: [
      "Track price, volume and recovery separately for zinc and silver.",
      "Isolate hedge effects before interpreting realised metal margins.",
    ],
    figures: [
      {
        kind: "bars",
        title:
          "Consolidated profit before depreciation, interest, tax and exceptional items",
        unit: "INR_CR",
        entries: [
          { label: "FY2025", value: 18371 },
          { label: "FY2026", value: 23154 },
        ],
        note: "Consolidated annual-report operating comparison.",
      },
    ],
  },
  INDIGO: {
    source: {
      title: "IndiGo FY2026 results and operating metrics",
      url: "https://www.goindigo.in/press-releases/indigo-fy2026-capacity-and-income-growth.html",
    },
    thesis:
      "IndiGo earns mostly from passenger fares, with separate baggage, seat and other ancillary charges. FY2026 capacity rose 9.5% while total income grew 6.4% and the group reported a net loss.",
    customers:
      "Leisure and business travellers buy seats and optional services. Cargo customers buy freight capacity.",
    revenue: [
      "Ticket revenue depends on capacity, occupancy and achieved fares. Ancillary fees add income per passenger.",
      "Treat bookings and cash receipts separately from flown revenue. Route mix, network schedules and foreign-currency lease obligations affect unit economics.",
    ],
    operations: [
      "Schedule aircraft and market seats",
      "Sell fares and optional services",
      "Fly passengers and cargo",
      "Recognise flown revenue and settle operating costs",
    ],
    challenge: [
      "Fuel, lease costs and foreign exchange can overwhelm volume growth. The issuer also cited the labour code and operating disruptions in FY2026.",
      "With more seats available, fares and occupancy must support revenue relative to cost per available seat kilometre.",
    ],
    cash: "Advance tickets bring cash in before flights, while leases, refunds and supplier commitments consume cash. Separate restricted balances and lease debt.",
    advantage:
      "More routes and frequencies help aircraft utilisation and customer choice, but route economics depend on consistent occupancy and fare yields.",
    lessons: [
      "Compare revenue per available seat kilometre with cost per available seat kilometre.",
      "Judge currency effects and lease exposure alongside airline operating metrics.",
    ],
    figures: [
      {
        kind: "bars",
        title: "IndiGo FY2026 capacity and income growth",
        unit: "%",
        entries: [
          { label: "Available capacity", value: 9.5 },
          { label: "Total income", value: 6.4 },
        ],
        note: "Year-on-year consolidated issuer results; growth in capacity is an operational measure.",
      },
    ],
  },
  GRASIM: {
    source: {
      title: "Grasim FY2026 results and business performance",
      url: "https://www.grasim.com/media/press-releases/grasim-results-q4fy-2025-26",
    },
    thesis:
      "Grasim sells fibres, chemicals and paints directly and consolidates businesses including UltraTech Cement and Aditya Birla Capital. Its newer paint operation grew in Q4 while brand investment reduced building-material segment earnings.",
    customers:
      "Textile and chemical manufacturers purchase fibres or inputs. Dealers and homeowners buy paints, while group businesses serve construction and financial customers.",
    revenue: [
      "Fibre and chemical earnings depend on spread over pulp or other inputs. Paints earn from products sold through dealers and project channels.",
      "Consolidated cement and financial results include subsidiary businesses. Separate these from economics of the parent’s own fibres, chemicals and paints.",
    ],
    operations: [
      "Procure inputs or finance subsidiary operations",
      "Make fibres, chemicals and coatings",
      "Distribute products and services",
      "Collect revenue and reinvest in plants and brands",
    ],
    challenge: [
      "Chemicals are sensitive to caustic and chlorine realisations. Paint expansion requires distribution, promotions and operating capacity before mature margins.",
      "Grasim noted Q4 paint volume grew 17% sequentially and paint brand investment offset part of cement profitability.",
    ],
    cash: "Direct plants and paint inventories require funding. Consolidated cash includes subsidiaries with separate shareholders and commitments.",
    advantage:
      "An existing building-material and industrial network can help distribution, but paint franchise economics still need brand and dealer productivity.",
    lessons: [
      "Compare standalone earnings with consolidated results to see which businesses drive changes.",
      "Track paint sales and factory utilisation together with brand spending.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Q4 FY2026 building materials results",
        unit: "INR_CR",
        entries: [
          { label: "Building materials revenue", value: 30042 },
          { label: "Cement revenue", value: 25799 },
        ],
        note: "Issuer segment release. Cement is part of Building Materials; do not add the bars.",
      },
    ],
  },
  SHRIRAMFIN: {
    source: {
      title: "Shriram Finance audited FY2026 consolidated financial results",
      url: "https://cdn.shriramfinance.in/sfl-kalam/files/2026-04/SFL_Quarterly-Results-Consolidated-March-2026.pdf#page=6",
    },
    thesis:
      "Shriram Finance earns interest spreads and fees on loans including used commercial vehicles and small business borrowing. FY2026 consolidated interest income rose from ₹40,307.64 crore to ₹46,657.82 crore.",
    customers:
      "Vehicle operators, small enterprises and households borrow for commercial vehicles, equipment and other financed assets or activities.",
    revenue: [
      "Interest on advances is the main operating line. Borrowing from institutions, bonds, deposits and securitisation finances the lending book.",
      "Fees can add income. Finance costs, expected credit losses and servicing expenses determine whether higher interest collections translate into shareholder returns.",
    ],
    operations: [
      "Raise deposits and wholesale funds",
      "Underwrite and disburse vehicle or business finance",
      "Collect instalments and fees",
      "Pay funding costs and absorb credit loss",
    ],
    challenge: [
      "Freight and small-business cycles influence instalment collections. Used assets can be harder to value or recover when prices weaken.",
      "Wholesale funding costs and liquidity can affect spread quickly as debt is refinanced.",
    ],
    cash: "Repayments provide cash as the loan book amortises. Use maturity gaps, borrowing costs, collection performance and credit losses to judge resilience.",
    advantage:
      "Local underwriting and collection experience can help price customers with limited formal credit history. Portfolio outcomes test its value.",
    lessons: [
      "Monitor delinquency and recoveries by product rather than interest growth alone.",
      "Look at the maturity of funding and the loan book together.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Shriram Finance consolidated interest income",
        unit: "INR_CR",
        entries: [
          { label: "FY2025", value: 40307.64 },
          { label: "FY2026", value: 46657.82 },
        ],
        note: "Gross interest income before finance costs and credit losses.",
      },
    ],
  },
  HINDALCO: {
    source: {
      title: "Hindalco FY2026 earnings presentation, India and Novelis",
      url: "https://www.hindalco.com/Upload/PDF/earnings-presentation-q4fy26.pdf#page=20",
    },
    thesis:
      "Hindalco earns through Indian aluminium and copper businesses and the Novelis rolled-aluminium and recycling business. FY2026 Indian segment EBITDA grew 14%, while Novelis segment EBITDA fell 5%.",
    customers:
      "Beverage-can, automotive and industrial manufacturers buy rolled aluminium. Industrial and electrical customers buy upstream metals and copper products.",
    revenue: [
      "Integrated Indian businesses earn from metal prices, conversion charges and cost control. Novelis earns from rolling and recycling, where metal pass-through can grow revenue without comparably raising conversion margins.",
      "Customer and regional margins differ. The group combines these earnings and their distinct capex needs.",
    ],
    operations: [
      "Source ore, scrap and copper inputs",
      "Smelt, refine, recycle or roll metals",
      "Deliver material to industrial customers",
      "Collect metal and conversion value and fund capacity",
    ],
    challenge: [
      "Energy, scrap spreads, metal prices and capacity disruption affect the businesses differently. Financing and using new capacity can depress cash before it earns revenue.",
      "Novelis revenue rose 13% in FY2026 while segment EBITDA fell 5%, illustrating why volume and revenue alone cannot establish conversion profitability.",
    ],
    cash: "Inventory values rise with metal prices and expansion absorbs cash. Track segment EBITDA and capex separately for India and Novelis.",
    advantage:
      "Integration and recycling capacity give more sourcing options. Qualification with automotive and packaging customers helps sustain demand if facilities deliver reliably.",
    lessons: [
      "Separate metal pass-through from conversion earnings.",
      "Compare segment margins and capacity spending before attributing group revenue growth to higher profit.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 segment EBITDA contribution",
        unit: "INR_CR",
        entries: [
          { label: "India businesses", value: 22671 },
          { label: "Novelis", value: 14546 },
        ],
        note: "Issuer business-segment EBITDA in rupees crore.",
      },
    ],
  },
  TVSMOTOR: {
    source: {
      title: "TVS Motor FY2026 operating results",
      url: "https://www.tvsmotor.com/media/press-release/tvs-motor-records-30-percent-growth-in-revenue-and-40-percent-growth-in-operating-pbt-in-fy-2025-26",
    },
    thesis:
      "TVS Motor earns by selling motorcycles, scooters, three-wheelers and parts. FY2026 revenue rose 30% while vehicle units rose 24%.",
    customers:
      "Commuters and commercial operators buy through domestic dealers and overseas distributors.",
    revenue: [
      "Vehicle revenue combines units shipped, realised prices, product mix and export currency.",
      "Parts extend the revenue stream. The finance subsidiary has separate credit costs and funding needs.",
    ],
    operations: [
      "Procure components",
      "Build vehicles",
      "Dispatch to dealers",
      "Collect vehicle receipts and sell parts",
    ],
    challenge: [
      "Competitive pricing and battery costs affect EV margins. Export exposure adds currency and distributor risk.",
      "Previous quarterly profitability included catch-up production incentives. Compare like-for-like operating margins.",
    ],
    cash: "Components and vehicle inventory use cash before delivery. Compare stock turns and capex alongside model launches.",
    advantage:
      "Product breadth and dealer service coverage can support repeat purchases and new vehicle launches.",
    lessons: [
      "Distinguish units, mix and margin.",
      "Separate incentive timing and financing outcomes from manufacturing.",
    ],
    figures: [
      {
        kind: "bars",
        title: "TVS Motor stated revenue",
        unit: "INR_CR",
        entries: [
          { label: "FY2025", value: 36251 },
          { label: "FY2026", value: 47270 },
        ],
        note: "Issuer results release.",
      },
    ],
  },
  TATASTEEL: {
    source: {
      title: "Tata Steel FY2026 audited results",
      url: "https://www.tatasteel.com/media/25700/4qfy2026-press-release.pdf",
    },
    thesis:
      "Tata Steel sells steel in India, Europe and other markets. India’s segment EBITDA reached ₹34,272 crore in FY2026 while the UK reported an EBITDA loss.",
    customers:
      "Automotive, construction and engineering customers buy steel by grade, dimensions and delivery terms.",
    revenue: [
      "Volume and realisation determine steel revenue. Ore, coal, energy and conversion costs determine the margin per tonne.",
      "Domestic mills and Europe have distinct product mixes and transition spending.",
    ],
    operations: [
      "Secure raw materials",
      "Produce and roll steel",
      "Ship to industrial customers",
      "Collect receipts and reinvest",
    ],
    challenge: [
      "The UK reported a £217 million EBITDA loss while the Netherlands earned €267 million EBITDA. Plant transitions and regulatory costs affect cash.",
      "Steel prices and mill utilisation can move independently of deliveries.",
    ],
    cash: "Inventory, customer credit and mill upgrades use cash. Compare operating cash and capex geographically.",
    advantage:
      "Captive resources and scale can lower domestic unit costs, while value-added products depend on customer qualification.",
    lessons: [
      "Track EBITDA per tonne by geography.",
      "Do not extrapolate group results from Indian margins alone.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Tata Steel FY2026 EBITDA",
        unit: "INR_CR",
        entries: [
          { label: "India operations", value: 34272 },
          { label: "Consolidated", value: 34848 },
        ],
        note: "India is within consolidated figures; the bars are not additive.",
      },
    ],
  },
  IOC: {
    source: {
      title: "IndianOil annual report, FY2026 performance",
      url: "https://www.iocl.com/uploads/Integrated-Annual-Report-2025-26/corporate-overview/performance-at-a-glance-and-analysis.html",
    },
    thesis:
      "IndianOil processes crude, transports fuels and sells finished products. Refinery throughput rose from 71.56 to 75.45 million tonnes in FY2026.",
    customers:
      "Retail fuel dealers, airlines, industry and households buy fuels, LPG and other products.",
    revenue: [
      "Refining earns the spread between product values and crude and conversion costs. Marketing earns the difference between realised retail and bulk prices and supply costs.",
      "Pipelines move fuel to end markets. Petrochemical and gas sales face their own inputs and customer demand.",
    ],
    operations: [
      "Procure crude",
      "Refine into fuels and feedstocks",
      "Move products through pipelines and terminals",
      "Sell through retail and bulk channels",
    ],
    challenge: [
      "Crude prices, outages and currency can move refining margins. Retail fuel pricing and LPG compensation timing affect marketing economics.",
      "Inventory gains and losses can move a quarter independently of operating spreads.",
    ],
    cash: "Crude and product inventories consume cash before sale. Check operating cash, receivables and any subsidy timing.",
    advantage:
      "The linked refinery, pipeline and sales network can optimise supply, but profits still follow realised spreads.",
    lessons: [
      "Separate refining and marketing margins.",
      "Compare inventory effects and compensation timing against pure operating cash.",
    ],
    figures: [
      {
        kind: "bars",
        title: "IndianOil FY2026 throughput growth",
        unit: "%",
        entries: [
          { label: "Refineries", value: 5.43 },
          { label: "Pipelines", value: 5.05 },
        ],
        note: "Calculated from annual-report FY2025 and FY2026 throughput figures.",
      },
    ],
  },
  DLF: {
    source: {
      title: "DLF FY2026 performance release",
      url: "https://www.dlf.in/qu-result/Q4FY26-Press-Release-DLF.pdf",
    },
    thesis:
      "DLF sells residential developments and earns through commercial property rental interests. FY2026 bookings were ₹20,143 crore and consolidated revenue was ₹10,174 crore, reflecting different stages.",
    customers:
      "Homebuyers purchase residential developments while offices and shops lease commercial space.",
    revenue: [
      "Residential bookings create demand and instalment schedules; recognised sales follow transfer and contract conditions.",
      "Leasing earns rent on occupied space. DLF reports DCCDL separately, so its amounts should not be added to group revenue without checking the accounting basis.",
    ],
    operations: [
      "Secure land and approvals",
      "Launch sales or build leased space",
      "Collect instalments or occupancy rent",
      "Recognise revenue under contract rules",
    ],
    challenge: [
      "Bookings came partly from a few large launches. Construction and delivery delays can move revenue and collection between years.",
      "Rent depends on occupancy and renewal terms, while development bears land, construction and launch risk.",
    ],
    cash: "Follow customer collections, construction payments and completed handovers to reconcile booked business to cash.",
    advantage:
      "Land and brand can attract buyers before completion; occupied offices and retail assets add recurring income.",
    lessons: [
      "Compare booking, collection and recognition measures separately.",
      "Measure rental occupancy and tenant renewals independently of residential launches.",
    ],
    figures: [
      {
        kind: "bars",
        title: "DLF FY2026 development and group measures",
        unit: "INR_CR",
        entries: [
          { label: "New sales bookings", value: 20143 },
          { label: "Consolidated revenue", value: 10174 },
        ],
        note: "Different measures. Do not add the bars.",
      },
    ],
  },
  TORNTPHARM: {
    source: {
      title: "Torrent Pharma FY2026 exchange results",
      url: "https://nsearchives.nseindia.com/corporate/TORNTPHARM_22052026165312_SEResults.pdf#page=27",
    },
    thesis:
      "Torrent Pharma sells branded medicines in India and Brazil and pharmaceutical products in other markets. FY2026 India revenue was ₹7,645 crore, with JB Pharma consolidated from 21 January 2026.",
    customers:
      "Wholesalers, pharmacies and health systems buy company formulations, with prescriber and patient demand shaping sales.",
    revenue: [
      "Indian chronic medicines support repeated prescriptions. Brazilian and US formulations have different launch, currency and pricing exposure.",
      "The acquisition adds sales and financial costs. Base-business trends can differ from reported consolidated growth.",
    ],
    operations: [
      "Develop or acquire medicine portfolios",
      "Register and manufacture formulations",
      "Promote and distribute in each market",
      "Collect proceeds after terms and rebates",
    ],
    challenge: [
      "Competition and regulatory approvals change product realisation and availability, particularly in generics.",
      "JB Pharma’s partial-year consolidation makes FY2026 less comparable with the prior year without reconstructing the base business.",
    ],
    cash: "Sales require inventory and distributor credit before cash collection. Acquisition cost and debt servicing are separate from operating cash.",
    advantage:
      "Brands and prescribing relationships help sustain demand for chronic treatments, subject to regulatory and product quality requirements.",
    lessons: [
      "Separate continuing base-business growth from acquisition effects.",
      "Use local-currency results when comparing geographic demand.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Selected FY2026 geographic revenue",
        unit: "INR_CR",
        entries: [
          { label: "India", value: 7645 },
          { label: "United States", value: 1363 },
          { label: "Brazil", value: 1362 },
        ],
        note: "Issuer results. Excludes other markets and includes acquisition effects from January 2026.",
      },
    ],
  },
  ADANIGREEN: {
    source: {
      title: "Adani Green FY2026 results compendium",
      url: "https://www.adanigreenenergy.com/-/media/project/greenenergy/investor-downloads/adani-portfolio-updates/adani-portfolio-fy26-results-compendium.pdf#page=16",
    },
    thesis:
      "Adani Green earns from selling power generated by solar, wind and hybrid capacity. It added about 5.1 GW in FY2026 and reported ₹11,602 crore from power supply.",
    customers:
      "Distribution companies and contracted customers buy generated renewable electricity.",
    revenue: [
      "Metered output multiplied by contracted tariffs drives power sales. Land and capital begin earning only as assets connect and deliver.",
      "The company’s power-supply EBITDA includes carbon-credit income and prompt-payment discounts; check the definition when comparing profit.",
    ],
    operations: [
      "Secure site, grid and buyer",
      "Build and commission generation",
      "Meter electricity delivered",
      "Bill contracts and collect power receipts",
    ],
    challenge: [
      "Land, grid and project delays defer revenue. Weather and curtailment affect output from commissioned capacity.",
      "Financing rates and the timing of utility payments affect the cash yield on long-term projects.",
    ],
    cash: "Projects absorb capital before operations. Compare plant commissioning and collections with debt service.",
    advantage:
      "Resource sites, grid access and delivery capability can support large projects when tariffs and funding remain viable.",
    lessons: [
      "Track generated power as well as commissioned capacity.",
      "Compare operating cash and debt service with company-defined EBITDA.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Adani Green power supply revenue",
        unit: "INR_CR",
        entries: [
          { label: "FY2025", value: 9495 },
          { label: "FY2026", value: 11602 },
        ],
        note: "Issuer power-supply revenue, distinct from total consolidated revenue.",
      },
    ],
  },
  SOLARINDS: {
    source: {
      title: "Solar Industries FY2026 exchange results release",
      url: "https://nsearchives.nseindia.com/corporate/SOLARINDS_15052026150522_PR.pdf#page=2",
    },
    thesis:
      "Solar Industries sells industrial products to miners and infrastructure customers and earns from government supply contracts. Its FY2026 release reported defence revenue of ₹2,634 crore.",
    customers:
      "Mining and civil infrastructure operators buy regulated commercial products. Public buyers purchase goods under procurement contracts.",
    revenue: [
      "Industrial orders earn sales revenue on delivered goods. Public orders yield revenue as goods are supplied and accepted under contract terms.",
      "The group reports a single accounting segment. Its investor release provides a separate defence revenue figure alongside group earnings.",
    ],
    operations: [
      "Receive commercial or public order",
      "Fund production and inventory",
      "Deliver against contract schedule",
      "Invoice accepted supplies and collect",
    ],
    challenge: [
      "Permits, customer acceptance and delivery schedules can move revenue across periods. International operations add currency and market exposure.",
      "Public orders can require funding inventory well ahead of payment.",
    ],
    cash: "Track receivables, inventory and operating cash as contracts progress. Backlog measures work before collection.",
    advantage:
      "Established distribution and reliable regulated supply can support repeat orders, subject to approvals and demand.",
    lessons: [
      "Separate contract awards from accepted deliveries.",
      "Check the cash impact of growth in inventoried government work.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Solar Industries FY2026 earnings measures",
        unit: "INR_CR",
        entries: [
          { label: "EBITDA", value: 2750 },
          { label: "Profit after tax", value: 1737 },
        ],
        note: "Rounded figures from the issuer release. The measures are not additive.",
      },
    ],
  },
};

export function addIssuerResearch(
  content: CaseStudyContent,
  symbol: string,
  asOf: string,
) {
  const issuer = Object.hasOwn(additionalIssuerResearch, symbol)
    ? additionalIssuerResearch[symbol]
    : Object.hasOwn(research, symbol)
      ? research[symbol]
      : undefined;
  if (!issuer) return;
  const period = issuer.period ?? fy26;
  if (issuer.period ? asOf < period : asOf !== period) return;
  const sources = issuer.supporting
    ? [issuer.source, issuer.supporting]
    : [issuer.source];
  const blocks = content.blocks;
  content.briefingThrough = issuer.briefingThrough ?? period;
  blocks.coreThesis = {
    ...blocks.coreThesis,
    title: "Business in brief",
    summary: issuer.thesis,
    sources,
  };
  blocks.valueChain = {
    ...blocks.valueChain,
    title: "How the company makes money",
    summary: issuer.customers,
    bullets: issuer.revenue,
    figures: issuer.figures,
    sources,
  };
  blocks.unitEconomics = {
    ...blocks.unitEconomics,
    title: "Challenges and operating economics",
    summary: issuer.challenge[0]!,
    bullets: issuer.challenge.slice(1),
    sources,
  };
  blocks.cashEngine = {
    ...blocks.cashEngine,
    title: "How the business earns and collects",
    summary: issuer.cash,
    sources,
    bullets: [
      "The timing of invoicing, settlement and collections depends on the product or contract.",
    ],
    figures: [
      {
        kind: "flow",
        title: "How money moves through the business",
        entries: issuer.operations.map((label, index) => ({
          label,
          detail:
            issuer.flowDetails?.[index] ??
            [
              "Secure the customer or inputs the business needs.",
              "Provide the contracted product or service.",
              "Translate the activity into reported income or cash receipts.",
              "Meet the obligations and investment needed to sustain it.",
            ][index]!,
        })),
        note: "Illustrative operating sequence. Timing and cash recognition depend on the product and reporting rules.",
      },
    ],
  };
  blocks.competitiveMoat = {
    ...blocks.competitiveMoat,
    title: "What helps the company compete",
    summary: issuer.advantage,
    bullets: [issuer.lessons[0]!],
    sources,
  };
  blocks.thesisBreakers = {
    ...blocks.thesisBreakers,
    title: "Lessons and what to track",
    summary: issuer.lessons[0]!,
    bullets: issuer.lessons.slice(1),
    sources,
  };
}
