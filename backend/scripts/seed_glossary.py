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
            "The total number of shares of a company that changed hands during a trading session."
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


GLOSSARY_BATCH_3: list[dict[str, str]] = [
    {
        "term": "Promoter Pledge Change (QoQ)",
        "slug": "promoter_pledge_pct_change",
        "category": "shareholding",
        "short_definition": (
            "The change in Promoter Pledge, in percentage points, between the "
            "two most recent quarterly shareholding pattern filings."
        ),
        "long_explanation": (
            "Shareholding pattern disclosures are filed quarterly. This figure "
            "is the most recent filing's Promoter Pledge percentage minus the "
            "prior filing's, expressed in percentage points rather than a "
            "percent change, since Promoter Pledge is itself already a "
            "percentage. A positive value means more of the promoter group's "
            "shares are pledged than in the previous quarter; a negative value "
            "means fewer. This figure is left blank when a prior quarter's "
            "filing is not yet available for comparison, rather than treated "
            "as zero change."
        ),
    },
    {
        "term": "FII Holding Change (QoQ)",
        "slug": "fii_pct_change",
        "category": "shareholding",
        "short_definition": (
            "The change in FII Holding, in percentage points, between the two "
            "most recent quarterly shareholding pattern filings."
        ),
        "long_explanation": (
            "The most recent quarter's FII Holding percentage minus the prior "
            "quarter's, in percentage points. A positive value means foreign "
            "institutional ownership increased quarter over quarter; a "
            "negative value means it decreased. Left blank rather than zero "
            "when a prior quarter's filing is not yet available."
        ),
    },
    {
        "term": "DII Holding Change (QoQ)",
        "slug": "dii_pct_change",
        "category": "shareholding",
        "short_definition": (
            "The change in DII Holding, in percentage points, between the two "
            "most recent quarterly shareholding pattern filings."
        ),
        "long_explanation": (
            "The most recent quarter's DII (Domestic Institutional Investor) "
            "Holding percentage minus the prior quarter's, in percentage "
            "points. A positive value means domestic institutional ownership "
            "increased quarter over quarter; a negative value means it "
            "decreased. Left blank rather than zero when a prior quarter's "
            "filing is not yet available."
        ),
    },
    {
        "term": "Revenue CAGR (1Y)",
        "slug": "revenue_cagr_1y",
        "category": "growth",
        "short_definition": (
            "The annual growth rate of revenue over the most recent one-year "
            "period, based on reported annual figures."
        ),
        "long_explanation": (
            "Compound Annual Growth Rate (CAGR) over one year is simply the "
            "percentage change in revenue between the most recent reported "
            "fiscal year and the one before it. Left blank when the prior "
            "fiscal year's revenue was zero or negative, since a growth rate "
            "is not a meaningful figure from a non-positive starting point."
        ),
    },
    {
        "term": "Revenue CAGR (3Y)",
        "slug": "revenue_cagr_3y",
        "category": "growth",
        "short_definition": (
            "The compound annual growth rate of revenue over the most recent "
            "three reported fiscal years."
        ),
        "long_explanation": (
            "Compound Annual Growth Rate (CAGR) measures the smoothed annual "
            "growth rate that would take revenue from its value three fiscal "
            "years ago to its most recently reported value, calculated as "
            "(latest / three-years-ago) raised to the power of one-third, "
            "minus one. Unlike a simple average of yearly changes, CAGR "
            "accounts for compounding. Left blank when three fiscal years of "
            "reported history are not yet available, or when the starting "
            "year's revenue was zero or negative."
        ),
    },
    {
        "term": "Revenue CAGR (5Y)",
        "slug": "revenue_cagr_5y",
        "category": "growth",
        "short_definition": (
            "The compound annual growth rate of revenue over the most recent "
            "five reported fiscal years."
        ),
        "long_explanation": (
            "Compound Annual Growth Rate (CAGR) measures the smoothed annual "
            "growth rate that would take revenue from its value five fiscal "
            "years ago to its most recently reported value, calculated as "
            "(latest / five-years-ago) raised to the power of one-fifth, minus "
            "one. Left blank when five fiscal years of reported history are "
            "not yet available, or when the starting year's revenue was zero "
            "or negative."
        ),
    },
    {
        "term": "Net Profit CAGR (1Y)",
        "slug": "net_profit_cagr_1y",
        "category": "growth",
        "short_definition": (
            "The annual growth rate of net profit over the most recent "
            "one-year period, based on reported annual figures."
        ),
        "long_explanation": (
            "The percentage change in net profit between the most recent "
            "reported fiscal year and the one before it. Left blank when the "
            "prior fiscal year's net profit was zero or negative, since a "
            "growth rate is not a meaningful figure from a non-positive "
            "starting point -- a swing from a loss to a profit is a change in "
            "kind, not a percentage growth rate."
        ),
    },
    {
        "term": "Net Profit CAGR (3Y)",
        "slug": "net_profit_cagr_3y",
        "category": "growth",
        "short_definition": (
            "The compound annual growth rate of net profit over the most "
            "recent three reported fiscal years."
        ),
        "long_explanation": (
            "Calculated as (latest net profit / net profit three fiscal years "
            "ago) raised to the power of one-third, minus one. Left blank "
            "when three fiscal years of reported history are not yet "
            "available, or when the starting year's net profit was zero or "
            "negative."
        ),
    },
    {
        "term": "Net Profit CAGR (5Y)",
        "slug": "net_profit_cagr_5y",
        "category": "growth",
        "short_definition": (
            "The compound annual growth rate of net profit over the most "
            "recent five reported fiscal years."
        ),
        "long_explanation": (
            "Calculated as (latest net profit / net profit five fiscal years "
            "ago) raised to the power of one-fifth, minus one. Left blank when "
            "five fiscal years of reported history are not yet available, or "
            "when the starting year's net profit was zero or negative."
        ),
    },
    {
        "term": "EPS CAGR (1Y)",
        "slug": "eps_cagr_1y",
        "category": "growth",
        "short_definition": (
            "The annual growth rate of diluted earnings per share over the "
            "most recent one-year period."
        ),
        "long_explanation": (
            "The percentage change in diluted earnings per share (EPS) "
            "between the most recent reported fiscal year and the one before "
            "it. EPS growth can differ from net profit growth when the number "
            "of shares outstanding has changed, for instance through a rights "
            "issue, buyback, or employee stock option exercise. Left blank "
            "when the prior fiscal year's EPS was zero or negative."
        ),
    },
    {
        "term": "EPS CAGR (3Y)",
        "slug": "eps_cagr_3y",
        "category": "growth",
        "short_definition": (
            "The compound annual growth rate of diluted earnings per share "
            "over the most recent three reported fiscal years."
        ),
        "long_explanation": (
            "Calculated as (latest diluted EPS / EPS three fiscal years ago) "
            "raised to the power of one-third, minus one. Can differ from Net "
            "Profit CAGR over the same period when the number of shares "
            "outstanding has changed. Left blank when three fiscal years of "
            "reported history are not yet available, or when the starting "
            "year's EPS was zero or negative."
        ),
    },
    {
        "term": "EPS CAGR (5Y)",
        "slug": "eps_cagr_5y",
        "category": "growth",
        "short_definition": (
            "The compound annual growth rate of diluted earnings per share "
            "over the most recent five reported fiscal years."
        ),
        "long_explanation": (
            "Calculated as (latest diluted EPS / EPS five fiscal years ago) "
            "raised to the power of one-fifth, minus one. Can differ from Net "
            "Profit CAGR over the same period when the number of shares "
            "outstanding has changed. Left blank when five fiscal years of "
            "reported history are not yet available, or when the starting "
            "year's EPS was zero or negative."
        ),
    },
    {
        "term": "Gross Margin",
        "slug": "gross_margin",
        "category": "margin",
        "short_definition": (
            "Gross profit expressed as a percentage of revenue for the most "
            "recently reported fiscal year."
        ),
        "long_explanation": (
            "Gross Margin is gross profit -- revenue minus the direct cost of "
            "producing goods or delivering services -- divided by revenue, "
            "expressed as a percentage. It reflects profitability before "
            "operating expenses such as selling, administrative, and research "
            "costs are subtracted. Left blank for companies, such as banks and "
            "other financial institutions, whose financial statements are not "
            "structured around a cost-of-revenue figure."
        ),
    },
    {
        "term": "EBITDA",
        "slug": "ebitda",
        "category": "margin",
        "short_definition": (
            "Operating profit with depreciation and amortisation added back, "
            "for the most recently reported fiscal year."
        ),
        "long_explanation": (
            "Earnings Before Interest, Taxes, Depreciation, and Amortisation "
            "(EBITDA) is calculated here as operating profit plus depreciation "
            "and amortisation expense. It is commonly used to compare "
            "operating profitability across companies with different capital "
            "structures, tax positions, and asset ages, since it excludes the "
            "effects of financing decisions and non-cash depreciation charges. "
            "Left blank when depreciation and amortisation is not separately "
            "reported, which is the case for some companies including several "
            "banks."
        ),
    },
    {
        "term": "EBITDA Margin",
        "slug": "ebitda_margin",
        "category": "margin",
        "short_definition": (
            "EBITDA expressed as a percentage of revenue for the most "
            "recently reported fiscal year."
        ),
        "long_explanation": (
            "EBITDA divided by revenue, expressed as a percentage. Left blank "
            "wherever EBITDA itself is left blank -- see the EBITDA "
            "definition for when that occurs."
        ),
    },
    {
        "term": "Current Ratio",
        "slug": "current_ratio",
        "category": "efficiency",
        "short_definition": (
            "Total current assets divided by total current liabilities, as of "
            "the most recently reported fiscal year end."
        ),
        "long_explanation": (
            "The Current Ratio compares assets expected to convert to cash "
            "within a year against liabilities due within a year. A ratio "
            "above 1 means current assets exceed current liabilities as "
            "reported at that balance sheet date. Left blank for companies, "
            "such as banks and other financial institutions, whose balance "
            "sheets are not structured around a current/non-current asset and "
            "liability split."
        ),
    },
    {
        "term": "Quick Ratio",
        "slug": "quick_ratio",
        "category": "efficiency",
        "short_definition": (
            "Total current assets excluding inventory, divided by total "
            "current liabilities, as of the most recently reported fiscal "
            "year end."
        ),
        "long_explanation": (
            "Also known as the acid-test ratio, this is the Current Ratio "
            "recalculated after subtracting inventory from current assets, "
            "since inventory can take longer to convert to cash than other "
            "current assets. Left blank for companies whose balance sheets do "
            "not report a current/non-current split or an inventory figure, "
            "which includes banks and some other financial institutions."
        ),
    },
    {
        "term": "Inventory Days",
        "slug": "inventory_days",
        "category": "efficiency",
        "short_definition": (
            "The average number of days a company holds inventory before it "
            "is used or sold, based on the most recently reported fiscal "
            "year."
        ),
        "long_explanation": (
            "Calculated as inventory divided by cost of revenue, multiplied "
            "by 365. A lower figure indicates inventory turns over faster "
            "relative to the cost of goods sold that year. Left blank for "
            "companies that do not report an inventory figure or a "
            "cost-of-revenue figure, which includes most banks and some other "
            "financial and services companies."
        ),
    },
    {
        "term": "Receivable Days",
        "slug": "receivable_days",
        "category": "efficiency",
        "short_definition": (
            "The average number of days a company takes to collect payment "
            "after a sale, based on the most recently reported fiscal year."
        ),
        "long_explanation": (
            "Calculated as accounts receivable divided by revenue, multiplied "
            "by 365. A lower figure indicates faster collection of amounts "
            "owed by customers relative to that year's revenue. Left blank "
            "for companies that do not separately report an accounts "
            "receivable figure."
        ),
    },
    {
        "term": "Payable Days",
        "slug": "payable_days",
        "category": "efficiency",
        "short_definition": (
            "The average number of days a company takes to pay its suppliers, "
            "based on the most recently reported fiscal year."
        ),
        "long_explanation": (
            "Calculated as accounts payable divided by cost of revenue, "
            "multiplied by 365. A higher figure indicates a company is taking "
            "longer, on average, to pay suppliers relative to that year's "
            "cost of revenue. Left blank for companies that do not separately "
            "report an accounts payable or cost-of-revenue figure, which "
            "includes most banks."
        ),
    },
    {
        "term": "Cash Conversion Cycle",
        "slug": "cash_conversion_cycle",
        "category": "efficiency",
        "short_definition": (
            "The number of days between paying for inventory and collecting "
            "cash from the resulting sale, based on the most recently "
            "reported fiscal year."
        ),
        "long_explanation": (
            "Calculated as Inventory Days plus Receivable Days minus Payable "
            "Days. A lower or negative figure means a company converts its "
            "operating activity into cash faster, relative to how long it "
            "takes to pay its own suppliers. Left blank whenever any of its "
            "three component figures is left blank, which includes most "
            "banks and some other financial and services companies."
        ),
    },
    {
        "term": "Fixed Asset Turnover",
        "slug": "fixed_asset_turnover",
        "category": "efficiency",
        "short_definition": (
            "Revenue divided by net property, plant, and equipment, for the "
            "most recently reported fiscal year."
        ),
        "long_explanation": (
            "A measure of how much revenue a company generates per unit of "
            "its net fixed assets (property, plant, and equipment, after "
            "accumulated depreciation) as reported at that fiscal year end. "
            "Typically compared within an industry, since capital intensity "
            "varies widely by business type."
        ),
    },
    {
        "term": "Interest Coverage",
        "slug": "interest_coverage",
        "category": "leverage",
        "short_definition": (
            "Operating profit divided by net interest expense, for the most "
            "recently reported fiscal year."
        ),
        "long_explanation": (
            "A measure of how many times over a company's operating profit "
            "could cover its net interest expense for that fiscal year. Left "
            "blank whenever a company reports net interest income rather than "
            "net interest expense for the period -- IndianAPI reports these "
            "two combined as a single net figure rather than separately, and "
            "coverage is not a meaningful concept for a company with no net "
            "interest burden to cover in the first place."
        ),
    },
    {
        "term": "Net Debt / EBITDA",
        "slug": "net_debt_to_ebitda",
        "category": "leverage",
        "short_definition": (
            "Total debt minus cash, divided by EBITDA, for the most recently reported fiscal year."
        ),
        "long_explanation": (
            "A commonly used leverage measure comparing a company's debt, net "
            "of its cash balance, against its EBITDA for that fiscal year -- "
            "an approximation of how many years of EBITDA it would take to "
            "repay net debt at that year's earnings level, holding everything "
            "else constant. Left blank wherever EBITDA itself is left blank, "
            "or where total debt or cash is not separately reported."
        ),
    },
    {
        "term": "ROA",
        "slug": "roa",
        "category": "returns",
        "short_definition": (
            "Net profit expressed as a percentage of total assets, for the "
            "most recently reported fiscal year."
        ),
        "long_explanation": (
            "Return on Assets (ROA) measures net profit relative to the total "
            "assets a company used to generate it over that fiscal year, "
            "independent of how those assets were financed (debt versus "
            "equity). Typically compared within an industry, since asset "
            "intensity varies widely by business type -- a bank, for "
            "instance, ordinarily shows a much lower ROA than an asset-light "
            "services company even when both are considered healthy for "
            "their respective industries."
        ),
    },
    {
        "term": "ROIC",
        "slug": "roic",
        "category": "returns",
        "short_definition": (
            "After-tax operating profit expressed as a percentage of invested "
            "capital, for the most recently reported fiscal year."
        ),
        "long_explanation": (
            "Return on Invested Capital (ROIC) measures after-tax operating "
            "profit against invested capital -- total debt plus total equity, "
            "minus cash -- for that fiscal year. The after-tax adjustment uses "
            "the effective tax rate implied by that year's reported tax "
            "expense and pre-tax income. Left blank wherever the underlying "
            "figures (operating profit, tax expense, pre-tax income, debt, "
            "equity, or cash) are not all separately reported, which includes "
            "most banks."
        ),
    },
    {
        "term": "OCF / Net Profit",
        "slug": "ocf_to_net_profit",
        "category": "cash_flow",
        "short_definition": (
            "Operating cash flow divided by net profit, for the most recently reported fiscal year."
        ),
        "long_explanation": (
            "Compares cash actually generated by operating activities against "
            "reported net profit for the same fiscal year. A ratio "
            "meaningfully above 1 can indicate net profit understates cash "
            "generation, for instance due to substantial non-cash depreciation "
            "or amortisation charges; a ratio below 1 can indicate the "
            "opposite, for instance due to a build-up in working capital such "
            "as receivables or inventory. Left blank when that fiscal year's "
            "net profit was zero."
        ),
    },
    {
        "term": "Free Cash Flow",
        "slug": "fcf",
        "category": "cash_flow",
        "short_definition": (
            "Cash generated from operating activities minus capital "
            "expenditure, for the most recently reported fiscal year."
        ),
        "long_explanation": (
            "Free Cash Flow (FCF) is operating cash flow after subtracting "
            "the cash spent on capital expenditure -- purchases of property, "
            "plant, and equipment -- for that fiscal year. It represents cash "
            "generated by the business that is not required to sustain or "
            "grow its asset base, before any financing activity such as debt "
            "repayment or dividends."
        ),
    },
    {
        "term": "FCF Yield",
        "slug": "fcf_yield",
        "category": "cash_flow",
        "short_definition": (
            "Free Cash Flow expressed as a percentage of current market capitalisation."
        ),
        "long_explanation": (
            "Free Cash Flow for the most recently reported fiscal year, "
            "divided by the company's current market capitalisation, "
            "expressed as a percentage. Because it uses a trailing annual "
            "cash flow figure against a live market value, this figure moves "
            "with the share price even when the underlying cash flow has not "
            "changed."
        ),
    },
    {
        "term": "Capex Intensity",
        "slug": "fcf_capex_intensity",
        "category": "cash_flow",
        "short_definition": (
            "Capital expenditure expressed as a percentage of revenue, for "
            "the most recently reported fiscal year."
        ),
        "long_explanation": (
            "The absolute value of capital expenditure -- cash spent on "
            "property, plant, and equipment -- divided by revenue for that "
            "fiscal year, expressed as a percentage. A higher figure "
            "indicates a more capital-intensive business relative to its "
            "revenue for that year."
        ),
    },
]

