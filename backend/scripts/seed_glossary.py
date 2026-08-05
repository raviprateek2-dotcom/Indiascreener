"""
Seed the glossary — BUILD_PLAN.md Prompt 8, Slice B.

Batch 1 (8 terms) was reviewed by the user end to end before batch 2 (the
remaining METRICS entries) was written — docs/PROMPT8_PLAN.md is explicit
that originality can't be verified by the author, so that review was the
actual gate, not a formality. Together the two batches cover every key in
app/services/screener/metrics.py's METRICS registry, on purpose: Slice
C's "every screener metric has a glossary entry" test depends on the
slugs matching exactly. (The plan document estimated 25 registry entries
when this was written; the real registry has 24 — corrected here rather
than left to silently mismatch, same discipline as the Prompt 3 data-
dictionary corrections.)

Every entry is checked against learning.FORBIDDEN_PHRASES before being
written, not just by the test suite afterward — a bad row should fail
this script loudly rather than land in the database and wait for the
next test run to notice.

Idempotent: upserts by slug, safe to re-run after editing an entry's
wording.

Run: docker compose exec backend python scripts/seed_glossary.py
"""

from __future__ import annotations

from app.db.session import SessionLocal
from app.models.content import GlossaryTerm
from app.services.learning import find_forbidden_phrases

