import type { CaseStudyContent, CaseStudyMetric } from "./caseStudyTypes.js";

const annual = {
  title: "ABB India 2025 annual report · notes 2, 24, 42 and 45",
  url: "https://nsearchives.nseindia.com/corporate/ABB_09042026184315_AnnualReportABBIndia2025.pdf",
};
const annualResults = {
  title: "ABB India CY2025 results and management commentary",
  url: "https://new.abb.com/news/detail/133592/order-growth-accelerates-supported-by-broad-based-sector-demand-in-q4",
};
const quarterly = {
  title: "ABB India September 2026 results · segment disclosures and note 2",
  url: "https://new.abb.com/docs/librariesprovider19/default-document-library/reg33quartelryresultsq32026signed.pdf#page=4",
};
const quarterlyRelease = {
  title: "ABB India Q3 2026 · management commentary and order backlog",
  url: "https://new.abb.com/docs/librariesprovider19/default-document-library/pressreleaseq32026signed.pdf#page=2",
};

const productSales = [
  {
    label: "Switchgear",
    value: 5404.94,
    detail:
      "Equipment that switches, protects and isolates electrical circuits",
  },
  {
    label: "Electronic controls and drive units",
    value: 2732.01,
    detail: "Controls that regulate motor speed, power or machinery",
  },
  { label: "Other product sales", value: 2176.24 },
  { label: "Motors and other machines", value: 2100.7 },
  {
    label: "Engineering and other service sales",
    value: 651.43,
    detail: "Includes erection and commissioning",
  },
  {
    label: "Other operating revenue",
    value: 137.41,
    detail: "Includes development services, scrap and miscellaneous revenue",
  },
];
const revenueTiming = [
  {
    label: "At a point in time",
    value: 11119.32,
    detail:
      "When control transfers, typically on dispatch or delivery under contract terms",
  },
  {
    label: "Over time",
    value: 1946.2,
    detail: "Includes qualifying fixed-price projects and services",
  },
];
const segmentSales = [
  {
    label: "Electrification",
    value: 5295.62,
    detail:
      "Switchgear, power distribution and protection for data centres, utilities, buildings and industry",
  },
  {
    label: "Motion",
    value: 3764.93,
    detail:
      "Motors, drives and related service for plants, equipment makers and infrastructure",
  },
  {
    label: "Automation",
    value: 1529.71,
    detail:
      "Control systems, instrumentation, engineering and service for process plants",
  },
  { label: "Other segments", value: 8.36 },
];

