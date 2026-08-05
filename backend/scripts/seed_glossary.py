"""
Seed the glossary — BUILD_PLAN.md Prompt 8, Slice B.

Batch 1 of the glossary content plan (docs/PROMPT8_PLAN.md): 8 terms
spanning all four METRICS categories, meant to be reviewed end to end
before writing the remaining 17. Every entry's slug matches a key in
app/services/screener/metrics.py's METRICS registry exactly, on purpose
— Slice C's "every screener metric has a glossary entry" test depends on
that correspondence.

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


def _check(entry: dict[str, str]) -> None:
    for field in ("short_definition", "long_explanation"):
        hits = find_forbidden_phrases(entry[field])
        if hits:
            raise ValueError(
                f"{entry['slug']}.{field} contains forbidden phrase(s) {hits} -- "
                "content must stay strictly definitional (BUILD_PLAN.md Prompt 8)."
            )


db = SessionLocal()

for entry in GLOSSARY_BATCH_1:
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
print(f"Seeded {len(GLOSSARY_BATCH_1)} glossary terms (batch 1). Total rows in DB: {count}")
db.close()