GLOSSARY_BATCH_1: list[dict[str, str]] = [
    {
        "term": "P/E",
        "slug": "pe",
        "category": "valuation",
        "short_definition": (
            "The ratio of a company's share price to its per-share earnings, "
            "expressed as a multiple of earnings."
        ),
        "long_explanation": (
            "Price-to-Earnings (P/E) is calculated as share price divided by "
            "earnings per share (EPS). A P/E of 20 means the share price is 20 "
            "times the company's most recent annual per-share earnings. Because "
            "it relates price to a single year of earnings, P/E can move sharply "
            "when earnings change even if the share price does not, and it is "
            "not meaningful for a company reporting a loss, since negative or "
            "zero earnings make the ratio undefined or negative. P/E is commonly "
            "compared across companies within the same industry, since typical "
            "ranges differ a great deal between sectors with different growth "
            "rates and capital needs."
        ),
    },
    {
        "term": "ROE",
        "slug": "roe",
        "category": "fundamental",
        "short_definition": (
            "Net profit expressed as a percentage of shareholders' equity, "
            "showing how much profit a company generated from the capital its "
            "shareholders have contributed."
        ),
        "long_explanation": (
            "Return on Equity (ROE) is calculated as net profit divided by "
            "total shareholders' equity, expressed as a percentage. It measures "
            "profit relative to the equity base that produced it, rather than "
            "relative to revenue (net margin) or total assets. ROE can be "
            "decomposed into three components — net margin, asset turnover, and "
            "equity multiplier — an approach known as the DuPont formula, which "
            "separates how much of a given ROE comes from profitability, from "
            "how efficiently assets are used to generate revenue, and from the "
            "use of debt to fund those assets. Two companies can report an "
            "identical ROE through very different combinations of these three "
            "factors."
        ),
    },
    {
        "term": "Debt to Equity",
        "slug": "debt_to_equity",
        "category": "fundamental",
        "short_definition": (
            "Total debt divided by total shareholders' equity, showing how a "
            "company's assets are financed relative to what shareholders have "
            "contributed."
        ),
        "long_explanation": (
            "Debt-to-Equity compares a company's total interest-bearing debt to "
            "its total shareholders' equity, expressed as a multiple — a ratio "
            "of 0.5x means debt equal to half of equity. It is one measure of "
            "capital structure: how a company funds its assets through a "
            "combination of borrowed money and shareholder capital. "
            "Capital-intensive industries such as utilities, infrastructure and "
            "heavy manufacturing typically carry higher debt-to-equity ratios "
            "than asset-light businesses such as software or services, "
            "reflecting the different amounts of fixed capital each requires to "
            "operate."
        ),
    },
    {
        "term": "Market Cap",
        "slug": "market_cap",
        "category": "valuation",
        "short_definition": (
            "The total market value of a company's outstanding shares — share "
            "price multiplied by the number of shares outstanding."
        ),
        "long_explanation": (
            "Market capitalisation is calculated as current share price "
            "multiplied by the total number of shares outstanding. It "
            "represents the combined value the market currently places on all "
            "of a company's equity, and is commonly used to group companies by "
            "size — India's market regulator SEBI defines large-cap, mid-cap "
            "and small-cap categories based on ranked market capitalisation "
            "across all listed companies. Market cap changes continuously as "
            "the share price moves, even when nothing about the underlying "
            "business has changed, and it reflects only the value of equity — "
            "it does not include a company's debt."
        ),
    },
    {
        "term": "RSI (14)",
        "slug": "rsi_14",
        "category": "technical",
        "short_definition": (
            "The 14-period Relative Strength Index, a momentum indicator that "
            "measures the speed and size of recent price changes on a scale of "
            "0 to 100."
        ),
        "long_explanation": (
            "The Relative Strength Index (RSI) compares the average size of a "
            "security's price gains to the average size of its price losses "
            "over a set lookback period — 14 trading sessions in this case — "
            "and converts that comparison into a single number between 0 and "
            "100. A rising RSI reflects a recent pattern of larger or more "
            "frequent gains than losses over that window; a falling RSI "
            "reflects the opposite. RSI is a lagging summary of recent price "
            "behaviour, computed purely from past prices — it does not "
            "incorporate any information about a company's business, financial "
            "results, or future prospects. Readings above 70 or below 30 are "
            "conventional reference points, though RSI can remain at extreme "
            "readings for extended periods during a strong trend."
        ),
    },
    {
        "term": "50 DMA",
        "slug": "sma_50",
        "category": "technical",
        "short_definition": (
            "The average closing price over the most recent 50 trading "
            "sessions, updated daily as a rolling window."
        ),
        "long_explanation": (
            "The 50-day simple moving average (50 DMA) is calculated by "
            "averaging a security's closing price over its most recent 50 "
            "trading sessions. Each new session's close enters the average and "
            "the oldest session's close drops out, so the figure updates every "
            "trading day. Because it is an average, it moves more slowly than "
            "the daily price itself and smooths out day-to-day fluctuation. It "
            "is one of several moving-average windows commonly tracked "
            "alongside longer ones such as the 200-day average — the "
            "relationship between price and a moving average, or between "
            "moving averages of different lengths, is a commonly referenced "
            "technical pattern, though the 50 DMA figure itself is simply a "
            "rolling average of past prices."
        ),
    },
    {
        "term": "Promoter Pledge",
        "slug": "promoter_pledge_pct",
        "category": "shareholding",
        "short_definition": (
            "The percentage of promoter-held shares that have been pledged as "
            "collateral against a loan or other financial obligation, disclosed "
            "as part of standard Indian shareholding pattern filings."
        ),
        "long_explanation": (
            "Indian listed companies disclose shareholding patterns each "
            "quarter, including how many of the shares held by the company's "
            "promoters are pledged — offered as collateral, typically to "
            "secure a loan taken by the promoter or a promoter-related entity. "
            "Promoter Pledge here is expressed as a percentage of the promoter "
            "group's own shareholding, not of the company's total shares "
            "outstanding. A pledge means those shares can potentially be "
            "transferred to the lender under the terms of the loan agreement if "
            "specified conditions are not met — a disclosed structural fact "
            "about who holds a claim on those shares, separate from the "
            "company's own operating and financial performance."
        ),
    },
    {
        "term": "FII Holding",
        "slug": "fii_pct",
        "category": "shareholding",
        "short_definition": (
            "The percentage of a company's total shares held by Foreign "
            "Institutional Investors, as disclosed in shareholding pattern "
            "filings."
        ),
        "long_explanation": (
            "Foreign Institutional Investor (FII) holding is the percentage of "
            "a company's total outstanding shares held by foreign-registered "
            "institutional investors — entities such as overseas mutual funds, "
            "pension funds, and sovereign wealth funds participating in Indian "
            "markets, classified under India's Foreign Portfolio Investor (FPI) "
            "framework. It is one of four categories reported in standard "
            "Indian shareholding pattern disclosures, alongside promoter, "
            "Domestic Institutional Investor (DII), and public holding, which "
            "together account for the entirety of a company's shares "
            "outstanding. FII holding is disclosed quarterly, not in real time."
        ),
    },
]