export function addAbbResearch(
  content: CaseStudyContent,
  basis: CaseStudyMetric["accountingBasis"],
) {
  const block = content.blocks;
  const backlog: CaseStudyMetric = {
    label: "Continuing-business backlog",
    value: 12927,
    unit: "INR_CR",
    asOfDate: "2026-09-30",
    fiscalBasis: "QTR",
    accountingBasis: basis,
    source: "ABB India Q3 CY2026 results",
  };
  content.briefingThrough = "2026-09-30";
  block.coreThesis = {
    ...block.coreThesis,
    title: "ABB India’s business in brief",
    summary:
      "ABB India earns most of its revenue by selling equipment that distributes electricity, drives machinery and automates plants. It also earns engineering and plant-service fees. In 2026, Electrification and Motion accounted for about 85% of continuing segment sales through September.",
    bullets: [
      "Look at the listed Indian company. ABB India sold its Robotics business on 1 March 2026 and reports it as discontinued. The CY2025 product figures below are the original audited figures and include Robotics.",
      "ABB India records sales when equipment is delivered or applicable project obligations are met. It may bill and collect at a different time.",
    ],
    metrics: [backlog],
    sources: [quarterly, annual],
  };
  block.valueChain = {
    ...block.valueChain,
    title: "How ABB India makes money",
    summary:
      "Factories, utilities, data centres and infrastructure operators buy equipment, integrated systems and service work. The upfront sale is the largest source of revenue. Commissioning, repairs, spares and upgrades offer further sales over the life of that equipment.",
    bullets: [
      "Equipment sales. Customers pay for products such as switchgear, drives and motors. ABB recognises product revenue as control passes under the contract terms.",
      "Engineered projects. A plant can contract ABB for engineering, manufacture, installation and commissioning of a combined system. ABB recognises revenue on qualifying fixed-price work as costs incurred indicate progress against estimated total cost. Billing follows agreed terms, often milestones.",
      "Service work. Engineering, commissioning and lifecycle work bring in additional sales. ABB reports ₹651.43 crore as CY2025 service sales. The filings do not quantify recurring service revenue or the service share in continuing operations after the Robotics sale.",
    ],
    figures: [
      {
        kind: "bars",
        title: "What customers paid for in CY2025",
        unit: "INR_CR",
        entries: productSales,
        note: "Audited revenue from operations of ₹13,202.73 crore, including Robotics. Product sales accounted for 94.0% and separately reported service sales for 4.9%.",
      },
      {
        kind: "bars",
        title: "Where the continuing business earns revenue",
        unit: "INR_CR",
        entries: segmentSales,
        note: "January to September 2026. Segment figures are before ₹117.56 crore of intersegment eliminations. Continuing revenue from operations was ₹10,481.06 crore after eliminations.",
      },
    ],
    sources: [annual, quarterly],
  };
  block.unitEconomics = {
    ...block.unitEconomics,
    title: "Challenges and what caused them",
    summary:
      "ABB won more business while earning less on each rupee of revenue. For the first nine months of 2026, continuing revenue rose 15.4% while operating EBITA margin fell from 14.3% to 12.9% and continuing profit after tax fell 3.8%.",
    bullets: [
      "Cost and pricing pressure. Management attributed the Q3 margin decline to commodity and freight costs, currency volatility, pricing pressure and lower volumes in parts of the business. In CY2025 it also cited imported inputs and the impact of labour-code changes.",
      "Fixed-price project risk. ABB carries the risk of cost overruns, delays and some warranty or penalty costs. If its estimate of the remaining work rises, project margin and the amount of revenue recognised can change. The annual report’s auditor identified this judgement as a key audit matter.",
      "Automation timing. In Q3 2026 Automation segment revenue fell from ₹601.31 crore to ₹505.22 crore and segment profit fell from ₹105.41 crore to ₹71.52 crore. Management said system-delivery timing kept Automation revenue muted.",
    ],
    figures: [
      {
        kind: "bars",
        title: "Continuing operating EBITA margin",
        unit: "%",
        entries: [
          { label: "Jan–Sep 2025", value: 14.3 },
          { label: "Jan–Sep 2026", value: 12.9 },
        ],
        note: "ABB’s reported operational EBITA margin, using restated continuing operations for the prior period.",
      },
    ],
    sources: [quarterlyRelease, quarterly, annualResults, annual],
  };
  block.cashEngine = {
    ...block.cashEngine,
    title: "How an order turns into cash",
    summary:
      "A purchase order gives ABB work to deliver. Inventory and engineering costs can be paid before revenue is recognised. Revenue, billing and cash receipts can then land in different periods based on contract terms.",
    bullets: [
      "ABB disclosed that 85.1% of CY2025 revenue under the customer-contract accounting standard was recognised at a point in time and 14.9% over time. This is a revenue-recognition split, separate from the product-versus-service split.",
      "CY2025 operating cash flow was ₹1,219.51 crore versus ₹1,331.80 crore in CY2024. Inventory absorbed about ₹275 crore in CY2025. Management said inventories were built to support deliveries from the backlog.",
    ],
    figures: [
      {
        kind: "flow",
        title: "From purchase order to cash collection",
        entries: [
          {
            label: "Win the order",
            detail:
              "Agree specifications, pricing and payment terms. Work still due goes into backlog.",
          },
          {
            label: "Build and deliver",
            detail:
              "Buy components and manufacture or engineer the system. The cost and timing of delivery affect the margin.",
          },
          {
            label: "Recognise revenue",
            detail:
              "Record sales when control transfers or as qualifying contract work progresses.",
          },
          {
            label: "Bill and collect",
            detail:
              "Invoice per contract terms. Advance payments can arrive earlier and receivables may settle later.",
          },
        ],
        note: "Illustrative order-to-cash flow. Billing and collection timing varies with the contract.",
      },
      {
        kind: "bars",
        title: "When CY2025 customer-contract revenue was recognised",
        unit: "INR_CR",
        entries: revenueTiming,
        note: "Denominator is ₹13,065.52 crore disclosed for recognition timing in note 45. It differs from total operating revenue.",
      },
    ],
    sources: [annual, annualResults],
  };
  block.competitiveMoat = {
    ...block.competitiveMoat,
    title: "What helps ABB win and keep business",
    summary:
      "Equipment reliability, energy efficiency, integration and service support matter when an electrical fault or stopped production line is expensive for the customer.",
    bullets: [
      "A data centre buying switchgear needs protection, reliable delivery and compatible equipment. In a factory, drives and motors help control power use and production. In a process plant, ABB can integrate measurement, controls and ongoing service.",
      "A customer may buy spares, replacements and upgrades for equipment that is already installed. This can support repeat orders. The filings do not disclose customer retention, switching costs or a recurring-service revenue share.",
      "The September 2026 backlog reached ₹12,927 crore on a continuing basis, up 36% year on year. Electrification backlog rose 73% and Motion backlog rose 20%. Monitor the margins and cash collected on that work.",
    ],
    metrics: [backlog],
    sources: [annual, quarterlyRelease],
  };
  block.thesisBreakers = {
    ...block.thesisBreakers,
    title: "Lessons and what to track",
    summary:
      "ABB shows why analysts should follow four measures together: order intake, sales, operating margin and operating cash flow.",
    bullets: [
      "Backlog measures work still to do. Check whether large orders turn into sales on schedule, especially for Automation systems.",
      "Growth can be profitable at a lower rate. Track Electrification and Motion segment margins alongside commodity costs, pricing and sales mix.",
      "A sale can precede the cash. Watch inventory, contract assets, receivables and operating cash as ABB delivers orders.",
      "Compare continuing operations across periods. The filing records a ₹1,658.48 crore gain on the Robotics sale within discontinued operations. Exclude it when judging the repeatable earnings of the listed business.",
    ],
    sources: [quarterly, quarterlyRelease, annual],
  };
}