GLOSSARY_BATCH_4: list[dict[str, str]] = [
    {
        "term": "20 EMA",
        "slug": "ema_20",
        "category": "technical",
        "short_definition": (
            "A 20-day exponential moving average of the closing price, "
            "weighting recent days more heavily than a simple average would."
        ),
        "long_explanation": (
            "An Exponential Moving Average (EMA) applies more weight to recent "
            "prices than a Simple Moving Average (SMA) does, so it responds "
            "faster to recent price changes. The 20-day EMA is commonly "
            "referenced alongside longer EMAs, such as the 50-day and "
            "200-day, and the relationship between price and these averages, "
            "or between averages of different lengths, is a commonly "
            "referenced technical pattern -- the EMA figure itself is simply "
            "a rolling weighted average of past closing prices."
        ),
    },
    {
        "term": "50 EMA",
        "slug": "ema_50",
        "category": "technical",
        "short_definition": (
            "A 50-day exponential moving average of the closing price, "
            "weighting recent days more heavily than a simple average would."
        ),
        "long_explanation": (
            "An Exponential Moving Average (EMA) applies more weight to recent "
            "prices than a Simple Moving Average (SMA) does, so it responds "
            "faster to recent price changes than an SMA of the same length. "
            "The 50-day EMA is commonly referenced alongside shorter and "
            "longer EMAs -- the figure itself is simply a rolling weighted "
            "average of past closing prices."
        ),
    },
    {
        "term": "200 EMA",
        "slug": "ema_200",
        "category": "technical",
        "short_definition": (
            "A 200-day exponential moving average of the closing price, "
            "weighting recent days more heavily than a simple average would."
        ),
        "long_explanation": (
            "An Exponential Moving Average (EMA) applies more weight to recent "
            "prices than a Simple Moving Average (SMA) does. The 200-day EMA "
            "is a long-window average commonly referenced as a broad trend "
            "indicator -- the figure itself is simply a rolling weighted "
            "average of past closing prices over roughly the trailing year of "
            "trading days."
        ),
    },
    {
        "term": "Bollinger %B",
        "slug": "bollinger_pct_b",
        "category": "technical",
        "short_definition": (
            "A closing price's position relative to its 20-day Bollinger "
            "Bands, where 0 is at the lower band and 1 is at the upper band."
        ),
        "long_explanation": (
            "Bollinger Bands are a 20-day simple moving average of closing "
            "price, plus and minus two standard deviations of closing price "
            "over that same window, forming an upper and lower band. %B "
            "expresses where the current close sits relative to those bands: "
            "0 means the close is exactly at the lower band, 1 means it is "
            "exactly at the upper band, and 0.5 means it is at the middle "
            "moving average. The value can fall below 0 or above 1 when the "
            "close is outside the bands entirely."
        ),
    },
    {
        "term": "On-Balance Volume",
        "slug": "obv",
        "category": "technical",
        "short_definition": (
            "A cumulative running total of trading volume, added on days the "
            "closing price rises and subtracted on days it falls."
        ),
        "long_explanation": (
            "On-Balance Volume (OBV) is calculated as a running total: each "
            "day's volume is added to the total if the closing price rose "
            "from the prior day, subtracted if it fell, and left unchanged if "
            "the price was flat. Because it is cumulative rather than "
            "windowed, its absolute level depends on how far back the running "
            "total began; the direction and rate of change of OBV over time "
            "is what is commonly referenced, not the level itself."
        ),
    },
    {
        "term": "Volatility (20D, ann.)",
        "slug": "volatility_20d",
        "category": "technical",
        "short_definition": (
            "The annualised standard deviation of daily price changes over "
            "the most recent 20 trading days, expressed as a percentage."
        ),
        "long_explanation": (
            "Calculated as the standard deviation of daily simple returns "
            "over the trailing 20 trading days, multiplied by the square root "
            "of 252 (the conventional number of trading days in a year) to "
            "annualise the figure, then expressed as a percentage. A higher "
            "figure indicates larger day-to-day price swings over that recent "
            "window; it describes past price movement and does not predict "
            "future movement."
        ),
    },
    {
        "term": "Volume Ratio",
        "slug": "volume_ratio",
        "category": "technical",
        "short_definition": (
            "A day's trading volume divided by its trailing 20-day average volume."
        ),
        "long_explanation": (
            "Compares a single day's traded volume against the average daily "
            "volume over the trailing 20 trading days, which includes that "
            "day itself. A ratio above 1 means that day's volume was above "
            "its recent average; a ratio below 1 means it was below average."
        ),
    },
    {
        "term": "Distance from 52W High",
        "slug": "high_52wk_distance",
        "category": "technical",
        "short_definition": (
            "How far the current closing price sits below the highest "
            "closing price of the trailing 52 weeks, as a percentage."
        ),
        "long_explanation": (
            "Calculated as (current close minus 52-week high) divided by the "
            "52-week high, expressed as a percentage. The figure is zero when "
            "the current close equals the 52-week high, and negative "
            "whenever the close sits below it -- a more negative figure means "
            "the current price is further below its highest closing price "
            "over the trailing year."
        ),
    },
    {
        "term": "Gross Margin Change (1Y)",
        "slug": "gross_margin_change_1y",
        "category": "margin",
        "short_definition": (
            "The change in Gross Margin, in percentage points, between the "
            "most recent reported fiscal year and the one before it."
        ),
        "long_explanation": (
            "The most recent fiscal year's Gross Margin percentage minus the "
            "prior fiscal year's, expressed in percentage points rather than "
            "a percent change, since Gross Margin is itself already a "
            "percentage. Left blank wherever Gross Margin itself is left "
            "blank for either year -- see the Gross Margin definition for "
            "when that occurs."
        ),
    },
    {
        "term": "EBITDA Margin Change (1Y)",
        "slug": "ebitda_margin_change_1y",
        "category": "margin",
        "short_definition": (
            "The change in EBITDA Margin, in percentage points, between the "
            "most recent reported fiscal year and the one before it."
        ),
        "long_explanation": (
            "The most recent fiscal year's EBITDA Margin percentage minus the "
            "prior fiscal year's, in percentage points. Left blank wherever "
            "EBITDA Margin itself is left blank for either year."
        ),
    },
    {
        "term": "Net Margin Change (1Y)",
        "slug": "net_margin_change_1y",
        "category": "margin",
        "short_definition": (
            "The change in Net Margin, in percentage points, between the "
            "most recent reported fiscal year and the one before it."
        ),
        "long_explanation": (
            "The most recent fiscal year's Net Margin percentage minus the "
            "prior fiscal year's, in percentage points."
        ),
    },
    {
        "term": "Operating Margin Change (1Y)",
        "slug": "opm_pct_change_1y",
        "category": "margin",
        "short_definition": (
            "The change in Operating Margin (OPM%), in percentage points, "
            "between the most recent reported fiscal year and the one "
            "before it."
        ),
        "long_explanation": (
            "The most recent fiscal year's Operating Margin percentage minus "
            "the prior fiscal year's, in percentage points."
        ),
    },
    {
        "term": "Revenue Growth (QoQ)",
        "slug": "revenue_growth_qoq",
        "category": "growth",
        "short_definition": (
            "The percentage change in revenue between the most recently "
            "reported quarter and the quarter immediately before it."
        ),
        "long_explanation": (
            "Quarter-over-quarter (QoQ) growth compares a company's most "
            "recently reported quarterly revenue against the quarter "
            "immediately preceding it. Because many businesses have seasonal "
            "patterns, QoQ growth can look markedly different from "
            "year-over-year growth for the same company. Left blank when the "
            "prior quarter's revenue was zero or negative, or when a prior "
            "quarter's figures are not yet available."
        ),
    },
    {
        "term": "Revenue Growth (YoY)",
        "slug": "revenue_growth_yoy",
        "category": "growth",
        "short_definition": (
            "The percentage change in revenue between the most recently "
            "reported quarter and the same quarter one year earlier."
        ),
        "long_explanation": (
            "Year-over-year (YoY) growth compares a company's most recently "
            "reported quarterly revenue against the same quarter a year "
            "earlier, which accounts for seasonal patterns that a "
            "quarter-over-quarter comparison would not. Left blank when the "
            "prior year's same quarter revenue was zero or negative, or when "
            "four quarters of prior history are not yet available."
        ),
    },
    {
        "term": "Net Profit Growth (QoQ)",
        "slug": "net_profit_growth_qoq",
        "category": "growth",
        "short_definition": (
            "The percentage change in net profit between the most recently "
            "reported quarter and the quarter immediately before it."
        ),
        "long_explanation": (
            "Quarter-over-quarter (QoQ) growth compares a company's most "
            "recently reported quarterly net profit against the quarter "
            "immediately preceding it. Left blank when the prior quarter's "
            "net profit was zero or negative, since a growth rate is not a "
            "meaningful figure from a non-positive starting point, or when a "
            "prior quarter's figures are not yet available."
        ),
    },
    {
        "term": "Net Profit Growth (YoY)",
        "slug": "net_profit_growth_yoy",
        "category": "growth",
        "short_definition": (
            "The percentage change in net profit between the most recently "
            "reported quarter and the same quarter one year earlier."
        ),
        "long_explanation": (
            "Year-over-year (YoY) growth compares a company's most recently "
            "reported quarterly net profit against the same quarter a year "
            "earlier. Left blank when the prior year's same quarter net "
            "profit was zero or negative, or when four quarters of prior "
            "history are not yet available."
        ),
    },
    {
        "term": "EPS Growth (QoQ)",
        "slug": "eps_growth_qoq",
        "category": "growth",
        "short_definition": (
            "The percentage change in diluted earnings per share between the "
            "most recently reported quarter and the quarter immediately "
            "before it."
        ),
        "long_explanation": (
            "Quarter-over-quarter (QoQ) growth in diluted earnings per share "
            "(EPS). Can differ from Net Profit Growth (QoQ) over the same "
            "period when the number of shares outstanding has changed. Left "
            "blank when the prior quarter's EPS was zero or negative, or when "
            "a prior quarter's figures are not yet available."
        ),
    },
    {
        "term": "EPS Growth (YoY)",
        "slug": "eps_growth_yoy",
        "category": "growth",
        "short_definition": (
            "The percentage change in diluted earnings per share between the "
            "most recently reported quarter and the same quarter one year "
            "earlier."
        ),
        "long_explanation": (
            "Year-over-year (YoY) growth in diluted earnings per share (EPS). "
            "Can differ from Net Profit Growth (YoY) over the same period "
            "when the number of shares outstanding has changed. Left blank "
            "when the prior year's same quarter EPS was zero or negative, or "
            "when four quarters of prior history are not yet available."
        ),
    },
    {
        "term": "PEG Ratio",
        "slug": "peg_ratio",
        "category": "valuation",
        "short_definition": (
            "P/E divided by the 3-year earnings-per-share compound annual growth rate."
        ),
        "long_explanation": (
            "The Price/Earnings to Growth (PEG) ratio divides a company's P/E "
            "by its EPS CAGR (3Y), expressed as a plain number rather than a "
            "percentage in the denominator. It is commonly used to relate a "
            "P/E multiple to the growth rate behind it, since a high P/E can "
            "look very different when accompanied by a high or low growth "
            "rate. Left blank when EPS CAGR (3Y) is itself left blank or is "
            "zero or negative -- a negative growth rate makes the ratio's "
            "sign flip in a way that is not a standard convention here."
        ),
    },
    {
        "term": "Earnings Yield",
        "slug": "earnings_yield",
        "category": "valuation",
        "short_definition": (
            "Diluted earnings per share expressed as a percentage of the "
            "current share price -- the inverse of P/E."
        ),
        "long_explanation": (
            "Earnings Yield is diluted EPS divided by the current share "
            "price, expressed as a percentage -- mathematically the inverse "
            "of P/E (100 divided by P/E gives the same figure). It is "
            "sometimes preferred over P/E for comparison purposes because it "
            "remains a well-defined number even when earnings are very small, "
            "whereas P/E can become an extreme value in that case."
        ),
    },
    {
        "term": "Price / FCF",
        "slug": "price_to_fcf",
        "category": "cash_flow",
        "short_definition": (
            "Market capitalisation divided by Free Cash Flow for the most "
            "recently reported fiscal year."
        ),
        "long_explanation": (
            "Compares a company's current total market value against the "
            "free cash flow it generated in its most recently reported "
            "fiscal year, analogous to P/E but using free cash flow instead "
            "of net profit as the denominator. Left blank when that fiscal "
            "year's Free Cash Flow was zero or negative."
        ),
    },
    {
        "term": "Dividend Yield",
        "slug": "dividend_yield",
        "category": "valuation",
        "short_definition": (
            "Dividends paid per share over the trailing 12 months, expressed "
            "as a percentage of the current share price."
        ),
        "long_explanation": (
            "Sums all per-share dividend amounts with an ex-dividend date in "
            "the trailing 12 months, then divides by the current share "
            "price, expressed as a percentage. Because it uses a trailing "
            "figure against a live share price, this figure moves with the "
            "share price even when the underlying dividend amount has not "
            "changed. Left blank for a company with no dividend recorded in "
            "the trailing 12 months."
        ),
    },
    {
        "term": "Payout Ratio",
        "slug": "payout_ratio",
        "category": "valuation",
        "short_definition": (
            "Dividends paid per share over the trailing 12 months, expressed "
            "as a percentage of diluted earnings per share."
        ),
        "long_explanation": (
            "The proportion of a company's per-share earnings paid out as "
            "dividends, calculated as trailing-12-month dividends per share "
            "divided by diluted EPS, expressed as a percentage. A figure "
            "above 100% means a company paid out more per share in dividends "
            "over that period than it earned per share. Left blank when EPS "
            "was zero or negative, or when no dividend was recorded in the "
            "trailing 12 months."
        ),
    },
    {
        "term": "Piotroski F-Score",
        "slug": "piotroski_f_score",
        "category": "composite",
        "short_definition": (
            "A 0-9 score summing nine profitability, leverage, and "
            "efficiency criteria, each worth one point if met, based on a "
            "published methodology (Piotroski, 2000)."
        ),
        "long_explanation": (
            "The Piotroski F-Score checks nine yes/no criteria against a "
            "company's two most recently reported fiscal years, covering "
            "profitability (positive return on assets, positive operating "
            "cash flow, improving return on assets, operating cash flow "
            "exceeding net profit), leverage and liquidity (a lower debt "
            "ratio, an improved current ratio, no increase in shares "
            "outstanding), and operating efficiency (an improved gross margin, "
            "an improved asset turnover), awarding one point per criterion "
            "met. This implementation uses total debt divided by total "
            "assets for the leverage criterion, since a separate long-term "
            "debt figure is not available from the underlying data source -- "
            "a disclosed variation from the original methodology's specific "
            "use of long-term debt. Left blank when two full fiscal years of "
            "reported history are not yet available."
        ),
    },
    {
        "term": "Altman Z-Score",
        "slug": "altman_z_score",
        "category": "composite",
        "short_definition": (
            "A weighted combination of five balance sheet and market-value "
            "ratios, based on a published methodology (Altman, 1968) "
            "originally developed to assess bankruptcy risk."
        ),
        "long_explanation": (
            "The Altman Z-Score combines five ratios -- working capital to "
            "total assets, retained earnings to total assets, operating "
            "profit to total assets, market capitalisation to total "
            "liabilities, and revenue to total assets -- each multiplied by a "
            "fixed weight from the original published methodology and summed. "
            "It was originally developed using data from manufacturing "
            "companies and is left blank here for banks and other financial "
            "institutions, whose financial statements are not structured "
            "around the current-asset, current-liability, and "
            "total-liabilities figures the formula needs."
        ),
    },
    {
        "term": "Graham Number",
        "slug": "graham_number",
        "category": "composite",
        "short_definition": (
            "The square root of 22.5 times diluted earnings per share times "
            "book value per share, a published formula (Benjamin Graham) "
            "intended as an upper estimate of fair value for a defensive "
            "investor."
        ),
        "long_explanation": (
            "Calculated as the square root of (22.5 x diluted EPS x book "
            "value per share), where book value per share is derived here as "
            "current share price divided by P/B. The constant 22.5 in the "
            "original published formula corresponds to a P/E of 15 and a P/B "
            "of 1.5 multiplied together. Left blank for a company reporting a "
            "loss (EPS at or below zero) or where book value per share cannot "
            "be computed, since the formula is undefined in both cases."
        ),
    },
]