GLOSSARY_BATCH_2: list[dict[str, str]] = [
    {
        "term": "Revenue",
        "slug": "revenue",
        "category": "fundamental",
        "short_definition": (
            "The total income a company recognised from its core business "
            "operations over a reporting period, before any costs or expenses "
            "are subtracted."
        ),
        "long_explanation": (
            "Revenue — sometimes called turnover or sales — is the total "
            "amount a company recognised for goods sold or services provided "
            "during a period, reported before deducting the cost of producing "
            "those goods or services, operating expenses, taxes, or any other "
            "charge. It is the top line of an income statement, the figure "
            "every subsequent profit measure (operating profit, net profit) is "
            "derived from by subtracting further costs. This app reports "
            "revenue as disclosed in each company's periodic annual and "
            "quarterly financial filings, in rupees."
        ),
    },
    {
        "term": "Net Profit",
        "slug": "net_profit",
        "category": "fundamental",
        "short_definition": (
            "A company's total profit after all expenses, interest, taxes, "
            "and other charges have been deducted from revenue."
        ),
        "long_explanation": (
            "Net Profit — also called profit after tax (PAT) or the bottom "
            "line — is what remains of revenue after every cost of doing "
            "business has been subtracted: cost of goods sold, operating "
            "expenses, interest on debt, depreciation, and taxes. It is the "
            "figure several other per-share and return measures are built "
            "from, including earnings per share (EPS) and return on equity "
            "(ROE), both of which use net profit as their numerator. This app "
            "reports net profit as disclosed in each company's periodic "
            "financial filings, in rupees."
        ),
    },
    {
        "term": "EPS",
        "slug": "eps",
        "category": "fundamental",
        "short_definition": (
            "A company's net profit divided by its number of outstanding "
            "shares, showing profit on a per-share basis."
        ),
        "long_explanation": (
            "Earnings Per Share (EPS) divides a company's net profit for a "
            "period by its number of shares outstanding, expressing profit in "
            "rupees per individual share rather than as a single company-wide "
            "total. This app reports diluted EPS, which accounts for shares "
            "that could be created through instruments such as stock options "
            "or convertible securities if they were exercised or converted — a "
            "more conservative per-share figure than basic EPS, which uses "
            "only shares currently outstanding. EPS is the denominator used to "
            "calculate the P/E ratio: share price divided by EPS."
        ),
    },
    {
        "term": "ROCE",
        "slug": "roce",
        "category": "fundamental",
        "short_definition": (
            "Operating profit expressed as a percentage of the capital "
            "employed in the business — total assets minus current "
            "liabilities."
        ),
        "long_explanation": (
            "Return on Capital Employed (ROCE) is calculated as operating "
            "profit divided by capital employed (total assets minus total "
            "current liabilities), expressed as a percentage. Unlike ROE, "
            "which measures return against shareholders' equity alone, ROCE "
            "measures return against the full capital base used to fund "
            "operations — both equity and long-term debt — making it a "
            "measure less affected by how a company chooses to split its "
            "funding between the two. ROCE uses operating profit (profit "
            "before interest and tax) rather than net profit, since capital "
            "employed includes debt whose cost has not yet been subtracted at "
            "that stage of the income statement."
        ),
    },
    {
        "term": "Net Margin",
        "slug": "net_margin",
        "category": "fundamental",
        "short_definition": (
            "Net profit expressed as a percentage of revenue, showing how "
            "much of each rupee of revenue remains as profit after all costs."
        ),
        "long_explanation": (
            "Net Margin is calculated as net profit divided by revenue, "
            "expressed as a percentage. A net margin of 15% means that for "
            "every ₹100 of revenue a company recognised, ₹15 remained as "
            "profit after every expense, interest charge, and tax was "
            "deducted. Because it is a ratio rather than an absolute figure, "
            "net margin allows comparison of profitability between companies "
            "of different sizes, though typical margins vary considerably by "
            "industry — capital-intensive or high-competition businesses "
            "commonly run structurally lower margins than asset-light or "
            "specialised ones."
        ),
    },
    {
        "term": "Asset Turnover",
        "slug": "asset_turnover",
        "category": "fundamental",
        "short_definition": (
            "Revenue divided by total assets, showing how much revenue a "
            "company generates for each rupee of assets it holds."
        ),
        "long_explanation": (
            "Asset Turnover is calculated as revenue divided by total assets, "
            "expressed as a multiple. A ratio of 1.2x means a company "
            "generated ₹1.20 of revenue for every ₹1 of assets on its balance "
            "sheet over the period measured. It is one of the three "
            "components of the DuPont decomposition of ROE, alongside net "
            "margin and equity multiplier, where it represents how "
            "efficiently a company's asset base is used to generate sales, "
            "independent of how profitable each sale is or how the assets "
            "were financed."
        ),
    },
    {
        "term": "Equity Multiplier",
        "slug": "equity_multiplier",
        "category": "fundamental",
        "short_definition": (
            "Total assets divided by total shareholders' equity, showing how "
            "much of a company's asset base is funded by equity versus other "
            "sources such as debt."
        ),
        "long_explanation": (
            "Equity Multiplier is calculated as total assets divided by total "
            "shareholders' equity, expressed as a multiple. A ratio of 2x "
            "means a company's assets are twice the size of its shareholders' "
            "equity, meaning half of those assets are funded by liabilities "
            "rather than by shareholder capital. It is one of the three "
            "components of the DuPont decomposition of ROE, alongside net "
            "margin and asset turnover, where it represents the contribution "
            "of financial leverage: a higher equity multiplier increases ROE "
            "for a given net margin and asset turnover, since the same profit "
            "is being measured against a smaller equity base."
        ),
    },
    {
        "term": "P/B",
        "slug": "ptb",
        "category": "valuation",
        "short_definition": (
            "The ratio of a company's share price to its book value per "
            "share, expressed as a multiple."
        ),
        "long_explanation": (
            "Price-to-Book (P/B) is calculated as share price divided by book "
            "value per share, where book value per share is total "
            "shareholders' equity divided by the number of shares outstanding "
            "— an accounting measure of what would remain for shareholders if "
            "a company's assets were liquidated and its liabilities paid off, "
            "at the values recorded on its balance sheet. A P/B of 3x means "
            "the share price is three times the company's per-share book "
            "value. Unlike P/E, which relates price to a flow — a period's "
            "earnings — P/B relates price to a stock: a balance-sheet "
            "snapshot at a point in time, which can be more or less "
            "meaningful depending on how much of an industry's value sits in "
            "tangible balance-sheet assets versus intangible factors book "
            "value does not capture."
        ),
    },
    {
        "term": "Price",
        "slug": "close",
        "category": "technical",
        "short_definition": (
            "The most recent closing price of a company's shares on the "
            "exchange — the last traded price recorded when that trading "
            "session ended."
        ),
        "long_explanation": (
            "Close is the final traded price of a share at the end of a "
            "trading session, the reference price most commonly used for "
            "day-to-day comparison since it reflects a complete session's "
            "trading rather than a single moment during it. This app sources "
            "close prices directly from the data provider rather than "
            "recomputing them, and stores them as split- and bonus-adjusted — "
            "meaning historical prices are restated so that a corporate "
            "action such as a stock split does not appear as an artificial "
            "price change in the series."
        ),
    },
    {
        "term": "Volume",
        "slug": "volume",
        "category": "technical",
        "short_definition": (
            "The total number of shares of a company that changed hands "
            "during a trading session."
        ),
        "long_explanation": (
            "Volume is the count of individual shares traded during a given "
            "session, summed across every transaction on the exchange that "
            "session. It is reported as a plain count of shares, not a rupee "
            "value. Volume is commonly examined alongside price movement, "
            "since the same percentage price change can reflect very "
            "different levels of trading activity behind it — but volume by "
            "itself is simply a record of how many shares were exchanged."
        ),
    },
    {
        "term": "200 DMA",
        "slug": "sma_200",
        "category": "technical",
        "short_definition": (
            "The average closing price over the most recent 200 trading "
            "sessions, updated daily as a rolling window."
        ),
        "long_explanation": (
            "The 200-day simple moving average (200 DMA) is calculated the "
            "same way as the 50 DMA — averaging closing price over a rolling "
            "window, with each new session's close entering the average as "
            "the oldest one drops out — but over a longer, 200-session "
            "window. Because it averages over roughly a year of trading "
            "sessions, it moves more slowly and smooths out more short-term "
            "fluctuation than the 50 DMA. The two are commonly tracked "
            "together, since the relationship between a shorter and a longer "
            "moving average is a commonly referenced technical pattern, "
            "though each figure by itself is simply a rolling average of past "
            "prices."
        ),
    },
    {
        "term": "MACD",
        "slug": "macd",
        "category": "technical",
        "short_definition": (
            "Moving Average Convergence Divergence — the difference between a "
            "security's 12-session and 26-session exponential moving "
            "averages, used to summarise the direction and momentum of a "
            "recent price trend."
        ),
        "long_explanation": (
            "MACD is calculated by subtracting a 26-session exponential "
            "moving average (EMA) of closing price from a 12-session EMA of "
            "the same series. An exponential moving average weights recent "
            "prices more heavily than older ones, so MACD reacts to changes "
            "in price direction more quickly than a simple moving average "
            "would. A positive MACD value means the shorter-term average is "
            "above the longer-term average; a negative value means the "
            "reverse. MACD is a lagging summary of recent price behaviour, "
            "computed purely from past prices, and is commonly plotted "
            "alongside its own signal line for comparison."
        ),
    },
    {
        "term": "MACD Signal",
        "slug": "macd_signal",
        "category": "technical",
        "short_definition": (
            "A 9-session exponential moving average of the MACD line itself, "
            "used as a smoothed reference line for comparing against MACD."
        ),
        "long_explanation": (
            "MACD Signal is calculated as a 9-session exponential moving "
            "average of the MACD line, rather than of price directly — it is "
            "a moving average of a moving-average-difference, one step "
            "removed from the underlying close-price series. Because it "
            "smooths MACD further, the signal line reacts more slowly than "
            "MACD itself. The two are commonly plotted together, and the "
            "point where MACD crosses its signal line is a commonly "
            "referenced technical pattern, though each series by itself is "
            "simply a computed average of past price behaviour."
        ),
    },
    {
        "term": "Promoter Holding",
        "slug": "promoter_pct",
        "category": "shareholding",
        "short_definition": (
            "The percentage of a company's total shares held by its "
            "promoters and the promoter group, as disclosed in shareholding "
            "pattern filings."
        ),
        "long_explanation": (
            "Promoter Holding is the percentage of a company's total "
            "outstanding shares held by the people or entities classified as "
            "promoters — typically a company's founders, their families, and "
            "entities they control — under India's shareholding-disclosure "
            "framework. It is one of four categories reported in standard "
            "Indian shareholding pattern disclosures each quarter, alongside "
            "Foreign Institutional Investor (FII), Domestic Institutional "
            "Investor (DII), and public holding, which together account for "
            "the entirety of a company's shares outstanding."
        ),
    },
    {
        "term": "DII Holding",
        "slug": "dii_pct",
        "category": "shareholding",
        "short_definition": (
            "The percentage of a company's total shares held by Domestic "
            "Institutional Investors, as disclosed in shareholding pattern "
            "filings."
        ),
        "long_explanation": (
            "Domestic Institutional Investor (DII) holding is the percentage "
            "of a company's total outstanding shares held by India-registered "
            "institutional investors — entities such as domestic mutual "
            "funds, insurance companies, and banks. It is one of four "
            "categories reported in standard Indian shareholding pattern "
            "disclosures each quarter, alongside promoter, Foreign "
            "Institutional Investor (FII), and public holding, which together "
            "account for the entirety of a company's shares outstanding. DII "
            "holding is disclosed quarterly, not in real time."
        ),
    },
    {
        "term": "Public Holding",
        "slug": "public_pct",
        "category": "shareholding",
        "short_definition": (
            "The percentage of a company's total shares held by shareholders "
            "outside the promoter, FII, and DII categories, as disclosed in "
            "shareholding pattern filings."
        ),
        "long_explanation": (
            "Public Holding is the percentage of a company's total "
            "outstanding shares held by shareholders who do not fall into the "
            "promoter, Foreign Institutional Investor (FII), or Domestic "
            "Institutional Investor (DII) categories — including individual "
            "retail investors as well as smaller or unclassified "
            "institutional holders. It is the fourth of the four categories "
            "reported in standard Indian shareholding pattern disclosures "
            "each quarter; together, the four categories account for the "
            "entirety of a company's shares outstanding. Indian listing rules "
            "require a minimum public shareholding threshold for most listed "
            "companies, which is one reason this figure is tracked and "
            "disclosed on a standardised basis."
        ),
    },
]


