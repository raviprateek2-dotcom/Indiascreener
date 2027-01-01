import type { IssuerResearch } from "./caseStudyTypes.js";

export const additionalIssuerResearch: Readonly<
  Partial<Record<string, IssuerResearch>>
> = {
  MOTHERSON: {
    period: "2026-03-31",
    source: {
      title:
        "Samvardhana Motherson International Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1691139_13072026110920_WEB.xml",
    },
    thesis:
      "Automakers pay Motherson to supply parts fitted to specific vehicle models. The economics depend on production schedules, the value of parts per vehicle and how well the plants run.",
    customers:
      "Global vehicle manufacturers and their suppliers buy wiring systems, interiors and modules, and vision systems such as mirrors.",
    revenue: [
      "A nominated supplier develops parts for a vehicle programme and then bills as parts are supplied. New tooling and programme launch work can require spending ahead of volume.",
      "Acquired factories and product lines add sales immediately after consolidation. Check how much growth comes from existing programmes.",
    ],
    operations: [
      "Win a vehicle programme",
      "Develop and validate tools",
      "Supply parts to assembly plants",
      "Collect from automakers",
    ],
    flowDetails: [
      "Global vehicle manufacturers and their suppliers buy wiring systems, interiors and modules, and vision systems such as mirrors.",
      "A nominated supplier develops parts for a vehicle programme and then bills as parts are supplied. New tooling and programme launch work can require spending ahead of volume.",
      "Acquired factories and product lines add sales immediately after consolidation. Check how much growth comes from existing programmes.",
      "Model tooling and inventory consume cash before collections catch up. Examine working capital and capex alongside segment profit.",
    ],
    challenge: [
      "A slower model launch leaves labour and tooling costs spread over fewer vehicles.",
      "Manufacturer price-down clauses and material or currency movements can squeeze the spread on parts.",
    ],
    cash: "Model tooling and inventory consume cash before collections catch up. Examine working capital and capex alongside segment profit.",
    advantage:
      "Engineering approval and plants near customer assembly lines can help Motherson retain programmes.",
    lessons: [
      "Compare sales per vehicle with vehicle output. Growth can come from higher content even in a flat market.",
      "Separate acquired sales from volume and content growth.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 revenue by reported segment",
        unit: "INR_CR",
        entries: [
          { label: "Modules and polymer products", value: 62894.1 },
          { label: "Wiring harness", value: 36508.02 },
          { label: "Vision systems", value: 21000.83 },
          { label: "Emerging businesses", value: 17071.62 },
          { label: "Integrated Assemblies", value: 11034.96 },
        ],
        note: "Consolidated segment disclosure. Segment figures can differ from group revenue because of eliminations and presentation. The bars measure revenue, before segment expenses.",
      },
    ],
  },
  BOSCHLTD: {
    period: "2026-03-31",
    source: {
      title: "Bosch Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1670023_20052026055021_WEB.xml",
    },
    thesis:
      "Bosch India earns mainly by supplying vehicle technology and replacement parts. The revenue attached to a vehicle changes as its powertrain and electronics change.",
    customers:
      "Vehicle makers buy mobility components, including injection and control systems. Workshops and distributors also buy replacement parts, and other customers buy products such as power tools.",
    revenue: [
      "Original equipment is sold into vehicle production programmes. Replacement parts reach vehicle owners through workshops and aftermarket channels.",
      "Outside mobility, Bosch India sells products to distributors and professional users on a separate demand cycle.",
    ],
    operations: [
      "Validate components with automakers",
      "Manufacture or source parts",
      "Supply vehicle lines and workshops",
      "Collect from manufacturers and distributors",
    ],
    flowDetails: [
      "Vehicle makers buy mobility components, including injection and control systems. Workshops and distributors also buy replacement parts, and other customers buy products such as power tools.",
      "Original equipment is sold into vehicle production programmes. Replacement parts reach vehicle owners through workshops and aftermarket channels.",
      "Outside mobility, Bosch India sells products to distributors and professional users on a separate demand cycle.",
      "Component inventories and OEM credit terms can absorb cash. Aftermarket parts sell through different channels and collection cycles.",
    ],
    challenge: [
      "A move towards electric drivetrains reduces demand for some combustion-specific products and creates demand for different components.",
      "OEM volumes, model mix and local sourcing affect plant utilisation and margins.",
    ],
    cash: "Component inventories and OEM credit terms can absorb cash. Aftermarket parts sell through different channels and collection cycles.",
    advantage:
      "The supplier must pass vehicle validation, and its aftermarket channel can keep selling parts over a vehicle’s service life.",
    lessons: [
      "Track how much of growth comes from electronic content versus combustion systems.",
      "Follow mobility segment profit and aftermarket demand as vehicle technology changes.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 revenue by reported segment",
        unit: "INR_CR",
        entries: [
          { label: "Automotive products", value: 17807.4 },
          { label: "Consumer goods", value: 1836.0 },
          { label: "Others", value: 428.5 },
        ],
        note: "Consolidated segment disclosure. Segment figures can differ from group revenue because of eliminations and presentation. The bars measure revenue, before segment expenses.",
      },
    ],
  },
  PNB: {
    period: "2026-03-31",
    source: {
      title:
        "Punjab National Bank FY2026 annual report, standalone profit and loss",
      url: "https://pnb.bank.in/downloadprocess.aspx?fid=zacSfEB+U3AXx5zzlTC0Ag%3D%3D#page=159",
    },
    thesis:
      "Punjab National Bank earns a spread between the yield on loans and investments and the cost of deposits and other funding. Credit costs determine how much of that spread survives.",
    customers:
      "Households, businesses and farm borrowers use PNB for deposits, credit, payments and related services.",
    revenue: [
      "Interest on advances and investments is offset by interest on deposits and borrowings to produce net interest income.",
      "Fees and recoveries can add earnings. Treasury gains and recoveries have a different economic profile from the lending spread.",
    ],
    operations: [
      "Collect deposits",
      "Underwrite loans",
      "Earn interest and fees",
      "Fund provisions and capital",
    ],
    flowDetails: [
      "Households, businesses and farm borrowers use PNB for deposits, credit, payments and related services.",
      "Interest on advances and investments is offset by interest on deposits and borrowings to produce net interest income.",
      "Fees and recoveries can add earnings. Treasury gains and recoveries have a different economic profile from the lending spread.",
      "Deposits fund lending and withdrawals. Watch the funding mix, liquidity and credit recoveries alongside profit.",
    ],
    challenge: [
      "Deposit repricing can raise funding costs before banks reprice outstanding loans.",
      "Reported profit can improve as provisions fall even if the lending spread weakens.",
    ],
    cash: "Deposits fund lending and withdrawals. Watch the funding mix, liquidity and credit recoveries alongside profit.",
    advantage:
      "A national branch and account network can collect recurring household and business deposits across different local markets.",
    lessons: [
      "Read net interest income beside deposit costs and loan yields.",
      "Check fresh slippages before attributing lower provisions to better underwriting.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Net interest income",
        unit: "INR_CR",
        entries: [
          { label: "FY2025", value: 42782.1698 },
          { label: "FY2026", value: 41959.7761 },
        ],
        note: "Interest earned less interest expended in the audited standalone accounts, before fees, operating costs and credit provisions.",
      },
    ],
  },
  BSE: {
    period: "2026-03-31",
    source: {
      title: "BSE FY2026 results presentation, consolidated revenue streams",
      url: "https://nsearchives.nseindia.com/corporate/BSE1_07052026174401_NSEintimation.pdf#page=11",
    },
    supporting: {
      title: "BSE FY2026 annual report, Board’s report",
      url: "https://nsearchives.nseindia.in/corporate/BSE1_23072026103414_NSEintimationNoticeandAR2026.pdf#page=23",
    },
    thesis:
      "An exchange earns from transactions and services linked to trading. BSE can gain turnover yet see a different change in revenue when volumes move between products or fee tiers.",
    customers:
      "Trading members use BSE for execution, issuers use listing services, and intermediaries use services such as mutual fund order processing.",
    revenue: [
      "Transaction charges depend on activity and the applicable schedules for each market. A trade’s exchange fee differs from the contract value traded.",
      "Listing income, data and distribution-platform services provide additional sources of income with different usage drivers.",
    ],
    operations: [
      "Admit a member or issuer",
      "Process trades and fund orders",
      "Calculate applicable charges",
      "Collect fees from participants",
    ],
    flowDetails: [
      "Trading members use BSE for execution, issuers use listing services, and intermediaries use services such as mutual fund order processing.",
      "Transaction charges depend on activity and the applicable schedules for each market. A trade’s exchange fee differs from the contract value traded.",
      "Listing income, data and distribution-platform services provide additional sources of income with different usage drivers.",
      "Members and intermediaries pay charges under service schedules. Client trades, collateral and mutual fund purchase amounts should be kept separate from exchange operating cash.",
    ],
    challenge: [
      "Derivatives activity can shift with contract changes or regulatory limits. A rise in contracts can hide lower revenue per trade.",
      "Technology availability and risk controls matter even during unusual bursts of volume.",
    ],
    cash: "Members and intermediaries pay charges under service schedules. Client trades, collateral and mutual fund purchase amounts should be kept separate from exchange operating cash.",
    advantage:
      "A venue with active market makers and participants can offer better execution, drawing more participants into the same contracts.",
    lessons: [
      "Divide transaction revenue by an appropriate measure of billed activity before attributing growth to pricing.",
      "Compare listing and platform revenues separately from derivatives activity.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 consolidated operating revenue streams",
        unit: "INR_CR",
        entries: [
          { label: "Transaction charges", value: 3795 },
          { label: "Listing services", value: 519 },
          {
            label: "Treasury income on clearing and settlement funds",
            value: 171.4,
          },
          { label: "Other operating income", value: 348.5 },
        ],
        note: "Figures rounded in the issuer presentation. Treasury income on clearing and settlement funds is distinct from investment income on other funds.",
      },
    ],
  },
  ADANIENSOL: {
    period: "2026-03-31",
    source: {
      title:
        "Adani Energy Solutions Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1657887_23042026055456_WEB.xml",
    },
    thesis:
      "Adani Energy Solutions earns from electricity transmission, distribution and newer metering or services activities. The tariff or contract for an asset matters as much as the asset’s size.",
    customers:
      "Grid customers and procurers use transmission infrastructure, distribution customers buy electricity, and utilities contract for metering services.",
    revenue: [
      "Transmission assets are paid under tariff or contracted terms tied to the concession. Distribution bills electricity under an approved framework.",
      "Meter installations and service contracts add a distinct cash cycle. Reported operating revenue can also include infrastructure construction accounting.",
    ],
    operations: [
      "Win a concession or service contract",
      "Build and commission infrastructure",
      "Bill tariffs or contracted services",
      "Collect and service financing",
    ],
    flowDetails: [
      "Grid customers and procurers use transmission infrastructure, distribution customers buy electricity, and utilities contract for metering services.",
      "Transmission assets are paid under tariff or contracted terms tied to the concession. Distribution bills electricity under an approved framework.",
      "Meter installations and service contracts add a distinct cash cycle. Reported operating revenue can also include infrastructure construction accounting.",
      "Follow collections from commissioned projects against interest, repayment and new construction spending.",
    ],
    challenge: [
      "Right-of-way and approval delays can push back when a transmission project starts earning.",
      "Meter rollout can demand upfront spending before contracted receipts catch up.",
    ],
    cash: "Follow collections from commissioned projects against interest, repayment and new construction spending.",
    advantage:
      "Commissioned grid assets and a distribution concession can create long-lived customer relationships where contractual performance is maintained.",
    lessons: [
      "Separate construction-related revenue from recurring network receipts.",
      "Compare asset commissioning with when tariff collections actually begin.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 revenue by reported segment",
        unit: "INR_CR",
        entries: [
          { label: "Distribution", value: 12450.02 },
          { label: "Transmission", value: 9823.88 },
          { label: "Trading", value: 1091.01 },
          { label: "Smart Meter", value: 828.25 },
          { label: "Others", value: 648.22 },
        ],
        note: "Consolidated segment disclosure. Segment figures can differ from group revenue because of eliminations and presentation. The bars measure revenue, before segment expenses.",
      },
    ],
  },
  BHEL: {
    period: "2026-03-31",
    source: {
      title:
        "Bharat Heavy Electricals Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1663185_04052026021411_WEB.xml",
    },
    thesis:
      "BHEL earns by building and supplying power equipment and industrial systems. An order adds to backlog, while profit depends on completing and billing the work at the costs assumed in the bid.",
    customers:
      "Power developers and utilities buy generation equipment and project work. Industrial customers buy systems such as motors and other engineered products.",
    revenue: [
      "Power projects combine manufactured equipment and site work. Revenue follows delivery or progress under the contract.",
      "Industrial and service contracts use a different mix of deliveries, commissioning and maintenance.",
    ],
    operations: [
      "Bid for equipment or project scope",
      "Buy materials and manufacture",
      "Install or deliver against milestones",
      "Invoice and collect from customer",
    ],
    flowDetails: [
      "Power developers and utilities buy generation equipment and project work. Industrial customers buy systems such as motors and other engineered products.",
      "Power projects combine manufactured equipment and site work. Revenue follows delivery or progress under the contract.",
      "Industrial and service contracts use a different mix of deliveries, commissioning and maintenance.",
      "Inventory, work in progress and receivables can grow before a milestone invoice is paid.",
    ],
    challenge: [
      "Large fixed-price projects expose BHEL to input-price changes and site delays.",
      "Installed equipment can still leave receivables or retention money outstanding until acceptance.",
    ],
    cash: "Inventory, work in progress and receivables can grow before a milestone invoice is paid.",
    advantage:
      "An installed fleet and the ability to produce large engineered equipment can support service orders and complex bids.",
    lessons: [
      "Read order-book growth alongside execution, inventory and customer advances.",
      "Compare operating margins and collections on completed contracts when evaluating a bidding cycle.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 revenue by reported segment",
        unit: "INR_CR",
        entries: [
          { label: "Power", value: 25406.71 },
          { label: "Industry", value: 8375.47 },
        ],
        note: "Consolidated segment disclosure. Segment figures can differ from group revenue because of eliminations and presentation. The bars measure revenue, before segment expenses.",
      },
    ],
  },
  HYUNDAI: {
    period: "2026-03-31",
    source: {
      title:
        "Hyundai Motor India Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1664912_08052026045014_WEB.xml",
    },
    thesis:
      "Hyundai Motor India earns from vehicles produced in India for domestic dealers and export markets. Vehicle mix and utilisation can matter more than headline unit growth.",
    customers:
      "Domestic dealers supply buyers, while export distributors sell India-built vehicles abroad. The installed vehicle base also needs replacement parts.",
    revenue: [
      "Domestic wholesale revenue depends on models, trims, volumes and dealer incentives. Exports depend on destination demand, product mix and exchange rates.",
      "Parts and accessories earn additional sales alongside vehicles. Build the revenue bridge using wholesale disclosures where available.",
    ],
    operations: [
      "Schedule production and procure components",
      "Assemble cars and allocate models",
      "Dispatch to dealers or export channels",
      "Collect wholesale invoices",
    ],
    flowDetails: [
      "Domestic dealers supply buyers, while export distributors sell India-built vehicles abroad. The installed vehicle base also needs replacement parts.",
      "Domestic wholesale revenue depends on models, trims, volumes and dealer incentives. Exports depend on destination demand, product mix and exchange rates.",
      "Parts and accessories earn additional sales alongside vehicles. Build the revenue bridge using wholesale disclosures where available.",
      "Dealers order and receive vehicles before retail registration. Track wholesale dispatches against registrations and dealer inventory.",
    ],
    challenge: [
      "Incentives and exchange rates can offset the benefit of higher production.",
      "New models and manufacturing capacity require cash before their sales and margins are established.",
    ],
    cash: "Dealers order and receive vehicles before retail registration. Track wholesale dispatches against registrations and dealer inventory.",
    advantage:
      "A distribution and service network supports the installed base, and export access can improve domestic plant utilisation.",
    lessons: [
      "Compare wholesale volumes, selling mix and registrations before concluding demand is improving.",
      "Check utilization and margin when new capacity starts up.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 operating revenue and selected costs",
        unit: "INR_CR",
        entries: [
          { label: "Revenue from operations", value: 70763.334 },
          { label: "Materials consumed", value: 50181.361 },
          { label: "Employee benefits expense", value: 2747.438 },
          { label: "Other expenses", value: 8896.897 },
        ],
        note: "Consolidated annual results, with selected expense lines. The expense bars are a subset of costs and cannot be subtracted from sales to reproduce earnings.",
      },
    ],
  },
  TMCV: {
    period: "2026-03-31",
    source: {
      title: "Tata Motors Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1666515_13052026052222_WEB.xml",
    },
    thesis:
      "The commercial-vehicle Tata Motors earns when fleets and dealers buy trucks, buses and parts. Its post-demerger listed entity should be analysed separately from the passenger-vehicle and JLR businesses.",
    customers:
      "Fleet operators, dealers, transit agencies and public authorities use light and heavy commercial vehicles, buses and aftermarket services.",
    revenue: [
      "Vehicles are billed on wholesale deliveries or contracted fleet supplies. Fleet replacement and freight activity affect mix and volumes.",
      "Parts and servicing monetise the operating fleet after the initial sale. Warranty and parts availability affect returns on those sales.",
    ],
    operations: [
      "Schedule truck and bus production",
      "Dispatch through dealers or fleet tenders",
      "Recognise vehicle and parts sales",
      "Collect and support the fleet",
    ],
    flowDetails: [
      "Fleet operators, dealers, transit agencies and public authorities use light and heavy commercial vehicles, buses and aftermarket services.",
      "Vehicles are billed on wholesale deliveries or contracted fleet supplies. Fleet replacement and freight activity affect mix and volumes.",
      "Parts and servicing monetise the operating fleet after the initial sale. Warranty and parts availability affect returns on those sales.",
      "Direct fleet orders may have tender terms and milestones, while dealers and parts channels follow their own credit cycles.",
    ],
    challenge: [
      "Weak freight economics and tighter financing can delay fleet replacement.",
      "Compare the commercial-vehicle perimeter across periods before interpreting post-separation growth.",
    ],
    cash: "Direct fleet orders may have tender terms and milestones, while dealers and parts channels follow their own credit cycles.",
    advantage:
      "An installed fleet with service and parts coverage can reduce downtime and support replacement purchases.",
    lessons: [
      "Compare heavy-truck and light-vehicle mix with aggregate dispatches.",
      "Use the audited post-separation perimeter and distinguish fleet orders from deliveries.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 operating revenue and selected costs",
        unit: "INR_CR",
        entries: [
          { label: "Revenue from operations", value: 83855.0 },
          { label: "Materials consumed", value: 48840.0 },
          { label: "Employee benefits expense", value: 5804.0 },
          { label: "Other expenses", value: 13702.0 },
        ],
        note: "Consolidated annual results, with selected expense lines. The expense bars are a subset of costs and cannot be subtracted from sales to reproduce earnings.",
      },
    ],
  },
  UNIONBANK: {
    period: "2026-03-31",
    source: {
      title:
        "Union Bank of India FY2026 results presentation, 12-month operating performance",
      url: "https://www.unionbankofindia.bank.in/pdf/final-investor-presentation-q4fy26.pdf#page=3",
    },
    thesis:
      "Union Bank of India earns a spread on loans funded by deposits. Its FY2026 presentation shows why lower credit costs and a weaker interest spread can occur at the same time.",
    customers:
      "Retail, agriculture, MSME and corporate customers borrow and place deposits through the bank.",
    revenue: [
      "Loan and investment yields less funding costs produce net interest income.",
      "Fees, treasury and recoveries provide non-interest income, while provisions reflect changes in credit losses.",
    ],
    operations: [
      "Raise deposits across branches",
      "Deploy funds into advances",
      "Earn spread and fees",
      "Absorb credit losses and retain capital",
    ],
    flowDetails: [
      "Retail, agriculture, MSME and corporate customers borrow and place deposits through the bank.",
      "Loan and investment yields less funding costs produce net interest income.",
      "Fees, treasury and recoveries provide non-interest income, while provisions reflect changes in credit losses.",
      "Follow deposit growth, liquidity and loan funding rather than treating corporate cash-flow measures as a bank’s cash conversion ratio.",
    ],
    challenge: [
      "When advances grow faster than deposits, marginal funding can get more expensive.",
      "A lower credit cost can lift earnings even as net interest margin falls.",
    ],
    cash: "Follow deposit growth, liquidity and loan funding rather than treating corporate cash-flow measures as a bank’s cash conversion ratio.",
    advantage:
      "A diversified deposit franchise and lending portfolio can spread funding and borrower risk.",
    lessons: [
      "Compare loan and deposit growth with net interest margin.",
      "Separate improvement in credit cost from improvement in the core spread.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Net interest income",
        unit: "INR_CR",
        entries: [
          { label: "FY2025", value: 37214 },
          { label: "FY2026", value: 36659 },
        ],
        note: "Bank-reported 12-month interest spread after interest expense. Credit cost moved from 0.77% to 0.23% over the same periods.",
      },
    ],
  },
  BANKBARODA: {
    period: "2026-03-31",
    source: {
      title: "Bank of Baroda FY2026 financial results and press release",
      url: "https://nsearchives.nseindia.com/corporate/BANKBARODA_08052026163340_SEFINALQ4NEW.pdf#page=40",
    },
    thesis:
      "Bank of Baroda earns interest spreads and fees across domestic and international banking. Mix and geography affect the quality of an increase in advances.",
    customers:
      "Households and firms use domestic lending, savings and payments, while business clients also use international banking services.",
    revenue: [
      "The bank prices loans and investments above the cost of deposits and other funding. Fees and foreign exchange services add non-interest income.",
      "Domestic deposits and overseas liabilities have different currencies and funding costs. Consolidated growth can mask differences between them.",
    ],
    operations: [
      "Gather domestic and foreign funding",
      "Originate and service credit",
      "Earn spread and service income",
      "Provision for defaults and fund capital",
    ],
    flowDetails: [
      "Households and firms use domestic lending, savings and payments, while business clients also use international banking services.",
      "The bank prices loans and investments above the cost of deposits and other funding. Fees and foreign exchange services add non-interest income.",
      "Domestic deposits and overseas liabilities have different currencies and funding costs. Consolidated growth can mask differences between them.",
      "Funding stability and liquidity matter because the bank finances longer-tenor assets with liabilities that can mature sooner.",
    ],
    challenge: [
      "Deposits and advances can reprice at different speeds.",
      "Geography, borrower mix and currency translation can change reported growth without an equivalent change in domestic economics.",
    ],
    cash: "Funding stability and liquidity matter because the bank finances longer-tenor assets with liabilities that can mature sooner.",
    advantage:
      "Domestic distribution and overseas relationships can support trade finance and customer funding.",
    lessons: [
      "Compare domestic and international advances and spreads separately where disclosed.",
      "Read asset quality and credit cost beside fee and interest growth.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Net interest income",
        unit: "INR_CR",
        entries: [
          { label: "FY2025", value: 46518 },
          { label: "FY2026", value: 47682 },
        ],
        note: "Bank-level annual comparison from the earnings release. FY2026 non-interest income was ₹15,757 crore, reported separately.",
      },
    ],
  },
  CHOLAFIN: {
    period: "2026-03-31",
    source: {
      title:
        "Cholamandalam Investment and Finance Company Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_NBFC_INDAS_1662700_30042026104114_WEB.xml",
    },
    thesis:
      "Cholamandalam turns borrowing into secured and other retail lending. Vehicle finance is one engine, with loans against property and newer credit products adding different returns and risks.",
    customers:
      "Vehicle buyers, owner-drivers and smaller enterprises seek vehicle or property-backed credit. Other retail customers use consumer and business loans.",
    revenue: [
      "Interest on advances and fee income must cover external funding, servicing and credit losses.",
      "Vehicle finance depends on the health of transport cash flows and collateral recovery. Other portfolios should be examined separately by vintage and security.",
    ],
    operations: [
      "Source and underwrite a borrower",
      "Fund the loan",
      "Collect interest and repayments",
      "Recover delinquent accounts and refinance",
    ],
    flowDetails: [
      "Vehicle buyers, owner-drivers and smaller enterprises seek vehicle or property-backed credit. Other retail customers use consumer and business loans.",
      "Interest on advances and fee income must cover external funding, servicing and credit losses.",
      "Vehicle finance depends on the health of transport cash flows and collateral recovery. Other portfolios should be examined separately by vintage and security.",
      "Disbursements require funding upfront. Collections recycle cash and constrain how quickly new loans can be funded.",
    ],
    challenge: [
      "Borrowing costs can increase while earlier loans remain fixed or reprice slowly.",
      "Newer credit books may reach higher delinquency as they season. Collateral quality and collection capacity matter.",
    ],
    cash: "Disbursements require funding upfront. Collections recycle cash and constrain how quickly new loans can be funded.",
    advantage:
      "Field credit and collection networks can serve borrowers whose income and collateral need local verification.",
    lessons: [
      "Compare loan growth with spreads after credit costs, not yield alone.",
      "Read delinquency for new products separately from established vehicle books.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 revenue by reported segment",
        unit: "INR_CR",
        entries: [
          { label: "Vehicle Finance", value: 16511.03 },
          { label: "Loan against property", value: 5988.88 },
          { label: "Others", value: 4828.35 },
          { label: "Home Loans", value: 3240.91 },
          { label: "Unallocated", value: 969.56 },
        ],
        note: "Consolidated segment disclosure. Segment figures can differ from group revenue because of eliminations and presentation. The bars measure revenue, before segment expenses.",
      },
    ],
  },
  VBL: {
    period: "2025-12-31",
    source: {
      title:
        "Varun Beverages CY2025 annual report, consolidated profit and loss",
      url: "https://www.varunbeverages.com/Annual-Report-FY-2025.pdf#page=249",
    },
    supporting: {
      title: "Varun Beverages CY2025 operating and volume review",
      url: "https://www.varunbeverages.com/Annual-Report-FY-2025.pdf#page=163",
    },
    thesis:
      "Varun Beverages bottles and distributes drinks under franchise rights. It earns the wholesale beverage price less concentrate, packaging, production and distribution costs.",
    customers:
      "Retailers and wholesalers buy packaged drinks for resale. Consumers pay retailers, and the bottler earns its share through wholesale supply.",
    revenue: [
      "VBL buys concentrate and packages drinks under its franchise arrangements, then sells through its route network.",
      "Product and pack mix, refrigeration reach, selling territories and seasonal volume move the result.",
    ],
    operations: [
      "Plan concentrate and packaging purchases",
      "Bottle and chill stock",
      "Supply distributors and outlets",
      "Collect wholesale cash and reinvest",
    ],
    flowDetails: [
      "Retailers and wholesalers buy packaged drinks for resale. Consumers pay retailers, and the bottler earns its share through wholesale supply.",
      "VBL buys concentrate and packages drinks under its franchise arrangements, then sells through its route network.",
      "Product and pack mix, refrigeration reach, selling territories and seasonal volume move the result.",
      "Packaging and stocks are built ahead of warm-weather sales. Delivery density and distributor terms affect collection and cash efficiency.",
    ],
    challenge: [
      "Weather can change peak-season demand before packaging and plant costs adjust.",
      "Territory expansion adds plants and routes, so compare returns in new territories with established ones.",
    ],
    cash: "Packaging and stocks are built ahead of warm-weather sales. Delivery density and distributor terms affect collection and cash efficiency.",
    advantage:
      "A dense route network and access to branded concentrate can support frequent restocking and wider cold availability.",
    lessons: [
      "Separate case-volume growth from revenue per case and geographic mix.",
      "Read off-season utilisation when judging the returns on new bottling capacity.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Consolidated revenue from operations",
        unit: "INR_CR",
        entries: [
          { label: "CY2024", value: 20481.328 },
          { label: "CY2025", value: 22225.584 },
        ],
        note: "Audited gross revenue from operations, distinct from net revenue after excise duty. The company reports calendar years ending in December.",
      },
    ],
  },
  LAURUSLABS: {
    period: "2026-03-31",
    source: {
      title: "Laurus Labs Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1662719_30042026110618_WEB.xml",
    },
    thesis:
      "Laurus Labs earns from pharmaceutical ingredients, finished doses and contract development or manufacturing. Different projects move from development work to commercial volume at different rates.",
    customers:
      "Generic drug companies, government-linked buyers and innovator customers buy ingredients, formulated products and development or manufacturing services.",
    revenue: [
      "Ingredient and finished-dose orders earn product sales by shipment or tender schedule.",
      "Contract customers can pay for development and for later batches. Commercial demand and qualification determine recurring volume.",
    ],
    operations: [
      "Develop and qualify processes",
      "Reserve manufacturing capacity",
      "Deliver products or contracted batches",
      "Invoice and collect from customers",
    ],
    flowDetails: [
      "Generic drug companies, government-linked buyers and innovator customers buy ingredients, formulated products and development or manufacturing services.",
      "Ingredient and finished-dose orders earn product sales by shipment or tender schedule.",
      "Contract customers can pay for development and for later batches. Commercial demand and qualification determine recurring volume.",
      "Validated production requires material and inventory ahead of acceptance. New capacity deployment can reduce free cash generation during a growth period.",
    ],
    challenge: [
      "New production lines can carry depreciation and staffing before orders fill them.",
      "Tender prices, customer approvals and product concentration can compress returns on batches.",
    ],
    cash: "Validated production requires material and inventory ahead of acceptance. New capacity deployment can reduce free cash generation during a growth period.",
    advantage:
      "Process chemistry, regulatory approvals and validated plants can make a qualified supplier costly to replace.",
    lessons: [
      "Track product mix and capacity utilisation in addition to revenue.",
      "Treat a development milestone and repeat commercial supply as different earnings streams.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 operating revenue and selected costs",
        unit: "INR_CR",
        entries: [
          { label: "Revenue from operations", value: 6812.9 },
          { label: "Materials consumed", value: 2794.34 },
          { label: "Employee benefits expense", value: 895.45 },
          { label: "Other expenses", value: 1444.28 },
        ],
        note: "Consolidated annual results, with selected expense lines. The expense bars are a subset of costs and cannot be subtracted from sales to reproduce earnings.",
      },
    ],
  },
  GROWW: {
    period: "2026-03-31",
    source: {
      title:
        "Billionbrains Garage Ventures Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1655791_21042026113201_WEB.xml",
    },
    thesis:
      "Groww earns from activity on its investment platform, especially brokerage on eligible trades. Registered customers are a potential audience, while active funded accounts generate usable economics.",
    customers:
      "Self-directed retail clients use the app to invest or trade. The group also offers related financial products through operating subsidiaries.",
    revenue: [
      "Trading fees vary by product and activity, so exchange-market mix can move revenue even with stable active clients.",
      "Interest or other financial income and asset-management economics may add revenue on a different basis from brokerage.",
    ],
    operations: [
      "Acquire and verify a client",
      "Accept funded orders",
      "Route trades and apply fees",
      "Settle balances and collect charges",
    ],
    flowDetails: [
      "Self-directed retail clients use the app to invest or trade. The group also offers related financial products through operating subsidiaries.",
      "Trading fees vary by product and activity, so exchange-market mix can move revenue even with stable active clients.",
      "Interest or other financial income and asset-management economics may add revenue on a different basis from brokerage.",
      "Client funds and settlement balances are different from platform revenue. Track what the company earns per funded, active account.",
    ],
    challenge: [
      "Market inactivity and derivatives restrictions can reduce trading revenue even when account counts rise.",
      "Technology, compliance and platform reliability costs persist in quiet markets.",
    ],
    cash: "Client funds and settlement balances are different from platform revenue. Track what the company earns per funded, active account.",
    advantage:
      "A simple interface and broad entry-point distribution can acquire customers, but repeat engagement determines monetisation.",
    lessons: [
      "Distinguish funded, active and registered accounts.",
      "Track brokerage after product mix and exchange or regulatory changes.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 platform revenue and selected expenses",
        unit: "INR_CR",
        entries: [
          { label: "Revenue from operations", value: 4644.579 },
          { label: "Employee benefits expense", value: 590.833 },
          { label: "Other expenses", value: 1307.346 },
        ],
        note: "Consolidated annual results, with selected expense lines. The expense bars are a subset of costs and cannot be subtracted from sales to reproduce earnings.",
      },
    ],
  },
  JIOFIN: {
    period: "2026-03-31",
    source: {
      title:
        "Jio Financial Services Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_NBFC_INDAS_1653819_17042026105608_WEB.xml",
    },
    thesis:
      "Jio Financial combines a balance-sheet lending model with distribution and payment services. The sources of revenue today can differ from businesses still being built.",
    customers:
      "Retail and commercial borrowers, merchants and investors use lending, payments or financial products offered by group businesses and partners.",
    revenue: [
      "Loans generate interest and some fees. Balance-sheet investments and treasury income can contribute separately.",
      "Payments, distribution and asset management can earn service fees, but customer transaction value does not represent fees earned.",
    ],
    operations: [
      "Acquire borrowers and merchants",
      "Fund loans or route services",
      "Earn interest or platform fees",
      "Collect repayments and manage risk",
    ],
    flowDetails: [
      "Retail and commercial borrowers, merchants and investors use lending, payments or financial products offered by group businesses and partners.",
      "Loans generate interest and some fees. Balance-sheet investments and treasury income can contribute separately.",
      "Payments, distribution and asset management can earn service fees, but customer transaction value does not represent fees earned.",
      "Funding a loan draws cash upfront. Settlement balances and treasury investments must be distinguished from recurring fees and spread.",
    ],
    challenge: [
      "A new loan book has little loss history, so early yield should be read alongside seasoning and credit costs.",
      "Fee businesses need sustained usage and their earnings can be small relative to balance-sheet income.",
    ],
    cash: "Funding a loan draws cash upfront. Settlement balances and treasury investments must be distinguished from recurring fees and spread.",
    advantage:
      "Distribution reach can lower acquisition friction where customers return to use more than one product.",
    lessons: [
      "Split recurring operating revenue earned from lending and fees from yield earned on investments.",
      "Track credit performance by origination cohort as volumes rise.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 selected income components",
        unit: "INR_CR",
        entries: [
          { label: "Interest earned", value: 1901.87 },
          { label: "Fees and commission income", value: 597.01 },
          { label: "Dividend income", value: 268.97 },
        ],
        note: "Consolidated, selected components only. Interest earned can include income on investments and does not isolate Jio Financial’s lending spread.",
      },
    ],
  },
  TATACAP: {
    period: "2026-03-31",
    source: {
      title: "Tata Capital Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_NBFC_INDAS_1657921_23042026062014_WEB.xml",
    },
    thesis:
      "Tata Capital borrows and lends across retail and commercial markets. Its core return is the lending spread after servicing and losses, not the loan coupon by itself.",
    customers:
      "Individuals and smaller businesses use retail and housing credit. Companies also use commercial and working-capital finance.",
    revenue: [
      "Interest from loans is reduced by borrowing expense; service and origination fees can add income.",
      "Housing, unsecured loans and commercial credit have different duration, collateral and default behaviour.",
    ],
    operations: [
      "Raise diversified wholesale funds",
      "Originate retail and commercial loans",
      "Collect interest and principal",
      "Provide for losses and refinance debt",
    ],
    flowDetails: [
      "Individuals and smaller businesses use retail and housing credit. Companies also use commercial and working-capital finance.",
      "Interest from loans is reduced by borrowing expense; service and origination fees can add income.",
      "Housing, unsecured loans and commercial credit have different duration, collateral and default behaviour.",
      "Compare funding maturities, loan repayments and committed liquidity. Operating cash can reflect new originations rather than operating weakness.",
    ],
    challenge: [
      "Wholesale interest costs can rise ahead of portfolio yields.",
      "A loan-book mix shift can change yield, leverage and losses even if the headline ratio moves little.",
    ],
    cash: "Compare funding maturities, loan repayments and committed liquidity. Operating cash can reflect new originations rather than operating weakness.",
    advantage:
      "Multiple lending channels can use the same funding and servicing infrastructure, provided underwriting remains consistent.",
    lessons: [
      "Track spread after finance costs and risk charges.",
      "Review secured and unsecured portfolios separately as loan volumes grow.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 revenue by reported segment",
        unit: "INR_CR",
        entries: [
          { label: "Financing Activity", value: 30784.66 },
          { label: "Others", value: 633.85 },
          { label: "Investment Activity", value: 438.65 },
          { label: "Unallocated", value: 26.22 },
        ],
        note: "Consolidated segment disclosure. Segment figures can differ from group revenue because of eliminations and presentation. The bars measure revenue, before segment expenses.",
      },
    ],
  },
  VAML: {
    period: "2026-03-31",
    briefingThrough: "2026-09-30",
    source: {
      title: "Vedanta Aluminium Metal exchange filing through September 2026",
      url: "https://nsearchives.nseindia.com/corporate/ixbrl/INTEGRATED_FILING_INDAS_205610_28102026174233_iXBRL_WEB.html",
    },
    supporting: {
      title: "Vedanta Aluminium Metal initial post-demerger results",
      url: "https://nsearchives.nseindia.com/corporate/ixbrl/INTEGRATED_FILING_INDAS_180635_30072026170416_iXBRL_WEB.html",
    },
    thesis:
      "Vedanta Aluminium Metal earns from producing and selling aluminium and related products. The public entity and the parent’s historical aluminium segment need to be reconciled before using prior numbers.",
    customers:
      "Aluminium goes to industrial customers and downstream processors in sectors such as transport, power transmission and packaging.",
    revenue: [
      "Primary metal and higher-value products earn a realised aluminium price plus any applicable product premium.",
      "Smelting economics depend on alumina, power and operating efficiency. Product-level margins require disclosures at the right entity perimeter.",
    ],
    operations: [
      "Secure alumina and power",
      "Smelt and cast aluminium",
      "Sell metal and value-added output",
      "Collect from industrial customers",
    ],
    flowDetails: [
      "Aluminium goes to industrial customers and downstream processors in sectors such as transport, power transmission and packaging.",
      "Primary metal and higher-value products earn a realised aluminium price plus any applicable product premium.",
      "Smelting economics depend on alumina, power and operating efficiency. Product-level margins require disclosures at the right entity perimeter.",
      "Smelters have high fixed effort and capital costs. Inventory absorbs cash, while realised prices determine cash available for reinvestment.",
    ],
    challenge: [
      "Power, raw material and aluminium prices can move on different cycles.",
      "A demerger changes whose assets, liabilities and cash flows appear in historical comparisons.",
    ],
    cash: "Smelters have high fixed effort and capital costs. Inventory absorbs cash, while realised prices determine cash available for reinvestment.",
    advantage:
      "Vertical access to inputs can reduce supply interruptions and improve cost visibility where the assets actually sit in the same perimeter.",
    lessons: [
      "Compare realised price per tonne with cash cost per tonne.",
      "Check the demerger perimeter and avoid treating group segment numbers as the listed company’s standalone figures.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Operating revenue in the first two FY2027 quarters",
        unit: "INR_CR",
        entries: [
          { label: "June 2026 quarter", value: 21393 },
          { label: "September 2026 quarter", value: 22323.95 },
        ],
        note: "Consolidated, unaudited post-demerger quarterly results. June is half-year less September and is confirmed by the June filing. The scheme took effect on 1 May 2026; June is presented on the scheme accounting basis.",
      },
    ],
  },
  POWERINDIA: {
    period: "2026-03-31",
    source: {
      title:
        "Hitachi Energy India Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1672813_25052026102004_WEB.xml",
    },
    thesis:
      "Hitachi Energy India earns by supplying electricity transmission equipment and systems. Grid orders are a lead indicator, while factory capacity and customer acceptance determine delivery and revenue.",
    customers:
      "Utilities, renewable developers, industrial users and infrastructure contractors buy transformers, grid equipment and engineered systems.",
    revenue: [
      "Equipment can be sold on delivery, while larger grid projects earn as work proceeds or milestones are met under contract.",
      "Service and upgrades can extend the relationship beyond the original sale, with different order sizes and timing.",
    ],
    operations: [
      "Design equipment or bid systems",
      "Reserve components and plant slots",
      "Deliver and commission grid assets",
      "Invoice against acceptance terms",
    ],
    flowDetails: [
      "Utilities, renewable developers, industrial users and infrastructure contractors buy transformers, grid equipment and engineered systems.",
      "Equipment can be sold on delivery, while larger grid projects earn as work proceeds or milestones are met under contract.",
      "Service and upgrades can extend the relationship beyond the original sale, with different order sizes and timing.",
      "Advances can finance part of a project. Track inventory, contract assets and receivables against delivery and collections.",
    ],
    challenge: [
      "Long transformer lead times and build schedules can leave an order book growing faster than output.",
      "A delay at a customer site can defer commissioning and collections even when factory work is done.",
    ],
    cash: "Advances can finance part of a project. Track inventory, contract assets and receivables against delivery and collections.",
    advantage:
      "Qualified designs and installed systems give customers reasons to reuse a proven supplier, subject to price and capacity.",
    lessons: [
      "Follow the order book through manufacturing, commissioning and cash collection.",
      "Separate customer advances from sustainable operating margins.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 operating revenue and selected costs",
        unit: "INR_CR",
        entries: [
          { label: "Revenue from operations", value: 8147.71 },
          { label: "Materials consumed", value: 4618.48 },
          { label: "Employee benefits expense", value: 642.76 },
          { label: "Other expenses", value: 1679.78 },
        ],
        note: "Standalone annual results, with selected expense lines. The expense bars are a subset of costs and cannot be subtracted from sales to reproduce earnings.",
      },
    ],
  },
  ICICIAMC: {
    period: "2026-03-31",
    source: {
      title:
        "ICICI Prudential Asset Management Company Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_NBFC_INDAS_1650156_13042026065414_WEB.xml",
    },
    thesis:
      "ICICI Prudential AMC earns fees on assets it manages. The value and product mix of managed assets are more informative for earnings than fund subscriptions alone.",
    customers:
      "Retail and institutional investors use mutual funds, portfolio management and other investment products distributed through multiple channels.",
    revenue: [
      "Asset management fees accrue on eligible assets under management. Fee rates vary by strategy, wrapper and distribution terms.",
      "Equity-heavy market gains can raise the fee base without net inflows, while a shift to lower-fee products can blunt revenue growth.",
    ],
    operations: [
      "Attract investors through distribution",
      "Allocate subscriptions to mandates",
      "Manage assets and accrue fees",
      "Collect fees and pay distribution costs",
    ],
    flowDetails: [
      "Retail and institutional investors use mutual funds, portfolio management and other investment products distributed through multiple channels.",
      "Asset management fees accrue on eligible assets under management. Fee rates vary by strategy, wrapper and distribution terms.",
      "Equity-heavy market gains can raise the fee base without net inflows, while a shift to lower-fee products can blunt revenue growth.",
      "The fund owns investor contributions. The AMC receives the fees it earns and pays employees, technology and distribution expenses.",
    ],
    challenge: [
      "Market declines shrink average managed assets even without redemptions.",
      "Fee caps, direct-plan mix and competition affect retained fee yield.",
    ],
    cash: "The fund owns investor contributions. The AMC receives the fees it earns and pays employees, technology and distribution expenses.",
    advantage:
      "A broad network and investment track record can support inflows, though channel reach alone does not establish retention.",
    lessons: [
      "Compare net flows and market appreciation separately when analysing AUM growth.",
      "Read fee yield next to equity and passive product mix.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 operating revenue and selected costs",
        unit: "INR_CR",
        entries: [
          { label: "Revenue from operations", value: 5764.629 },
          { label: "Employee benefits expense", value: 637.638 },
          { label: "Other expenses", value: 413.929 },
        ],
        note: "Standalone annual results, with selected expense lines. The expense bars are a subset of costs and cannot be subtracted from sales to reproduce earnings.",
      },
    ],
  },
  APOLLOHOSP: {
    period: "2026-03-31",
    source: {
      title:
        "Apollo Hospitals Enterprise Ltd audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1670330_20052026101739_WEB.xml",
    },
    thesis:
      "Apollo Hospitals earns from hospital care, pharmacies and a growing network of related health services. A hospital bed, a pharmacy sale and a digital order have different margin and cash economics.",
    customers:
      "Patients, insurers and institutional payers pay for clinical treatment; retail and online customers buy medicines and related services.",
    revenue: [
      "Hospitals bill procedures, consultations and bed days. Occupancy and case complexity affect revenue per bed.",
      "Pharmacy and related segments earn merchandise margins or service revenue, and require separate analysis from inpatient care.",
    ],
    operations: [
      "Staff and equip clinics and hospitals",
      "Treat patients or fulfil prescriptions",
      "Bill patient, insurer or purchaser",
      "Collect and fund capacity",
    ],
    flowDetails: [
      "Patients, insurers and institutional payers pay for clinical treatment; retail and online customers buy medicines and related services.",
      "Hospitals bill procedures, consultations and bed days. Occupancy and case complexity affect revenue per bed.",
      "Pharmacy and related segments earn merchandise margins or service revenue, and require separate analysis from inpatient care.",
      "Hospital capex is upfront and reimbursement can lag; pharmacy stock and supplier terms affect working capital.",
    ],
    challenge: [
      "New facilities carry staffing and commissioning costs before occupancy matures.",
      "Insurer and other institutional payments may arrive after service, while pharmacy inventory ties up cash.",
    ],
    cash: "Hospital capex is upfront and reimbursement can lag; pharmacy stock and supplier terms affect working capital.",
    advantage:
      "Specialist referral networks and pharmacy reach can support repeat visits and sales, depending on clinical quality and service availability.",
    lessons: [
      "Track occupancy and revenue per occupied bed together.",
      "Compare hospital and pharmacy segment margins before extrapolating group sales to earnings.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 revenue by reported segment",
        unit: "INR_CR",
        entries: [
          { label: "Healthcare services", value: 12750.1 },
          { label: "Digital health & pharmacy distribution", value: 10808.1 },
          { label: "Retail health & diagnostics", value: 1865.3 },
          { label: "Others", value: 5.2 },
        ],
        note: "Consolidated segment disclosure. Segment figures can differ from group revenue because of eliminations and presentation. The bars measure revenue, before segment expenses.",
      },
    ],
  },
  SIEMENS: {
    period: "2026-03-31",
    source: {
      title:
        "Siemens Limited audited results filed with NSE, 18 months to March 2026",
      url: "https://nsearchives.nseindia.com/corporate/SIEMENS_26052026171014_Post_BM_Intimation_26_May_2026.pdf#page=18",
    },
    supporting: {
      title: "Siemens transition to an April–March financial year",
      url: "https://nsearchives.nseindia.com/corporate/SIEMENS57_14052026201100_Updates_-_Change_of_Financial_Year.pdf#page=1",
    },
    thesis:
      "Siemens India supplies industrial automation, electrification and rail systems. After separating the energy business, a continuing-operations comparison is needed to understand what the listed company now earns.",
    customers:
      "Manufacturers, infrastructure operators and railway customers buy drives, controls, electrification products and mobility systems.",
    revenue: [
      "Products normally earn delivery revenue, while larger engineered or rail projects bill according to contractual progress or milestones.",
      "Software, maintenance and spares support customers after installation. The business perimeter has changed around the energy demerger.",
    ],
    operations: [
      "Design a control system or bid project scope",
      "Manufacture or source components",
      "Deliver products and commission systems",
      "Collect retail or milestone billings",
    ],
    flowDetails: [
      "Manufacturers, infrastructure operators and railway customers buy drives, controls, electrification products and mobility systems.",
      "Products normally earn delivery revenue, while larger engineered or rail projects bill according to contractual progress or milestones.",
      "Software, maintenance and spares support customers after installation. The business perimeter has changed around the energy demerger.",
      "Factory spending and work in progress can precede progress billings. Receivables and advances describe who is financing each stage.",
    ],
    challenge: [
      "Backlog may convert slowly in rail and infrastructure projects.",
      "A reporting-period change or demerger can make unadjusted prior-year sales misleading.",
    ],
    cash: "Factory spending and work in progress can precede progress billings. Receivables and advances describe who is financing each stage.",
    advantage:
      "Installed automation and rail equipment can support services and retrofits, where the supplier maintains compatibility and meets tender economics.",
    lessons: [
      "Align period length and continuing operations before comparing sales.",
      "Check segment results and operating cash as order wins convert to deliveries.",
    ],
    figures: [
      {
        kind: "bars",
        title: "18 months to March 2026 revenue by reported segment",
        unit: "INR_CR",
        entries: [
          { label: "Smart Infrastructure", value: 14039.7 },
          { label: "Digital Industries", value: 5872.2 },
          { label: "Mobility", value: 4977.8 },
          { label: "Others", value: 278.4 },
        ],
        note: "18-month transition period from October 2024 to March 2026. Filed continuing-business segments shown. The energy demerger and longer year affect comparability.",
      },
    ],
  },
  ZYDUSLIFE: {
    period: "2026-03-31",
    source: {
      title:
        "Zydus Lifesciences Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1669485_19052026070304_WEB.xml",
    },
    thesis:
      "Zydus sells medicines across markets and product categories, including regulated generics and domestic formulations. A launch can temporarily raise profit if there are few competing suppliers.",
    customers:
      "Patients, pharmacies and health systems use medicines purchased through distributors, wholesalers and other institutional buyers.",
    revenue: [
      "Domestic branded formulations earn through prescription demand and distribution. Regulated-market products are sold through generic and specialty channels.",
      "Consumer wellness adds a separate revenue stream with retail pricing and input-cost drivers.",
    ],
    operations: [
      "Develop and approve products",
      "Manufacture under quality controls",
      "Ship through market-specific channels",
      "Collect net of channel adjustments",
    ],
    flowDetails: [
      "Patients, pharmacies and health systems use medicines purchased through distributors, wholesalers and other institutional buyers.",
      "Domestic branded formulations earn through prescription demand and distribution. Regulated-market products are sold through generic and specialty channels.",
      "Consumer wellness adds a separate revenue stream with retail pricing and input-cost drivers.",
      "Inventory and channel credit precede cash. Review gross-to-net adjustments and collections alongside reported launches.",
    ],
    challenge: [
      "A major generic launch can earn unusually high prices before competition arrives.",
      "Quality observations or delayed approvals can postpone shipments while research costs continue.",
    ],
    cash: "Inventory and channel credit precede cash. Review gross-to-net adjustments and collections alongside reported launches.",
    advantage:
      "A portfolio of approved products and manufacturing capabilities can diversify launch timing and channel exposure.",
    lessons: [
      "Isolate launch-driven profit from the repeatable base.",
      "Check geography, approvals and pricing before extrapolating a high-margin period.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 revenue by reported segment",
        unit: "INR_CR",
        entries: [
          { label: "Pharmaceuticals", value: 22412.1 },
          { label: "Consumer products", value: 3954.0 },
          { label: "Medical technologies", value: 782.3 },
        ],
        note: "Consolidated segment disclosure. Segment figures can differ from group revenue because of eliminations and presentation. The bars measure revenue, before segment expenses.",
      },
    ],
  },
  HDFCLIFE: {
    period: "2026-03-31",
    source: {
      title: "HDFC Life FY2026 integrated annual report, strategic report",
      url: "https://www.hdfclife.com/content/dam/hdfclifeinsurancecompany/about-us/pdf/investor-relations/financial-information/annual-reports/Integrated-Annual-Report-FY-2025-26.pdf?mboxDisable=1#page=94",
    },
    thesis:
      "HDFC Life sells contracts that collect premiums today and pay benefits over time. Premiums differ from the shareholder value produced by a policy.",
    customers:
      "Individuals buy protection, savings and annuity policies through banks, agents and digital channels. Employers also buy group cover.",
    revenue: [
      "The insurer earns through underwriting, investment economics and charges that differ by product. Claims, benefits, acquisition costs and reserve changes determine economics.",
      "Annualised premium equivalent measures new-business volume. Value of new business estimates the margin earned on newly written policies.",
    ],
    operations: [
      "Distribute and underwrite policies",
      "Collect first-year and renewal premiums",
      "Invest assets and maintain reserves",
      "Pay claims, surrender values and maturities",
    ],
    flowDetails: [
      "Individuals buy protection, savings and annuity policies through banks, agents and digital channels. Employers also buy group cover.",
      "The insurer earns through underwriting, investment economics and charges that differ by product. Claims, benefits, acquisition costs and reserve changes determine economics.",
      "Annualised premium equivalent measures new-business volume. Value of new business estimates the margin earned on newly written policies.",
      "Premiums can precede benefits by years. Solvency and policy liabilities constrain cash available to owners.",
    ],
    challenge: [
      "Higher sales of a low-margin product can raise premium volume but reduce margin on new business.",
      "Changes in surrender behaviour, distribution pricing and regulation can change lifetime value.",
    ],
    cash: "Premiums can precede benefits by years. Solvency and policy liabilities constrain cash available to owners.",
    advantage:
      "Distribution partnerships can attract customers, but persistency indicates whether early sales convert to durable policies.",
    lessons: [
      "Compare new business margin with premium growth and mix.",
      "Read renewals and persistency before using first-year sales to project earnings.",
    ],
    figures: [
      {
        kind: "bars",
        title: "New business margin",
        unit: "%",
        entries: [
          { label: "FY2025", value: 25.6 },
          { label: "FY2026", value: 24.2 },
        ],
        note: "Value of new business divided by overall annualised premium equivalent, rounded by the company. Annualised premium equivalent rose from ₹15,479 crore to ₹16,641 crore.",
      },
    ],
  },
  BAJAJHLDNG: {
    period: "2026-03-31",
    source: {
      title:
        "Bajaj Holdings & Investment Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_NBFC_INDAS_1664556_07052026063935_WEB.xml",
    },
    thesis:
      "Bajaj Holdings is an investment holding company. Share of associate profit, dividend cash and market changes measure different aspects of its economics.",
    customers:
      "The company owns shares and other investments. Its underlying operating companies have customers of their own.",
    revenue: [
      "Dividend, interest and investment income can arrive as cash. Equity-accounted profit from associates can increase reported earnings without an equivalent cash remittance.",
      "Portfolio sales and mark-to-market movements should be considered separately from recurring distributions.",
    ],
    operations: [
      "Hold stakes and financial investments",
      "Read investee operating results",
      "Recognise investment and associate income",
      "Collect distributions and allocate capital",
    ],
    flowDetails: [
      "The company owns shares and other investments. Its underlying operating companies have customers of their own.",
      "Dividend, interest and investment income can arrive as cash. Equity-accounted profit from associates can increase reported earnings without an equivalent cash remittance.",
      "Portfolio sales and mark-to-market movements should be considered separately from recurring distributions.",
      "Follow dividends received, investment transactions and holding-company expenses separately from associate profit.",
    ],
    challenge: [
      "A strong investee can retain cash and pay a small dividend. Concentration in major holdings ties outcomes to their performance.",
      "Market revaluations can move reported measures that do not fund distributions.",
    ],
    cash: "Follow dividends received, investment transactions and holding-company expenses separately from associate profit.",
    advantage:
      "Long-term holdings offer indirect exposure to operating franchises, with capital allocation controlled across ownership layers.",
    lessons: [
      "Reconcile share of profit with dividend cash received.",
      "Value underlying holdings and holding-company liabilities on a consistent basis.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 investment and associate income",
        unit: "INR_CR",
        entries: [
          { label: "Interest earned", value: 460.17 },
          { label: "Dividend income", value: 115.22 },
          {
            label: "Share of profit of associates and joint ventures",
            value: 7605.77,
          },
        ],
        note: "Consolidated results. Share of associate and joint venture profit is an accounting measure and differs from dividends in cash.",
      },
    ],
  },
  CGPOWER: {
    period: "2026-03-31",
    source: {
      title:
        "CG Power and Industrial Solutions Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1668195_16052026013719_WEB.xml",
    },
    thesis:
      "CG Power sells electrical equipment used by utilities, factories and railways. Power systems and industrial products face different customer cycles and bidding economics.",
    customers:
      "Utilities and infrastructure firms buy power transformers and switchgear. Industry and rail customers buy motors, traction and other equipment.",
    revenue: [
      "Products generate sales on delivery, while engineered packages may include testing or commissioning tied to contract terms.",
      "Rail and other industrial orders have their own approval, manufacturing and collection schedules. New ventures should be assessed separately from the electrical equipment business.",
    ],
    operations: [
      "Bid for industrial or utility orders",
      "Source inputs and build equipment",
      "Test and deliver against specifications",
      "Collect and fund the next order",
    ],
    flowDetails: [
      "Utilities and infrastructure firms buy power transformers and switchgear. Industry and rail customers buy motors, traction and other equipment.",
      "Products generate sales on delivery, while engineered packages may include testing or commissioning tied to contract terms.",
      "Rail and other industrial orders have their own approval, manufacturing and collection schedules. New ventures should be assessed separately from the electrical equipment business.",
      "Made-to-order equipment ties up inventory until testing and dispatch. Longer customer terms can delay cash beyond revenue recognition.",
    ],
    challenge: [
      "Copper and electrical steel costs can change after orders are priced.",
      "Factory capacity and customer testing can bottleneck delivery. New business investments may consume cash before revenue.",
    ],
    cash: "Made-to-order equipment ties up inventory until testing and dispatch. Longer customer terms can delay cash beyond revenue recognition.",
    advantage:
      "Approved plant and product designs can support repeat utility and industrial demand, subject to price and lead time.",
    lessons: [
      "Compare power and industrial segment margins rather than extrapolating group growth.",
      "Read order wins alongside customer advances, factory loads and collections.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 revenue by reported segment",
        unit: "INR_CR",
        entries: [
          { label: "Industrial Systems", value: 6747.04 },
          { label: "Power Systems", value: 5138.18 },
          { label: "Semiconductors", value: 502.77 },
          { label: "Others", value: 34.24 },
        ],
        note: "Consolidated segment disclosure. Segment figures can differ from group revenue because of eliminations and presentation. The bars measure revenue, before segment expenses.",
      },
    ],
  },
  BPCL: {
    period: "2026-03-31",
    source: {
      title:
        "Bharat Petroleum Corporation Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1669458_19052026064545_WEB.xml",
    },
    thesis:
      "BPCL earns by refining crude and selling fuels. Refinery margins and retail marketing margins can move in opposite directions if pump prices do not fully follow crude or product prices.",
    customers:
      "Retail motorists buy petrol and diesel through dealers. Airlines, businesses and households buy aviation fuel, industrial fuels or LPG.",
    revenue: [
      "Refining converts crude and other feedstocks into saleable products. The spread depends on product prices, crude costs and the refinery’s product mix.",
      "Marketing earns a margin on fuel sold through owned and dealer channels. LPG compensation or pricing can change what this margin means.",
    ],
    operations: [
      "Procure crude or products",
      "Refine and transport fuels",
      "Sell through outlets and bulk contracts",
      "Collect and replenish stock",
    ],
    flowDetails: [
      "Retail motorists buy petrol and diesel through dealers. Airlines, businesses and households buy aviation fuel, industrial fuels or LPG.",
      "Refining converts crude and other feedstocks into saleable products. The spread depends on product prices, crude costs and the refinery’s product mix.",
      "Marketing earns a margin on fuel sold through owned and dealer channels. LPG compensation or pricing can change what this margin means.",
      "Crude cargoes and fuel stocks use cash ahead of retail receipts. Funding cost rises if inventory prices or volumes increase.",
    ],
    challenge: [
      "Retail price changes may lag higher crude prices, even when some refinery spreads improve.",
      "Inventory profits or losses can obscure the margin earned on current sales.",
    ],
    cash: "Crude cargoes and fuel stocks use cash ahead of retail receipts. Funding cost rises if inventory prices or volumes increase.",
    advantage:
      "Refinery capacity and outlet coverage let the company serve retail and bulk markets with a shared supply network.",
    lessons: [
      "Read refining and marketing spreads separately.",
      "Distinguish inventory revaluation and pricing compensation from recurring operating margins.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 revenue by reported segment",
        unit: "INR_CR",
        entries: [
          { label: "Downstream Petroleum", value: 522668.25 },
          { label: "Exploration & Production of Hydrocarbons", value: 152.16 },
        ],
        note: "Consolidated segment disclosure. Segment figures can differ from group revenue because of eliminations and presentation. The bars measure revenue, before segment expenses.",
      },
    ],
  },
  INDHOTEL: {
    period: "2026-03-31",
    source: {
      title:
        "The Indian Hotels Company Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1665706_11052026080331_WEB.xml",
    },
    thesis:
      "Indian Hotels makes money from rooms, food and events at owned or leased hotels and earns management fees at some properties it operates for others.",
    customers:
      "Leisure and corporate travellers buy rooms. Wedding parties, business organisers and diners buy events and food services. Property owners can contract for hotel management.",
    revenue: [
      "Owned hotels earn room and ancillary revenue and bear property operating costs. Managed properties generally earn fees reflecting contract terms instead of booking the owner’s full room sales.",
      "Room yield depends on both occupancy and average room rate. Event demand affects the revenue mix and expense profile.",
    ],
    operations: [
      "Market hotels and take bookings",
      "Staff properties and deliver stays or events",
      "Bill guests and collect fees",
      "Fund upkeep, rent and new additions",
    ],
    flowDetails: [
      "Leisure and corporate travellers buy rooms. Wedding parties, business organisers and diners buy events and food services. Property owners can contract for hotel management.",
      "Owned hotels earn room and ancillary revenue and bear property operating costs. Managed properties generally earn fees reflecting contract terms instead of booking the owner’s full room sales.",
      "Room yield depends on both occupancy and average room rate. Event demand affects the revenue mix and expense profile.",
      "Guest deposits and direct card payments can arrive before or on checkout; corporate and intermediary balances may take longer.",
    ],
    challenge: [
      "New owned hotels carry fixed costs before occupancy matures.",
      "Managed properties produce a different revenue profile and risk.",
    ],
    cash: "Guest deposits and direct card payments can arrive before or on checkout; corporate and intermediary balances may take longer.",
    advantage:
      "Brands, loyalty and distribution can attract repeat guests and help hotel owners choose the company as a manager.",
    lessons: [
      "Compare room rate and occupancy on the same hotel base.",
      "Distinguish fully consolidated hotel sales from fee income when judging network growth.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 revenue by reported segment",
        unit: "INR_CR",
        entries: [
          { label: "Hotel Services", value: 8486.63 },
          { label: "Air and Institutional Catering", value: 1210.12 },
        ],
        note: "Consolidated segment disclosure. Segment figures can differ from group revenue because of eliminations and presentation. The bars measure revenue, before segment expenses.",
      },
    ],
  },
  LENSKART: {
    period: "2026-03-31",
    source: {
      title:
        "Lenskart Solutions Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1670068_20052026061503_WEB.xml",
    },
    thesis:
      "Lenskart earns by selling eyewear through stores and online. Eye exams help convert demand, but the sale of frames, lenses and related products drives retail economics.",
    customers:
      "Customers buy prescription glasses, lenses, sunglasses and related products through stores or digital channels.",
    revenue: [
      "Retail tickets combine frames, lenses, coatings and upgrades. Store sales and online orders have different fulfilment and customer-acquisition costs.",
      "International operations add geographic exposure and can involve different price points and store maturity.",
    ],
    operations: [
      "Fit and measure the customer",
      "Match frame and lens choices",
      "Manufacture or fulfil prescription order",
      "Deliver and collect customer payments",
    ],
    flowDetails: [
      "Customers buy prescription glasses, lenses, sunglasses and related products through stores or digital channels.",
      "Retail tickets combine frames, lenses, coatings and upgrades. Store sales and online orders have different fulfilment and customer-acquisition costs.",
      "International operations add geographic exposure and can involve different price points and store maturity.",
      "Customers may pay at order, while frames, lenses and lease obligations are financed before those sales.",
    ],
    challenge: [
      "Rapid store openings increase rent, staff and inventory ahead of mature demand.",
      "Product returns, remakes and discounting can reduce the effective margin of a higher ticket.",
    ],
    cash: "Customers may pay at order, while frames, lenses and lease obligations are financed before those sales.",
    advantage:
      "Production integration and physical fitting can shorten delivery or lower errors when store execution is consistent.",
    lessons: [
      "Compare mature-store sales and gross margin after promotions.",
      "Track geography and store-opening costs when interpreting group revenue growth.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 revenue by reported segment",
        unit: "INR_CR",
        entries: [
          { label: "India", value: 5260.081 },
          { label: "International", value: 3606.022 },
        ],
        note: "Consolidated segment disclosure. Segment figures can differ from group revenue because of eliminations and presentation. The bars measure revenue, before segment expenses.",
      },
    ],
  },
  LTIM: {
    period: "2026-03-31",
    source: {
      title: "LTM FY2026 annual report, consolidated financial performance",
      url: "https://www.ltm.com/uploads/investors/2026/05/integrated-annual-report-fy26.pdf#page=99",
    },
    thesis:
      "LTM, formerly LTIMindtree, earns by delivering IT consulting, implementation and managed services. Contract structure determines whether automation savings improve its own margin or lower the customer’s bill.",
    customers:
      "Large enterprises buy cloud, data, application and operational services delivered by project teams and recurring support contracts.",
    revenue: [
      "Time-and-materials work bills contracted capacity. Fixed-price work earns the difference between the fee and costs incurred to deliver agreed scope.",
      "Recurring managed services extend the customer relationship. Multi-year order value must be read through contract starts and revenue schedules.",
    ],
    operations: [
      "Sign scope and pricing",
      "Staff and deliver projects",
      "Approve effort or milestones",
      "Invoice and collect",
    ],
    flowDetails: [
      "Large enterprises buy cloud, data, application and operational services delivered by project teams and recurring support contracts.",
      "Time-and-materials work bills contracted capacity. Fixed-price work earns the difference between the fee and costs incurred to deliver agreed scope.",
      "Recurring managed services extend the customer relationship. Multi-year order value must be read through contract starts and revenue schedules.",
      "Delivery costs and payroll precede customer milestones. Read unbilled effort and receivable days with margin.",
    ],
    challenge: [
      "Delayed decisions postpone project starts while available delivery staff still cost money.",
      "Productivity savings under AI and automation can improve fixed-price margins but reduce billable hours on other contracts.",
    ],
    cash: "Delivery costs and payroll precede customer milestones. Read unbilled effort and receivable days with margin.",
    advantage:
      "Embedded knowledge of customer systems and distributed delivery can support renewals and expand work across functions.",
    lessons: [
      "Compare utilisation and pricing before attributing margin changes to technology.",
      "Track contract awards into starts, billing and collection.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Consolidated revenue from operations",
        unit: "INR_CR",
        entries: [
          { label: "FY2025", value: 38008.1 },
          { label: "FY2026", value: 42307.6 },
        ],
        note: "Reported rupee revenue. The company’s annual report puts FY2026 constant-currency growth at 5.3%, versus 11.3% in rupees.",
      },
    ],
  },
  NESTLEIND: {
    period: "2026-03-31",
    source: {
      title: "Nestle India Ltd audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1656726_21042026073243_WEB.xml",
    },
    thesis:
      "Nestlé India sells packaged food through distribution. Purchase frequency, pack sizes and retailer shelf reach determine whether higher prices translate into durable growth.",
    customers:
      "Households purchase prepared dishes, milk and nutrition products, confectionery and beverages from physical and online retailers.",
    revenue: [
      "The company earns wholesale sales after trade terms. Revenue changes can come from units sold, pack mix and price changes.",
      "The cost of milk, coffee or cocoa can affect profitability even when the retail price is unchanged.",
    ],
    operations: [
      "Source food inputs",
      "Manufacture and pack branded products",
      "Supply retail and distributor channels",
      "Collect distributor receivables",
    ],
    flowDetails: [
      "Households purchase prepared dishes, milk and nutrition products, confectionery and beverages from physical and online retailers.",
      "The company earns wholesale sales after trade terms. Revenue changes can come from units sold, pack mix and price changes.",
      "The cost of milk, coffee or cocoa can affect profitability even when the retail price is unchanged.",
      "Inventory must be positioned across the network before sell-through. Distributor credit and supplier terms affect cash conversion.",
    ],
    challenge: [
      "Input inflation can force a price or pack-size change that affects purchased volumes.",
      "Quality and consistent availability matter particularly for nutrition products and brands bought frequently.",
    ],
    cash: "Inventory must be positioned across the network before sell-through. Distributor credit and supplier terms affect cash conversion.",
    advantage:
      "Brands and frequent distribution support repeat purchases, but price and quality still drive which pack customers choose.",
    lessons: [
      "Distinguish price growth from unit growth and mix.",
      "Compare exact period lengths where the fiscal calendar changed and read margins after commodity movements.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 operating revenue and selected costs",
        unit: "INR_CR",
        entries: [
          { label: "Revenue from operations", value: 23154.6 },
          { label: "Materials consumed", value: 9814.04 },
          { label: "Employee benefits expense", value: 2165.81 },
          { label: "Other expenses", value: 5341.44 },
        ],
        note: "Consolidated annual results, with selected expense lines. The expense bars are a subset of costs and cannot be subtracted from sales to reproduce earnings.",
      },
    ],
  },
  MARICO: {
    period: "2026-03-31",
    source: {
      title: "Marico Ltd audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1663926_05052026110618_WEB.xml",
    },
    thesis:
      "Marico sells repeat-purchase consumer products. Core oils help drive volume, while foods, personal care and overseas markets change mix and margin.",
    customers:
      "Households buy coconut and edible oils, hair-care and other branded staples through traditional and modern channels.",
    revenue: [
      "Sales are booked through channels at wholesale prices, after promotional terms. Branded pack pricing and per-pack volumes both affect revenue.",
      "India and international sales face different input, currency and consumer conditions. Emerging categories should be read separately from mature oils.",
    ],
    operations: [
      "Source copra and other ingredients",
      "Manufacture and package products",
      "Restock distributor and retail channels",
      "Collect and reinvest in brands",
    ],
    flowDetails: [
      "Households buy coconut and edible oils, hair-care and other branded staples through traditional and modern channels.",
      "Sales are booked through channels at wholesale prices, after promotional terms. Branded pack pricing and per-pack volumes both affect revenue.",
      "India and international sales face different input, currency and consumer conditions. Emerging categories should be read separately from mature oils.",
      "Input inventory and distribution credit tie up cash. Faster replenishment and supplier terms can release some of it.",
    ],
    challenge: [
      "Copra inflation can reduce margin until price increases reach the shelf, and those increases can change volume.",
      "International currency and demand shifts can make group sales diverge from India growth.",
    ],
    cash: "Input inventory and distribution credit tie up cash. Faster replenishment and supplier terms can release some of it.",
    advantage:
      "Trust in familiar brands and high distribution frequency can defend shelf presence when consumers are price-sensitive.",
    lessons: [
      "Read India volume alongside price growth and copra trends.",
      "Separate currency, expansion into new categories and core volume when interpreting group sales.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 revenue by reported segment",
        unit: "INR_CR",
        entries: [
          { label: "India", value: 10348.0 },
          { label: "International", value: 3263.0 },
        ],
        note: "Consolidated segment disclosure. Segment figures can differ from group revenue because of eliminations and presentation. The bars measure revenue, before segment expenses.",
      },
    ],
  },
  LODHA: {
    period: "2026-03-31",
    source: {
      title: "Lodha Developers Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1658756_24042026093612_WEB.xml",
    },
    thesis:
      "Lodha develops and sells property. Bookings show customer commitments, collections show cash received, and accounting revenue follows separate recognition rules.",
    customers:
      "Homebuyers buy residences and investors or businesses can purchase or lease other real estate products.",
    revenue: [
      "A project monetises land, approvals, construction and marketing through sale or contracted use of property.",
      "Pre-sales can occur before recognised revenue. Construction expense and land terms shape project cash margins.",
    ],
    operations: [
      "Secure land or a joint development",
      "Launch and take customer bookings",
      "Build and collect instalments",
      "Recognise revenue on qualifying transfers",
    ],
    flowDetails: [
      "Homebuyers buy residences and investors or businesses can purchase or lease other real estate products.",
      "A project monetises land, approvals, construction and marketing through sale or contracted use of property.",
      "Pre-sales can occur before recognised revenue. Construction expense and land terms shape project cash margins.",
      "Compare cash collections with construction and land outflows, debt service and advances rather than reading profit as cash received.",
    ],
    challenge: [
      "Approval or construction delays can defer installments and handover. Higher mortgage rates can slow bookings.",
      "Purchasing land outright uses different capital from sharing project economics with a landowner.",
    ],
    cash: "Compare cash collections with construction and land outflows, debt service and advances rather than reading profit as cash received.",
    advantage:
      "A repeatable approval and development pipeline can support launch cadence, while local pricing and land discipline determine returns.",
    lessons: [
      "Follow the booking-to-collection-to-handover sequence.",
      "Compare project return on capital and delivery velocity, not bookings alone.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 operating revenue and selected costs",
        unit: "INR_CR",
        entries: [
          { label: "Revenue from operations", value: 16676.2 },
          { label: "Materials consumed", value: 9796.4 },
          { label: "Employee benefits expense", value: 658.7 },
          { label: "Other expenses", value: 1300.2 },
        ],
        note: "Consolidated annual results, with selected expense lines. The expense bars are a subset of costs and cannot be subtracted from sales to reproduce earnings.",
      },
    ],
  },
  CIPLA: {
    period: "2026-03-31",
    source: {
      title: "Cipla Ltd audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1666727_13052026085507_WEB.xml",
    },
    thesis:
      "Cipla earns from branded and generic medicines. Respiratory capabilities matter because devices, formulations and regulatory approval can make launches harder to replace, but competition still sets prices.",
    customers:
      "Distributors and wholesalers sell to pharmacies, prescribers, hospitals and institutional buyers in India and export markets.",
    revenue: [
      "Branded medicines earn through local prescription demand and distribution. Generic sales earn after channel discounts and rebates in each market.",
      "Complex medicines can be more durable than commodity generics, but launch timing and exclusivity can distort a period.",
    ],
    operations: [
      "Develop formulations and get approvals",
      "Manufacture under quality standards",
      "Supply wholesalers and institutions",
      "Collect after commercial deductions",
    ],
    flowDetails: [
      "Distributors and wholesalers sell to pharmacies, prescribers, hospitals and institutional buyers in India and export markets.",
      "Branded medicines earn through local prescription demand and distribution. Generic sales earn after channel discounts and rebates in each market.",
      "Complex medicines can be more durable than commodity generics, but launch timing and exclusivity can distort a period.",
      "Production and distribution credit precede collection. Monitor inventory and deductions as product launches scale.",
    ],
    challenge: [
      "US generic launches can face pricing pressure as competing approvals arrive.",
      "Regulatory inspections can delay a shipment or approval, leaving capacity or inventory waiting.",
    ],
    cash: "Production and distribution credit precede collection. Monitor inventory and deductions as product launches scale.",
    advantage:
      "Validated respiratory technology and regulatory know-how can support sales where device and drug delivery are linked.",
    lessons: [
      "Track sales across geographies and mature versus newly launched products.",
      "Read respiratory portfolio developments alongside concentration and gross-to-net terms.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 operating revenue and selected costs",
        unit: "INR_CR",
        entries: [
          { label: "Revenue from operations", value: 28162.59 },
          { label: "Materials consumed", value: 5841.62 },
          { label: "Employee benefits expense", value: 5366.33 },
          { label: "Other expenses", value: 7364.25 },
        ],
        note: "Consolidated annual results, with selected expense lines. The expense bars are a subset of costs and cannot be subtracted from sales to reproduce earnings.",
      },
    ],
  },
  GAIL: {
    period: "2026-03-31",
    source: {
      title: "GAIL (India) Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1670853_21052026072228_WEB.xml",
    },
    thesis:
      "GAIL earns as both gas transporter and gas marketer, and sells products such as petrochemicals. Transport tariffs and commodity spreads are different earnings engines.",
    customers:
      "Gas producers, power and industrial customers, city-gas distributors and polymer buyers use GAIL products or network services.",
    revenue: [
      "Transmission generates tariff-based revenue on pipeline usage. Marketing earns the spread between procured gas and its contracted sale.",
      "Petrochemical and other products add manufacturing revenue with their own feedstock and utilisation economics.",
    ],
    operations: [
      "Secure gas or pipeline capacity",
      "Transport or transform feedstock",
      "Bill tariff or commodity deliveries",
      "Collect and fund the network",
    ],
    flowDetails: [
      "Gas producers, power and industrial customers, city-gas distributors and polymer buyers use GAIL products or network services.",
      "Transmission generates tariff-based revenue on pipeline usage. Marketing earns the spread between procured gas and its contracted sale.",
      "Petrochemical and other products add manufacturing revenue with their own feedstock and utilisation economics.",
      "Gas purchase and sales terms determine timing; long-lived network projects require capex ahead of tariff receipts.",
    ],
    challenge: [
      "Gas supply interruptions and shifts in contracted prices can reduce marketing spreads.",
      "A network can have capacity available before shippers generate matching volumes. Polymer margins depend on inputs and selling prices.",
    ],
    cash: "Gas purchase and sales terms determine timing; long-lived network projects require capex ahead of tariff receipts.",
    advantage:
      "A pipeline network and contracted supply routes help reach industrial and urban buyers where capacity can be utilised.",
    lessons: [
      "Compare segment profit and volumes before interpreting reported gas sales.",
      "Remove the effect of intersegment transactions when reconciling gross segment and consolidated revenue.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 revenue by reported segment",
        unit: "INR_CR",
        entries: [
          { label: "Natural Gas Transmission/Marketing", value: 155918.52 },
          { label: "Petrochemicals", value: 7574.42 },
          { label: "City Gas", value: 7401.37 },
          { label: "LPG and Liquid Hydrocarbons", value: 4293.33 },
          { label: "Other Segment", value: 1238.21 },
          { label: "LPG Transmission", value: 916.18 },
          { label: "Unallocated", value: 0.54 },
        ],
        note: "Consolidated segment disclosure. Segment figures can differ from group revenue because of eliminations and presentation. The bars measure revenue, before segment expenses.",
      },
    ],
  },
  ENRIN: {
    period: "2026-09-30",
    source: {
      title: "Siemens Energy India audited results to 30 September 2026",
      url: "https://www.siemens-energy-india.com/pdf/Board_Meeting_Outcome_25.11.2026.pdf#page=5",
    },
    thesis:
      "Siemens Energy India earns from power-generation equipment and services and electricity-grid technology. It uses a September fiscal year and is separate from post-demerger Siemens Ltd.",
    customers:
      "Utilities, grid operators and industrial power users buy turbines, services and transmission equipment such as transformers and systems.",
    revenue: [
      "Equipment and engineered projects earn as performance obligations are met. Generation services and spares cover maintenance after installation.",
      "Grid and generation groups respond differently to shifts in orders, factory throughput and customer outage schedules.",
    ],
    operations: [
      "Engineer equipment or bid grid work",
      "Source components and assemble",
      "Deliver, test or service equipment",
      "Bill and collect on contract terms",
    ],
    flowDetails: [
      "Utilities, grid operators and industrial power users buy turbines, services and transmission equipment such as transformers and systems.",
      "Equipment and engineered projects earn as performance obligations are met. Generation services and spares cover maintenance after installation.",
      "Grid and generation groups respond differently to shifts in orders, factory throughput and customer outage schedules.",
      "Customer advances can arrive before work, while inventories and contract assets can tie up cash until milestones.",
    ],
    challenge: [
      "Lead times for grid components can delay recognition and payment.",
      "Project overruns and shutdown scheduling can separate headline orders from near-term cash, especially at fixed prices.",
    ],
    cash: "Customer advances can arrive before work, while inventories and contract assets can tie up cash until milestones.",
    advantage:
      "Installed generating equipment supports repeat service work, and tested grid designs help qualify bids.",
    lessons: [
      "Use the September annual report and correct entity perimeter.",
      "Compare grid and generation profitability, then trace the backlog into collections.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Standalone revenue from operations",
        unit: "INR_CR",
        entries: [
          { label: "Year to Sep 2025", value: 7826.7 },
          { label: "Year to Sep 2026", value: 10243.2 },
        ],
        note: "Both periods end in September. Figures converted from rupees in millions to crore.",
      },
    ],
  },
  MEESHO: {
    period: "2026-03-31",
    source: {
      title: "Meesho FY2026 annual report, directors’ review",
      url: "https://nsearchives.nseindia.in/annual_reports/AR_31078_MEESHO_2025_2026_A_8578643_02092026133711.pdf#page=21",
    },
    thesis:
      "Meesho runs a marketplace and facilitates shipping. The economic question is what it earns per completed order after delivery, returns and acquisition costs.",
    customers:
      "Small merchants use the platform to reach value-conscious shoppers; buyers pay for goods delivered through the platform’s fulfilment arrangements.",
    revenue: [
      "Marketplace services such as fulfilment, seller tools and advertising contribute when used. Total value of goods ordered is distinct from platform revenue.",
      "Order density and package handling affect logistics economics. Cancellations or returns can reduce commercial value and add cost.",
    ],
    operations: [
      "Onboard merchants and list inventory",
      "Accept a customer order",
      "Fulfil or process returns",
      "Settle seller and service balances",
    ],
    flowDetails: [
      "Small merchants use the platform to reach value-conscious shoppers; buyers pay for goods delivered through the platform’s fulfilment arrangements.",
      "Marketplace services such as fulfilment, seller tools and advertising contribute when used. Total value of goods ordered is distinct from platform revenue.",
      "Order density and package handling affect logistics economics. Cancellations or returns can reduce commercial value and add cost.",
      "Customer and seller settlement balances pass through the platform. Compare logistics outflows and working capital with retained service revenue.",
    ],
    challenge: [
      "Low-priced orders can carry small revenue relative to delivery costs.",
      "Returns, cash-on-delivery and failed delivery can change contribution even when gross order growth is strong.",
    ],
    cash: "Customer and seller settlement balances pass through the platform. Compare logistics outflows and working capital with retained service revenue.",
    advantage:
      "A broad seller catalog and route density can reduce customer acquisition and fulfilment costs when order quality holds up.",
    lessons: [
      "Use completed orders and revenue per order as separate measures.",
      "Track returns, failed deliveries and logistics cost per order.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Consolidated revenue from operations",
        unit: "INR_CR",
        entries: [
          { label: "FY2025", value: 9389.903 },
          { label: "FY2026", value: 12626.348 },
        ],
        note: "The issuer links the increase to higher orders and seller-service adoption. Its adjusted marketplace EBITDA loss widened over the same period.",
      },
    ],
  },
  IDEA: {
    period: "2026-03-31",
    source: {
      title: "Vodafone Idea Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1668376_16052026065808_WEB.xml",
    },
    thesis:
      "Vodafone Idea earns from mobile plans and enterprise connectivity. More revenue from each customer helps, but network and spectrum obligations still require cash regardless of subscriber growth.",
    customers:
      "Retail mobile subscribers pay for voice and data plans. Businesses pay for connectivity and related services.",
    revenue: [
      "Tariffs, paid subscriber counts, plan tier and service mix determine mobile revenue. Prepaid and postpaid accounts pay at different times.",
      "Enterprise connections provide another revenue source. Reported gains or provision movements should be separated from service revenue.",
    ],
    operations: [
      "Fund spectrum and network sites",
      "Activate a customer plan",
      "Deliver usage and collect charges",
      "Pay operating and financing obligations",
    ],
    flowDetails: [
      "Retail mobile subscribers pay for voice and data plans. Businesses pay for connectivity and related services.",
      "Tariffs, paid subscriber counts, plan tier and service mix determine mobile revenue. Prepaid and postpaid accounts pay at different times.",
      "Enterprise connections provide another revenue source. Reported gains or provision movements should be separated from service revenue.",
      "Prepaid recharges can bring earlier cash than enterprise billing, but debt service and investment still draw cash at scheduled dates.",
    ],
    challenge: [
      "Subscriber losses can offset higher plan prices. Network investment may be necessary before it improves retention.",
      "Spectrum and other regulatory obligations constrain the cash available for upgrades.",
    ],
    cash: "Prepaid recharges can bring earlier cash than enterprise billing, but debt service and investment still draw cash at scheduled dates.",
    advantage:
      "Network coverage and customer channels are assets when quality and investment keep usage from migrating to other operators.",
    lessons: [
      "Read average revenue per user together with active subscribers.",
      "Check operating cash against network capex, spectrum payments and lease commitments.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 revenue and major accounting costs",
        unit: "INR_CR",
        entries: [
          { label: "Revenue from operations", value: 44873.0 },
          { label: "Depreciation and amortisation", value: 22108.0 },
          { label: "Finance costs", value: 21495.0 },
        ],
        note: "Consolidated annual results, with selected expense lines. The expense bars are a subset of costs and cannot be subtracted from sales to reproduce earnings.",
      },
    ],
  },
  LGEINDIA: {
    period: "2026-03-31",
    source: {
      title:
        "LG Electronics India Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1670935_21052026082108_WEB.xml",
    },
    thesis:
      "LG Electronics India sells appliances and consumer electronics, earning a different mix from home appliances and home entertainment. The business pays to build inventory before seasonal demand.",
    customers:
      "Households buy appliances and televisions through retailers and dealers, while institutional and export customers buy through other channels.",
    revenue: [
      "Product revenue depends on volume, feature mix and net wholesale prices after promotions. Appliances and entertainment have distinct replacement and demand cycles.",
      "Installation, warranties and service affect economics even when they attract customers to a device sale.",
    ],
    operations: [
      "Source components and build products",
      "Allocate inventory to sales channels",
      "Sell, install and support appliances",
      "Collect through dealers and distributors",
    ],
    flowDetails: [
      "Households buy appliances and televisions through retailers and dealers, while institutional and export customers buy through other channels.",
      "Product revenue depends on volume, feature mix and net wholesale prices after promotions. Appliances and entertainment have distinct replacement and demand cycles.",
      "Installation, warranties and service affect economics even when they attract customers to a device sale.",
      "Production, inventory and distributor credit precede collection; warranty and service costs can continue after the original sale.",
    ],
    challenge: [
      "Warm weather can affect air-conditioner demand and leave stock to clear later.",
      "Competition and promotions can compress margins despite higher volumes. Currency and imported component costs can add pressure.",
    ],
    cash: "Production, inventory and distributor credit precede collection; warranty and service costs can continue after the original sale.",
    advantage:
      "Brand distribution, domestic production and service reach can support premium products and availability.",
    lessons: [
      "Compare segment margins instead of extrapolating television or appliance sales to the entire business.",
      "Follow inventories by season with dealer sell-through and promotions.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 revenue by reported segment",
        unit: "INR_CR",
        entries: [
          {
            label: "(a) Segment – Home appliances and air solution division",
            value: 18160.464,
          },
          {
            label: "(b) Segment – Home entertainment division",
            value: 6444.448,
          },
        ],
        note: "Standalone segment disclosure. Segment figures can differ from group revenue because of eliminations and presentation. The bars measure revenue, before segment expenses.",
      },
    ],
  },
  INDIANB: {
    period: "2026-03-31",
    source: {
      title: "Indian Bank FY2026 operating results and bank profile",
      url: "https://indianbank.bank.in/departments/banks-profile/",
    },
    supporting: {
      title: "Indian Bank audited standalone FY2026 results",
      url: "https://indianbank.bank.in/documents/d/guest/result_q4_fy26-1#page=1",
    },
    thesis:
      "Indian Bank earns a spread on advances and investments funded by deposits, with fees and recoveries adding a second source of income.",
    customers:
      "Retail borrowers, farmers, small businesses and corporates use the bank for credit and deposit services.",
    revenue: [
      "Interest income less the cost of deposits and borrowings produces net interest income. Fees and other income do not always follow loan growth.",
      "The mix between retail, agriculture, MSME and corporate advances affects yields, collateral and credit cost.",
    ],
    operations: [
      "Build deposit funding",
      "Underwrite and disburse advances",
      "Earn interest and fee income",
      "Provide for losses and retain capital",
    ],
    flowDetails: [
      "Retail borrowers, farmers, small businesses and corporates use the bank for credit and deposit services.",
      "Interest income less the cost of deposits and borrowings produces net interest income. Fees and other income do not always follow loan growth.",
      "The mix between retail, agriculture, MSME and corporate advances affects yields, collateral and credit cost.",
      "Deposit composition and liquidity help finance repayments and new advances. Treat asset quality and credit losses as operating metrics.",
    ],
    challenge: [
      "When greater loan growth needs expensive deposits, higher interest income may come with a narrower spread.",
      "Recoveries and provisions can improve published profitability without a matching increase in underlying credit demand.",
    ],
    cash: "Deposit composition and liquidity help finance repayments and new advances. Treat asset quality and credit losses as operating metrics.",
    advantage:
      "Branch distribution can source smaller deposits and credit relationships that are harder to serve centrally.",
    lessons: [
      "Compare interest margins and low-cost deposit mix across periods.",
      "Read fresh defaults alongside profit when credit costs fall.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Net interest income",
        unit: "INR_CR",
        entries: [
          { label: "FY2025", value: 25176 },
          { label: "FY2026", value: 26915 },
        ],
        note: "Annual bank-level spread in the issuer’s performance summary. Gross NPA ratio moved from 3.09% to 1.98%.",
      },
    ],
  },
  CUMMINSIND: {
    period: "2026-03-31",
    source: {
      title: "Cummins India Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1674519_27052026092425_WEB.xml",
    },
    thesis:
      "Cummins India sells engines, power-generation systems and support. An engine sale can create a longer stream of parts and service demand tied to usage.",
    customers:
      "Industrial plants, infrastructure users, equipment manufacturers and facilities serving critical loads buy power products or use repairs and spares.",
    revenue: [
      "Domestic and export equipment buyers pay for engines and power systems. Product mix and the end-market determine price and volume.",
      "Distribution earns from replacement and service. Intersegment figures can include supplies from the manufacturing business, so reconcile eliminations before adding them.",
    ],
    operations: [
      "Win and configure equipment orders",
      "Assemble or source units and parts",
      "Deliver systems and support users",
      "Collect and replenish service stock",
    ],
    flowDetails: [
      "Industrial plants, infrastructure users, equipment manufacturers and facilities serving critical loads buy power products or use repairs and spares.",
      "Domestic and export equipment buyers pay for engines and power systems. Product mix and the end-market determine price and volume.",
      "Distribution earns from replacement and service. Intersegment figures can include supplies from the manufacturing business, so reconcile eliminations before adding them.",
      "Inventory and receivables rise ahead of part availability and delivery. Service parts have their own replenishment cycle.",
    ],
    challenge: [
      "Emissions rules and customer specifications can require engineering changes and shift demand to different models.",
      "Large power-generation demand can fluctuate by end market. Export and domestic lead times can diverge.",
    ],
    cash: "Inventory and receivables rise ahead of part availability and delivery. Service parts have their own replenishment cycle.",
    advantage:
      "A service network and installed engine base support uptime and can sustain parts demand after new equipment orders fade.",
    lessons: [
      "Read engine demand separately from the installed-base service business.",
      "Compare domestic and export mix and demand before attributing margin changes to pricing.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 operating revenue and selected costs",
        unit: "INR_CR",
        entries: [
          { label: "Revenue from operations", value: 12143.19 },
          { label: "Materials consumed", value: 6964.48 },
          { label: "Employee benefits expense", value: 794.68 },
          { label: "Other expenses", value: 1085.09 },
        ],
        note: "Consolidated annual results, with selected expense lines. The expense bars are a subset of costs and cannot be subtracted from sales to reproduce earnings.",
      },
    ],
  },
  BRITANNIA: {
    period: "2026-03-31",
    source: {
      title: "Britannia Industries Ltd audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1664749_07052026113812_WEB.xml",
    },
    thesis:
      "Britannia earns when consumers repeatedly buy packaged baked goods and related products. Volume per outlet, product mix and net pricing determine how higher commodity costs are recovered.",
    customers:
      "Consumers buy biscuits, bakery and adjacent products from retailers and online channels. Distributors and retail chains buy from the company for resale.",
    revenue: [
      "Packaged product sales earn net wholesale prices. Pricing can change through pack-weight adjustments, promotions or premium products.",
      "Dairy and adjacent categories have different materials, cold-chain needs and shelf lives from biscuits.",
    ],
    operations: [
      "Source ingredients and packaging",
      "Bake and pack products",
      "Restock grocery and other outlets",
      "Collect from sales channels",
    ],
    flowDetails: [
      "Consumers buy biscuits, bakery and adjacent products from retailers and online channels. Distributors and retail chains buy from the company for resale.",
      "Packaged product sales earn net wholesale prices. Pricing can change through pack-weight adjustments, promotions or premium products.",
      "Dairy and adjacent categories have different materials, cold-chain needs and shelf lives from biscuits.",
      "Inventory turns and frequent replenishment can limit cash tied up, but distributors still need sufficient credit and stock.",
    ],
    challenge: [
      "Flour, dairy, sugar and fats can move before retail pricing adjusts.",
      "Higher prices or smaller packs can affect repeat rates. Managing losses from stale or broken product supports margin.",
    ],
    cash: "Inventory turns and frequent replenishment can limit cash tied up, but distributors still need sufficient credit and stock.",
    advantage:
      "Broad, frequent retail distribution keeps affordable packs available. Trusted brands can support premium lines alongside mass products.",
    lessons: [
      "Separate pack mix and price from units sold.",
      "Read gross margin alongside raw-material costs and distribution activity.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 operating revenue and selected costs",
        unit: "INR_CR",
        entries: [
          { label: "Revenue from operations", value: 19151.59 },
          { label: "Materials consumed", value: 10350.02 },
          { label: "Employee benefits expense", value: 823.8 },
          { label: "Other expenses", value: 3650.48 },
        ],
        note: "Consolidated annual results, with selected expense lines. The expense bars are a subset of costs and cannot be subtracted from sales to reproduce earnings.",
      },
    ],
  },
  DRREDDY: {
    period: "2026-03-31",
    source: {
      title:
        "Dr. Reddy’s Laboratories Ltd audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1666026_12052026053708_WEB.xml",
    },
    thesis:
      "Dr. Reddy’s earns from generic medicines, pharmaceutical ingredients and related products. Profit can move faster than revenue when a major generic faces more competitors.",
    customers:
      "Wholesalers, pharmacies and institutions buy finished medicines. Other drug companies purchase ingredients and services.",
    revenue: [
      "Generic medicines are sold through domestic and foreign distribution. In regulated markets, launch timing and competition can change net prices quickly.",
      "Ingredients and services earn on different manufacturing and supply contracts. Gross segment totals may include intersegment sales.",
    ],
    operations: [
      "Develop and gain product approval",
      "Manufacture drugs and ingredients",
      "Deliver to buyers in each market",
      "Collect net of rebates or credits",
    ],
    flowDetails: [
      "Wholesalers, pharmacies and institutions buy finished medicines. Other drug companies purchase ingredients and services.",
      "Generic medicines are sold through domestic and foreign distribution. In regulated markets, launch timing and competition can change net prices quickly.",
      "Ingredients and services earn on different manufacturing and supply contracts. Gross segment totals may include intersegment sales.",
      "Inventory is manufactured before shipping. Returns, rebates and credit terms can affect the timing and value of reported sales reaching cash.",
    ],
    challenge: [
      "High-margin launches can decline as competitors get approval.",
      "Plant compliance and product quality can limit supply or delay new approvals.",
    ],
    cash: "Inventory is manufactured before shipping. Returns, rebates and credit terms can affect the timing and value of reported sales reaching cash.",
    advantage:
      "Product development, filings and manufacturing approvals support entry into markets, but they do not guarantee a durable individual generic price.",
    lessons: [
      "Strip out key launch effects before forecasting the base.",
      "Compare segment margins, elimination and geography when interpreting the mix.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 revenue by reported segment",
        unit: "INR_CR",
        entries: [
          { label: "a) Global Generics", value: 29946.0 },
          {
            label: "b) Pharmaceutical Services and Active Ingredients",
            value: 4267.2,
          },
          { label: "c) Others", value: 214.0 },
        ],
        note: "Consolidated segment disclosure. Segment figures can differ from group revenue because of eliminations and presentation. The bars measure revenue, before segment expenses.",
      },
    ],
  },
  MANKIND: {
    period: "2026-03-31",
    source: {
      title: "Mankind Pharma Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1669687_19052026112354_WEB.xml",
    },
    thesis:
      "Mankind Pharma earns from prescription formulations sold through domestic channels and consumer healthcare products sold at retail. Newer operations change the comparability of past sales.",
    customers:
      "Doctors prescribe, while pharmacies, wholesalers and other healthcare channels purchase medicines. Consumer products reach customers through retail outlets.",
    revenue: [
      "Prescription formulations earn through distribution, helped by coverage across therapies and geographies.",
      "Consumer healthcare adds branded retail sales. Acquired operations may add higher-value products but also financing or integration costs.",
    ],
    operations: [
      "Develop or source products",
      "Build prescriber and retail distribution",
      "Supply wholesalers and pharmacies",
      "Collect and service the expanded portfolio",
    ],
    flowDetails: [
      "Doctors prescribe, while pharmacies, wholesalers and other healthcare channels purchase medicines. Consumer products reach customers through retail outlets.",
      "Prescription formulations earn through distribution, helped by coverage across therapies and geographies.",
      "Consumer healthcare adds branded retail sales. Acquired operations may add higher-value products but also financing or integration costs.",
      "New products require production inventory and promotion ahead of collection. Acquisition financing can add cash obligations separate from the trading cycle.",
    ],
    challenge: [
      "Acquisition integration can alter costs, mix and financial comparability.",
      "Competitive intensity and price rules constrain returns in some therapies despite rising unit demand.",
    ],
    cash: "New products require production inventory and promotion ahead of collection. Acquisition financing can add cash obligations separate from the trading cycle.",
    advantage:
      "Doctor and pharmacy coverage supports repeat prescriptions when medicines remain available and affordable.",
    lessons: [
      "Compare organic domestic growth with acquisitions and integration effects.",
      "Track contribution from specialty and consumer sales separately from established formulations.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 operating revenue and selected costs",
        unit: "INR_CR",
        entries: [
          { label: "Revenue from operations", value: 14277.64 },
          { label: "Materials consumed", value: 2288.03 },
          { label: "Employee benefits expense", value: 3183.9 },
          { label: "Other expenses", value: 3424.21 },
        ],
        note: "Consolidated annual results, with selected expense lines. The expense bars are a subset of costs and cannot be subtracted from sales to reproduce earnings.",
      },
    ],
  },
  HDFCAMC: {
    period: "2026-03-31",
    source: {
      title:
        "HDFC Asset Management Company Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_NBFC_INDAS_1652195_16042026034906_WEB.xml",
    },
    thesis:
      "HDFC AMC earns management fees as a function of assets managed and realised fee yield. An increase in assets from rising markets is different from gaining new investors’ money.",
    customers:
      "Individual and institutional customers invest through mutual funds and other managed investment products.",
    revenue: [
      "Funds pay management fees within expense and scheme rules. Average assets, active versus passive products and channel mix determine fee yield.",
      "Other financial income can affect profit independently of the management fees earned.",
    ],
    operations: [
      "Source investor subscriptions",
      "Allocate to managed funds",
      "Accrue fees against managed assets",
      "Collect fees and pay distribution or staff",
    ],
    flowDetails: [
      "Individual and institutional customers invest through mutual funds and other managed investment products.",
      "Funds pay management fees within expense and scheme rules. Average assets, active versus passive products and channel mix determine fee yield.",
      "Other financial income can affect profit independently of the management fees earned.",
      "Fund subscriptions belong to investors. The management company collects fees and pays distribution and operating expenses.",
    ],
    challenge: [
      "Market declines shrink average assets. Pricing pressure or a passive shift can reduce fee yield even when units held rise.",
      "Dependence on any one distributor or investment segment can affect subscription and redemption patterns.",
    ],
    cash: "Fund subscriptions belong to investors. The management company collects fees and pays distribution and operating expenses.",
    advantage:
      "A broad adviser and distribution network can attract recurring contributions, while investment outcomes help retention.",
    lessons: [
      "Decompose growth into market moves, net subscriptions and product mix.",
      "Read fee yield and operating income separately from investment income.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 operating revenue and selected costs",
        unit: "INR_CR",
        entries: [
          { label: "Revenue from operations", value: 4122.16 },
          { label: "Employee benefits expense", value: 482.13 },
          { label: "Other expenses", value: 336.54 },
        ],
        note: "Consolidated annual results, with selected expense lines. The expense bars are a subset of costs and cannot be subtracted from sales to reproduce earnings.",
      },
    ],
  },
  TRENT: {
    period: "2026-03-31",
    source: {
      title: "Trent Ltd audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1657412_22042026080159_WEB.xml",
    },
    thesis:
      "Trent sells fashion and lifestyle merchandise through retail formats such as Westside and Zudio. Store growth adds space, but returns depend on inventory turnover and sell-through.",
    customers:
      "Shoppers buy apparel and related products through stores and other channels. Different formats target different price points and shopping missions.",
    revenue: [
      "Owned-brand merchandise generates the spread between net sales and sourcing costs. Store economics also depend on rent, staffing and markdowns.",
      "New stores add revenue as they mature. Compare mature like-for-like sales before attributing group growth to stronger existing demand.",
    ],
    operations: [
      "Design and source ranges",
      "Allocate inventory by format and store",
      "Sell at full price or mark down",
      "Collect sales and refresh stock",
    ],
    flowDetails: [
      "Shoppers buy apparel and related products through stores and other channels. Different formats target different price points and shopping missions.",
      "Owned-brand merchandise generates the spread between net sales and sourcing costs. Store economics also depend on rent, staffing and markdowns.",
      "New stores add revenue as they mature. Compare mature like-for-like sales before attributing group growth to stronger existing demand.",
      "Most customer receipts arrive around the point of sale. Supply orders and leases create commitments ahead of that sale.",
    ],
    challenge: [
      "Fast expansion can move inventory and staffing costs ahead of mature sales.",
      "Fashion misses create markdowns and slow stock rotation, affecting profit and useful cash.",
    ],
    cash: "Most customer receipts arrive around the point of sale. Supply orders and leases create commitments ahead of that sale.",
    advantage:
      "Owned brands and replenishment control can support attractive prices and quick adaptation when stores provide timely demand signals.",
    lessons: [
      "Compare same-store growth with revenue from new selling space.",
      "Track inventory turns, markdowns and rent when judging the economics of a format.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 operating revenue and selected costs",
        unit: "INR_CR",
        entries: [
          { label: "Revenue from operations", value: 20074.21 },
          { label: "Employee benefits expense", value: 1355.49 },
          { label: "Other expenses", value: 3780.62 },
          { label: "Depreciation and amortisation", value: 1361.19 },
        ],
        note: "Consolidated annual results, with selected expense lines. The expense bars are a subset of costs and cannot be subtracted from sales to reproduce earnings.",
      },
    ],
  },
  CANBK: {
    period: "2026-03-31",
    source: {
      title:
        "Canara Bank exchange disclosure of CARE Ratings’ December 2026 rationale",
      url: "https://www.canarabank.bank.in/documents/d/guest/lettertonsebse041226#page=4",
    },
    supporting: {
      title: "Canara Bank FY2026 investor presentation",
      url: "https://www.canarabank.bank.in/documents/d/guest/investors-presentation-mar-26",
    },
    thesis:
      "Canara Bank earns net interest income funded by deposits, then adds fees and absorbs provisions. Faster loan growth helps only if the spread and loss assumptions hold.",
    customers:
      "Households, farms, MSMEs and corporate clients use the bank for deposits, loans and transactions.",
    revenue: [
      "The interest spread compares returns on advances and investments with the cost of deposits and other funding.",
      "Non-interest income can include fees, recoveries and treasury effects. Their contribution has a different relationship to lending growth.",
    ],
    operations: [
      "Gather and price deposits",
      "Originate and monitor advances",
      "Earn spread and fee income",
      "Provision for credit and retain capital",
    ],
    flowDetails: [
      "Households, farms, MSMEs and corporate clients use the bank for deposits, loans and transactions.",
      "The interest spread compares returns on advances and investments with the cost of deposits and other funding.",
      "Non-interest income can include fees, recoveries and treasury effects. Their contribution has a different relationship to lending growth.",
      "Deposit tenor and liquidity determine how much lending the bank can fund without paying up for replacement funding.",
    ],
    challenge: [
      "Demand for deposits can raise the marginal funding rate and compress net interest margin.",
      "Sector concentration and shifts in borrower mix may change credit losses after loan growth has already been booked.",
    ],
    cash: "Deposit tenor and liquidity determine how much lending the bank can fund without paying up for replacement funding.",
    advantage:
      "Branch reach can originate loans and collect deposits from a wide customer base, provided underwriting and service are consistent.",
    lessons: [
      "Pair loan growth with margins and deposit costs.",
      "Separate credit recoveries and treasury effects from core earnings when comparing years.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Interest expense",
        unit: "INR_CR",
        entries: [
          { label: "FY2025", value: 82683 },
          { label: "FY2026", value: 89156 },
        ],
        note: "Interest expense rose 7.8% while net interest income rose about 0.4% to ₹37,210 crore on the basis used in this disclosure.",
      },
    ],
  },
  JINDALSTEL: {
    period: "2026-03-31",
    source: {
      title: "JINDAL STEEL LIMITED audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1662893_01052026085639_WEB.xml",
    },
    thesis:
      "Jindal Steel earns from selling steel products. The value created per tonne depends on the product realised price less ore, coal, power and conversion costs.",
    customers:
      "Infrastructure contractors, manufacturers and distributors buy steel products including rails, plates and structural products.",
    revenue: [
      "Revenue reflects saleable tonnes, product mix and domestic or export prices. Integrated operations can influence material cost and utilisation.",
      "Expansion can provide more saleable tonnes, while newly commissioned facilities may first add depreciation, staffing and fuel costs.",
    ],
    operations: [
      "Secure ore, fuel and power",
      "Make and roll steel",
      "Sell products to industrial buyers",
      "Collect and fund inventory or expansion",
    ],
    flowDetails: [
      "Infrastructure contractors, manufacturers and distributors buy steel products including rails, plates and structural products.",
      "Revenue reflects saleable tonnes, product mix and domestic or export prices. Integrated operations can influence material cost and utilisation.",
      "Expansion can provide more saleable tonnes, while newly commissioned facilities may first add depreciation, staffing and fuel costs.",
      "Raw materials and finished stocks absorb cash. Compare operating cash with expansion spend and debt obligations.",
    ],
    challenge: [
      "Steel prices can fall faster than raw-material and energy costs, narrowing the spread per tonne.",
      "Large capital projects can leave capacity and debt growing before profitable production reaches design output.",
    ],
    cash: "Raw materials and finished stocks absorb cash. Compare operating cash with expansion spend and debt obligations.",
    advantage:
      "Integrated production and specialised steel products can improve costs and diversify customers when plant loads are healthy.",
    lessons: [
      "Follow realised price and conversion cost per tonne, not aggregate sales alone.",
      "Check ramp-up, capex and debt together before assuming volume growth increases free cash.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 operating revenue and selected costs",
        unit: "INR_CR",
        entries: [
          { label: "Revenue from operations", value: 53224.92 },
          { label: "Materials consumed", value: 24592.75 },
          { label: "Employee benefits expense", value: 1250.85 },
          { label: "Other expenses", value: 16819.73 },
        ],
        note: "Consolidated annual results, with selected expense lines. The expense bars are a subset of costs and cannot be subtracted from sales to reproduce earnings.",
      },
    ],
  },
  POLYCAB: {
    period: "2026-03-31",
    source: {
      title: "Polycab India Ltd audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_INDAS_1664066_06052026044749_WEB.xml",
    },
    thesis:
      "Polycab earns mainly by selling wires and cables. Copper and aluminium can lift reported turnover through price pass-through even if physical shipment volumes change little.",
    customers:
      "Power and construction projects, industrial buyers and households buy cables and electrical products, often through dealers or contractors.",
    revenue: [
      "Wires and cables earn a spread over conductor, insulation and conversion costs. Wholesale prices can change as metal prices move.",
      "Consumer electrical goods and project work have different inventory, margin and collection economics from cable sales.",
    ],
    operations: [
      "Buy conductors and insulating materials",
      "Manufacture and test cable products",
      "Dispatch to distributors and projects",
      "Collect dealer or project receivables",
    ],
    flowDetails: [
      "Power and construction projects, industrial buyers and households buy cables and electrical products, often through dealers or contractors.",
      "Wires and cables earn a spread over conductor, insulation and conversion costs. Wholesale prices can change as metal prices move.",
      "Consumer electrical goods and project work have different inventory, margin and collection economics from cable sales.",
      "Watch inventory and customer credit as metal costs rise, even where contractual pass-through preserves unit margin.",
    ],
    challenge: [
      "Input price changes can move sales and expose inventory acquired at earlier prices.",
      "Project receivables can turn slower than trade distribution. Consumer electrical products face their own competition and costs.",
    ],
    cash: "Watch inventory and customer credit as metal costs rise, even where contractual pass-through preserves unit margin.",
    advantage:
      "Availability across product sizes and tested cables supports fast supply to contractors and trade buyers.",
    lessons: [
      "Compare volume growth and margin alongside metal price movements.",
      "Reconcile segment sales to group figures, including eliminations and presentation differences.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 revenue by reported segment",
        unit: "INR_CR",
        entries: [
          { label: "Wires and Cables", value: 25534.418 },
          { label: "FMEG", value: 2069.328 },
          { label: "EPC", value: 1666.496 },
        ],
        note: "Consolidated segment disclosure. Segment figures can differ from group revenue because of eliminations and presentation. The bars measure revenue, before segment expenses.",
      },
    ],
  },
  ABCAPITAL: {
    period: "2026-03-31",
    source: {
      title:
        "Aditya Birla Capital Limited audited results filed with NSE, FY2026",
      url: "https://nsearchives.nseindia.in/corporate/xbrl/INTEGRATED_FILING_NBFC_INDAS_1663409_04052026072406_WEB.xml",
    },
    thesis:
      "Aditya Birla Capital earns from several financial models under one group. Loan spreads, insurance economics and asset-management fees cannot be evaluated with one sales or margin measure.",
    customers:
      "Individuals and businesses buy loans, insurance, savings and investment products, sometimes through partner channels or financial advisers.",
    revenue: [
      "Lending earns interest and fees relative to funding and losses. Insurance earns through underwriting and long-term product economics.",
      "Asset management earns fees on managed assets. Investments and intercompany flows can affect how the segments reconcile to group revenue.",
    ],
    operations: [
      "Acquire financial customers",
      "Underwrite loans or issue policies and mandates",
      "Earn spreads, fees and insurance income",
      "Meet claims, funding and capital needs",
    ],
    flowDetails: [
      "Individuals and businesses buy loans, insurance, savings and investment products, sometimes through partner channels or financial advisers.",
      "Lending earns interest and fees relative to funding and losses. Insurance earns through underwriting and long-term product economics.",
      "Asset management earns fees on managed assets. Investments and intercompany flows can affect how the segments reconcile to group revenue.",
      "Track funding and liquidity at lenders, solvency at insurers, and cash fee earnings at the AMC. These are separate operating indicators.",
    ],
    challenge: [
      "Funding costs and credit losses affect lending as scale grows.",
      "Insurance product mix and distribution costs change the value of sales. Fee yields vary with asset mix and markets.",
    ],
    cash: "Track funding and liquidity at lenders, solvency at insurers, and cash fee earnings at the AMC. These are separate operating indicators.",
    advantage:
      "Multiple products can serve the same customer base and lower acquisition friction when products fit customer needs.",
    lessons: [
      "Analyse lending spreads after credit costs separately from insurance new business margins.",
      "Distinguish asset-management fee income from investment assets belonging to customers.",
    ],
    figures: [
      {
        kind: "bars",
        title: "FY2026 revenue by reported segment",
        unit: "INR_CR",
        entries: [
          { label: "Life Insurance", value: 23974.11 },
          { label: "Lending (Excluding Housing Finance)", value: 17148.52 },
          { label: "Health Insurance", value: 6437.04 },
          { label: "Housing Finance", value: 4065.57 },
          { label: "Asset Management", value: 2056.16 },
          { label: "Stock and Securities Broking", value: 468.59 },
          { label: "Other Financial Services", value: 193.89 },
        ],
        note: "Consolidated segment disclosure. Segment figures can differ from group revenue because of eliminations and presentation. The bars measure revenue, before segment expenses.",
      },
    ],
  },
};