GLOSSARY_BATCH_5: list[dict[str, str]] = [
    {
        "term": "50 DMA (Prev. Day)",
        "slug": "prev_sma_50",
        "category": "technical",
        "short_definition": (
            "The 50-day simple moving average as of the previous trading day, "
            "for comparing against today's value."
        ),
        "long_explanation": (
            "The same 50-day simple moving average as the 50 DMA metric, but "
            "as of the trading day before the most recent one. Exists "
            "specifically to compare yesterday's value against today's -- for "
            "instance, to identify a moving average that has just crossed "
            "another one, rather than merely already being on one side of it."
        ),
    },
    {
        "term": "200 DMA (Prev. Day)",
        "slug": "prev_sma_200",
        "category": "technical",
        "short_definition": (
            "The 200-day simple moving average as of the previous trading "
            "day, for comparing against today's value."
        ),
        "long_explanation": (
            "The same 200-day simple moving average as the 200 DMA metric, "
            "but as of the trading day before the most recent one. Exists "
            "specifically to compare yesterday's value against today's -- for "
            "instance, to identify a moving average that has just been "
            "crossed by another one, rather than merely already being on one "
            "side of it."
        ),
    },
    {
        "term": "RSI (14, Prev. Day)",
        "slug": "prev_rsi_14",
        "category": "technical",
        "short_definition": (
            "The 14-period Relative Strength Index as of the previous trading "
            "day, for comparing against today's value."
        ),
        "long_explanation": (
            "The same RSI (14) as the ordinary RSI (14) metric, but as of the "
            "trading day before the most recent one. Exists specifically to "
            "identify a change in RSI from one day to the next -- for "
            "instance, RSI moving from below a level to above it, rather than "
            "simply being above or below that level on a single day."
        ),
    },
    {
        "term": "50/200 DMA Ratio",
        "slug": "sma_ratio",
        "category": "technical",
        "short_definition": ("The 50-day moving average divided by the 200-day moving average."),
        "long_explanation": (
            "A ratio above 1 means the 50-day moving average is currently "
            "above the 200-day moving average; a ratio at or below 1 means it "
            "is at or below it. Expressed as a ratio against the fixed "
            "reference point of 1, rather than comparing the two moving "
            "averages to each other directly, so it can be used the same way "
            "any other single metric is."
        ),
    },
    {
        "term": "50/200 DMA Ratio (Prev. Day)",
        "slug": "prev_sma_ratio",
        "category": "technical",
        "short_definition": (
            "The 50/200 DMA Ratio as of the previous trading day, for "
            "comparing against today's value."
        ),
        "long_explanation": (
            "The same 50-day-to-200-day moving average ratio as the 50/200 "
            "DMA Ratio metric, but as of the trading day before the most "
            "recent one. Comparing this against today's ratio identifies "
            "whether the 50-day average has crossed the 200-day average "
            "between yesterday and today, rather than merely already being on "
            "one side of it."
        ),
    },
    {
        "term": "Net-Net Ratio (Graham)",
        "slug": "net_net_ratio",
        "category": "valuation",
        "short_definition": (
            "Current assets minus total liabilities, expressed as a "
            "percentage of market capitalisation -- Benjamin Graham's "
            '"net-net" test.'
        ),
        "long_explanation": (
            "Calculated as (total current assets minus total liabilities), "
            "divided by market capitalisation, expressed as a percentage. A "
            "positive figure means the company's current assets alone, after "
            "subtracting everything it owes, exceed the entire value the "
            "market currently places on it -- a strict, deliberately "
            "conservative test from Benjamin Graham's writing, since it "
            "excludes fixed assets and intangibles from the asset side "
            "entirely and nets them against all liabilities, not just "
            "current ones. Left blank for companies, such as banks and other "
            "financial institutions, whose balance sheets are not structured "
            "around a current-asset/total-liabilities split."
        ),
    },
]