def _check(entry: dict[str, str]) -> None:
    for field in ("short_definition", "long_explanation"):
        hits = find_forbidden_phrases(entry[field])
        if hits:
            raise ValueError(
                f"{entry['slug']}.{field} contains forbidden phrase(s) {hits} -- "
                "content must stay strictly definitional (BUILD_PLAN.md Prompt 8)."
            )


GLOSSARY_TERMS: list[dict[str, str]] = GLOSSARY_BATCH_1 + GLOSSARY_BATCH_2

db = SessionLocal()

for entry in GLOSSARY_TERMS:
    _check(entry)

    term = db.query(GlossaryTerm).filter(GlossaryTerm.slug == entry["slug"]).one_or_none()
    if term is None:
        term = GlossaryTerm(
            term=entry["term"],
            slug=entry["slug"],
            short_definition=entry["short_definition"],
            long_explanation=entry["long_explanation"],
            category=entry["category"],
        )
        db.add(term)
        print(f"  created: {entry['slug']}")
    else:
        term.term = entry["term"]
        term.short_definition = entry["short_definition"]
        term.long_explanation = entry["long_explanation"]
        term.category = entry["category"]
        print(f"  updated: {entry['slug']}")

db.commit()

count = db.query(GlossaryTerm).count()
print(
    f"Seeded {len(GLOSSARY_TERMS)} glossary terms "
    f"({len(GLOSSARY_BATCH_1)} batch 1 + {len(GLOSSARY_BATCH_2)} batch 2). "
    f"Total rows in DB: {count}"
)
db.close()