GLOSSARY_BATCH_6: list[dict[str, str]] = [
    {
        "term": "Target Price (Mean)",
        "slug": "target_price_mean",
        "category": "analyst",
        "short_definition": (
            "The average of analyst price-estimate consensus for a company's "
            "shares, sourced from third-party data."
        ),
        "long_explanation": (
            "The arithmetic mean of individual analyst forward price estimates "
            "for a company's shares, as reported by the data provider. Each "
            "estimate represents that analyst's published view of what the "
            "share price will be over a forward period, typically 12 months. "
            "This figure is a third-party analyst estimate, not a "
            "recommendation or prediction by this platform."
        ),
    },
    {
        "term": "Target Price Upside",
        "slug": "target_upside_pct",
        "category": "analyst",
        "short_definition": (
            "The percentage difference between the mean analyst consensus "
            "estimate and the current share price."
        ),
        "long_explanation": (
            "Calculated as (mean analyst estimate minus current close) divided "
            "by current close, expressed as a percentage. A positive value "
            "means the consensus estimate is above the current price; a "
            "negative value means it is below. This figure is derived from "
            "third-party analyst estimates, not a recommendation or prediction "
            "by this platform."
        ),
    },
    {
        "term": "Analyst Coverage Count",
        "slug": "analyst_count",
        "category": "analyst",
        "short_definition": (
            "The number of analysts currently covering a company with "
            "published estimates, as reported by the data provider."
        ),
        "long_explanation": (
            "The count of individual analysts who have published an estimate "
            "or rating for a company, as reported by the data provider. A "
            "higher count generally indicates broader institutional coverage. "
            "This figure reflects third-party analyst activity, not an "
            "assessment by this platform."
        ),
    },
    {
        "term": "Analyst Positive %",
        "slug": "analyst_buy_pct",
        "category": "analyst",
        "short_definition": (
            "The percentage of covering analysts whose current recommendation "
            "is classified as positive or equivalent by the data provider."
        ),
        "long_explanation": (
            "The proportion of analysts covering a company whose most recent "
            "published recommendation is classified as positive (the most "
            "favourable category) by the data provider, expressed as a "
            "percentage of total covering analysts. This figure summarises "
            "third-party analyst opinions, not a recommendation by this "
            "platform."
        ),
    },
    {
        "term": "Analyst Rating Score",
        "slug": "mean_rating",
        "category": "analyst",
        "short_definition": (
            "The average analyst recommendation on a 1-to-5 scale where 1 is "
            "the most positive and 5 is the least positive."
        ),
        "long_explanation": (
            "Each covering analyst's recommendation is mapped to a numeric "
            "scale (1 = most positive, 2 = positive, 3 = neutral, 4 = "
            "negative, 5 = most negative) and averaged across all covering "
            "analysts. A lower value indicates a more favourable consensus. "
            "This figure summarises third-party analyst opinions, not a "
            "recommendation by this platform."
        ),
    },
    {
        "term": "Return Volatility (Std Dev)",
        "slug": "risk_volatility_std_dev",
        "category": "analyst",
        "short_definition": (
            "The standard deviation of a company's historical daily returns, "
            "as reported by the data provider's risk metrics."
        ),
        "long_explanation": (
            "A measure of the dispersion of daily price returns over a "
            "historical period, as calculated and reported by the data "
            "provider. A higher standard deviation indicates larger day-to-day "
            "return variability over that period. This figure describes past "
            "price behaviour and does not predict future movement."
        ),
    },
]

GLOSSARY_TERMS: list[dict[str, str]] = (
    GLOSSARY_BATCH_1
    + GLOSSARY_BATCH_2
    + GLOSSARY_BATCH_3
    + GLOSSARY_BATCH_4
    + GLOSSARY_BATCH_5
    + GLOSSARY_BATCH_6
)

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
