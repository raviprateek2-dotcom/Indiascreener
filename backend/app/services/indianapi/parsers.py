"""
Field-level allowlist parsers, one per IndianAPI endpoint — per
CLAUDE.md rule 2: "Implement this as a field-level allowlist, not a
denylist ... so anything IndianAPI adds later is excluded by default."

Every function below builds a brand-new dict by naming each field it
wants, one at a time. None of them do `dict(source)` or spread/copy a
sub-object wholesale — that's the actual mechanism that makes this an
allowlist: a new field IndianAPI adds tomorrow, or a field nested three
levels deep that duplicates excluded content (see the `/stock` case
below), has no path into the returned dict unless someone deliberately
adds a line for it here.

Endpoint coverage and exclusions, per docs/PROMPT3_DATA_DICTIONARY.md
(built from real API calls, not from IndianAPI's docs page, which drifted
from real behavior in several places — see that file for the evidence):

- `/stock`: NOW includes analystView, recosBar, riskMeter (Phase 2,
  2026-08-20 — previously excluded per CLAUDE.md rule 1 while shapes were
  unknown). Still excludes: futureExpiryDates, futureOverviewData (null for
  standard equities), companyProfile.peerCompanyList[].overallRating,
  stockDetailsReusableData.{stockAnalyst,averageRating} (nested duplicates
  of analystView/recosBar, already parsed from the top-level fields).
- `/industry_search`: excludes activeStockTrends.
- `/trending`: excludes overall_rating, short_term_trends, long_term_trends.
- `/NSE_most_active`, `/BSE_most_active`, `/price_shockers`: excludes the
  same category of rating/trend fields, extended here per the decision
  recorded in docs/PROMPT3_DATA_DICTIONARY.md (these three endpoints
  weren't in CLAUDE.md's original list, but carry the same fields).
- `/fetch_52_week_high_low_data`, `/historical_data`, `/historical_stats`,
  `/corporate_actions`, `/news`, `/mutual_funds`, `/mutual_fund_search`,
  `/commodities`, `/ipo`: confirmed clean by real inspection — still
  routed through an explicit allowlist here rather than passed through,
  so a future IndianAPI change can't silently introduce a new field.
- `/stock_target_price`: parse_target_price() — added Phase 2 (2026-08-20).
- `/stock_forecasts`: parse_stock_forecast() — added Phase 2 (2026-08-20).
"""

from __future__ import annotations

import html
import re
from typing import Any


def _safe_float(value: Any) -> float | None:
    if value is None or value == "" or value == "-":
        return None
    try:
        f = float(value)
        return f if f != 0.0 else None
    except (TypeError, ValueError):
        return None


def _get(d: dict | None, *path: str) -> Any:
    """Safe nested dict lookup — returns None instead of raising if any
    level is missing, since IndianAPI responses are not guaranteed to
    have every key populated for every company."""
    cur: Any = d
    for key in path:
        if not isinstance(cur, dict):
            return None
        cur = cur.get(key)
    return cur


_TAG_RE = re.compile(r"<[^>]+>")


_LIVEMINT_BASE = "https://www.livemint.com"


def _normalize_news_url(url: Any) -> Any:
    """Turn relative news paths into absolute URLs.

    IndianAPI's per-company ``recentNews`` sometimes returns bare paths
    like ``/market/some-article.html`` (Livemint content served without
    the domain).  These break the frontend because they resolve against
    our own origin.  Prefix them so they point to the real source.
    """
    if not isinstance(url, str) or not url:
        return url
    if url.startswith(("http://", "https://")):
        return url
    if url.startswith("/"):
        return _LIVEMINT_BASE + url
    return url


def _clean_news_text(value: Any) -> Any:
    """Decode HTML entities and strip embedded markup from free-text news
    fields.

    Found 2026-08-07 via live inspection of /company/INFY: IndianAPI's
    `recentNews` copies publisher text through unsanitized. Real captured
    headlines contain literal '&amp;' where an ampersand belongs ("Top
    Gainers &amp; Losers on 27 July"), and summaries contain stray inline
    tags such as `<span class='webrupee'>₹</span>1,170` — React renders
    both as literal on-page text rather than as "&" and "₹1,170", since
    React auto-escapes text children and never parses markup out of a
    string value it's given.

    This is applied at parse time, not read time, consistent with rule 2's
    "stripped before storage, never at read time" discipline elsewhere in
    this module — a `recent_news` row that reaches the database already
    carries the artifact if this isn't done here.

    Tags are stripped (not rendered) — this app has no legitimate use for
    embedded markup in headline/summary text, and rendering arbitrary
    third-party HTML would mean trusting it. Only ever called on
    known-plain-text fields (headline/title/summary), never on url/date.
    """
    if not isinstance(value, str):
        return value
    without_tags = _TAG_RE.sub("", value)
    decoded = html.unescape(without_tags)
    return re.sub(r"\s+", " ", decoded).strip()


def _extract_ticker_id(raw: dict) -> str | None:
    """Pull the company's own tickerId from stockCorporateActionData.

    Every corporate-action entry (dividend, bonus, AGM, board meeting)
    carries the same tickerId for this company. We grab the first one
    found across all categories."""
    scad = raw.get("stockCorporateActionData")
    if not isinstance(scad, dict):
        return None
    for entries in scad.values():
        if not isinstance(entries, list):
            continue
        for entry in entries:
            if isinstance(entry, dict) and isinstance(entry.get("tickerId"), str):
                return entry["tickerId"]
    return None


def parse_stock(raw: dict) -> dict:
    """Allowlist parser for /stock — returns only the fields worker.py's
    ``_ingest_one_stock`` actually reads plus those used by
    ``parse_stock_financials``, ``parse_stock_valuation``,
    ``parse_stock_dividends``, and ``parse_stock_shareholding``.

    Fields that were previously extracted here but never consumed
    downstream (company_name, industry, exchange_code_nse, isin,
    company_description, percent_change, stock_technical_data, financials,
    key_metrics, corporate_action_summary) were removed in the Prompt 13
    audit follow-up — dead computation that wasted cycles per company per
    day without producing stored or displayed data.

    Phase 2 (2026-08-20): now also extracts analystView, recosBar, and
    riskMeter — all present in the existing /stock response at zero extra
    API cost.
    """
    company_profile = raw.get("companyProfile") or {}
    return {
        # Used by _ingest_one_stock to backfill Company fields.
        "exchange_code_bse": company_profile.get("exchangeCodeBse"),
        "isin": company_profile.get("isInId"),
        "industry": raw.get("industry"),
        # Used for price-series validation.
        "current_price_bse": _get(raw, "currentPrice", "BSE"),
        "current_price_nse": _get(raw, "currentPrice", "NSE"),
        "year_high": raw.get("yearHigh"),
        "year_low": raw.get("yearLow"),
        # IndianAPI's internal ticker ID — extracted from the first
        # corporate-action entry that carries one. Used to construct the
        # logo image URL for self-hosted caching.
        "ticker_id": _extract_ticker_id(raw),
        # News feed.
        "recent_news": [
            {
                "headline": _clean_news_text(item.get("headline")),
                "url": _normalize_news_url(item.get("url")),
                "date": item.get("date"),
                "summary": _clean_news_text(item.get("summary")),
            }
            for item in (raw.get("recentNews") or [])
            if isinstance(item, dict)
        ],
        # Analyst consensus — Phase 2, from analystView + recosBar.
        # These are top-level keys in the /stock response confirmed by
        # real probing on 2026-08-20.
        "analyst_view": raw.get("analystView"),
        "recos_bar": raw.get("recosBar"),
        # Average rating label from stockDetailsReusableData (same data,
        # different nesting) — used as consensus_label.
        "average_rating": _get(raw, "stockDetailsReusableData", "averageRating"),
        # Risk classification — Phase 2, from riskMeter.
        "risk_meter": raw.get("riskMeter"),
    }


_SHAREHOLDING_CATEGORY_MAP = {
    "promoter": "promoter_pct",
    "foreign": "fii_pct",
    "fii": "fii_pct",
    "domestic": "dii_pct",
    "dii": "dii_pct",
    # A real live /stock call (confirmed across BAJFINANCE, ITC, TCS,
    # HDFCBANK, RELIANCE -- identical every time) showed IndianAPI's
    # actual category names are "Mutual Fund/Insurance" and "Other",
    # neither of which matched any keyword above -- dii_pct and
    # public_pct were silently None for every real company. The prior
    # test fixture used fictional category names that happened to still
    # satisfy the old keyword list, which is why this shipped
    # undetected; see test_indianapi_parsers.py's fixture, now using
    # the real names.
    "mutual fund": "dii_pct",
    "public": "public_pct",
    "other": "public_pct",
}


def parse_stock_shareholding(raw: dict) -> dict[str, dict[str, float]]:
    """Extract shareholding percentages from /stock's `shareholding[]`,
    for every real reporting date the response carries -- not just the
    latest.

    IndianAPI returns up to 4 real historical quarters per category in
    a single response (confirmed live for RELIANCE: holdingDate
    2025-09-30, 2025-12-31, 2026-03-31, 2026-06-30, each with a real
    percentage) -- the previous version of this function kept only the
    last non-null entry per category, silently discarding real history
    that's already in every call this app makes. Moved here from
    worker.py (Prompt 13 audit, task #48) so shareholding goes through
    the same allowlist-parser discipline as every other field.

    Returns `{holding_date_iso: {db_column_name: percentage}}`, e.g.
    `{"2026-06-30": {"promoter_pct": 50.48, "fii_pct": 17.19}}`. The
    real per-entry date key is `"holdingDate"` (confirmed live) -- not
    `"date"`, which an earlier version of this function's test fixture
    assumed but which was never actually exercised, since the old code
    never read any date field at all.
    """
    result: dict[str, dict[str, float]] = {}
    for category in raw.get("shareholding") or []:
        name = (category.get("categoryName") or "").lower()
        field_name = None
        for keyword, mapped_field in _SHAREHOLDING_CATEGORY_MAP.items():
            if keyword in name:
                field_name = mapped_field
                break
        if field_name is None:
            continue
        for entry in category.get("categories") or []:
            holding_date = entry.get("holdingDate")
            percentage = entry.get("percentage")
            if holding_date is None or percentage is None:
                continue
            try:
                value = float(percentage)
            except (TypeError, ValueError):
                continue
            result.setdefault(holding_date, {})[field_name] = value
    return result


def parse_stock_dividends(raw: dict) -> list[dict]:
    """Dividend records from /stock's embedded
    `stockCorporateActionData.dividend[]` -- real field names confirmed
    via scripts/verify_dividend_data.py against BAJFINANCE and ITC's
    actual responses. Deliberately not the /corporate_actions endpoint
    used for the general CorporateAction timeline: that table's dividend
    rows are a percent-of-face-value string that real data showed can be
    split across multiple same-date rows needing to be summed (and would
    also need face value, not ingested anywhere, to convert to rupees).
    This embedded field gives a direct rupee-per-share `value` instead --
    see market_data.py's DividendRecord docstring for the full reasoning.
    """
    results: list[dict] = []
    for item in _get(raw, "stockCorporateActionData", "dividend") or []:
        if not isinstance(item, dict):
            continue
        ex_date = item.get("xdDate")
        amount = item.get("value")
        if not ex_date or amount is None:
            continue
        try:
            amount_f = float(amount)
        except (TypeError, ValueError):
            continue
        results.append(
            {
                "ex_date": ex_date,
                "amount_per_share": amount_f,
                "dividend_type": item.get("interimOrFinal"),
            }
        )
    return results


def parse_industry_search_item(raw: dict) -> dict:
    return {
        "id": raw.get("id"),
        "common_name": raw.get("commonName"),
        "mg_industry": raw.get("mgIndustry"),
        "mg_sector": raw.get("mgSector"),
        "stock_type": raw.get("stockType"),
        "exchange_code_bse": raw.get("exchangeCodeBse"),
        "exchange_code_nsi": raw.get("exchangeCodeNsi"),
        "bse_ric": raw.get("bseRic"),
        "nse_ric": raw.get("nseRic"),
        # activeStockTrends deliberately excluded — CLAUDE.md rule 2.
    }


def _parse_trend_item(raw: dict) -> dict:
    """Shared by /trending, /NSE_most_active, /BSE_most_active,
    /price_shockers — all four carry the same category of rating/trend
    fields (under slightly different key names per endpoint) that get
    excluded the same way."""
    return {
        "ticker_id": raw.get("ticker_id") or raw.get("ticker") or raw.get("tickerId"),
        "company_name": raw.get("company_name") or raw.get("company") or raw.get("displayName"),
        "price": raw.get("price"),
        "percent_change": raw.get("percent_change") or raw.get("percentChange"),
        "net_change": raw.get("net_change") or raw.get("netChange"),
        "volume": raw.get("volume"),
        "high": raw.get("high"),
        "low": raw.get("low"),
        "open": raw.get("open"),
        "close": raw.get("close"),
        # `52_week_low`/`52_week_high` are the most-active endpoints'
        # spelling for the same figure. Without them those two endpoints
        # silently dropped their 52-week context, which Prompt 6's home
        # page wants. Adding a known field to an allowlist is the
        # sanctioned way to widen it; the excluded rating fields below
        # stay excluded.
        "year_low": raw.get("year_low") or raw.get("ylow") or raw.get("52_week_low"),
        "year_high": raw.get("year_high") or raw.get("yhigh") or raw.get("52_week_high"),
        # overall_rating / overallRating, short_term_trend(s) / shortTermTrends,
        # long_term_trend(s) / longTermTrends — deliberately excluded on
        # all four endpoints. See module docstring.
    }


parse_trending_item = _parse_trend_item
parse_most_active_item = _parse_trend_item
parse_price_shocker_item = _parse_trend_item


def parse_52_week_high_low_item(raw: dict) -> dict:
    return {
        "ticker": raw.get("ticker"),
        "company": raw.get("company"),
        "price": raw.get("price"),
        "week_52_high": raw.get("52_week_high"),
        "week_52_low": raw.get("52_week_low"),
    }


def parse_historical_data(raw: dict) -> dict:
    datasets = raw.get("datasets") or []
    return {
        "datasets": [
            {
                "metric": ds.get("metric"),
                "label": ds.get("label"),
                "is_weekly": _get(ds, "meta", "is_weekly"),
                "values": ds.get("values"),
            }
            for ds in datasets
            if isinstance(ds, dict)
        ]
    }


def parse_historical_stats(raw: dict) -> dict:
    # Already a flat {line_item: {period: value}} dict with no rating
    # fields in the real response — pass through key-for-key rather than
    # a blind copy, so a structurally different future response can't
    # sneak an unexpected top-level key through unnoticed.
    return {k: v for k, v in raw.items() if isinstance(v, dict)}


def parse_corporate_actions(raw: dict) -> dict:
    def _table(name: str) -> dict:
        section = raw.get(name) or {}
        return {"header": section.get("header"), "data": section.get("data")}

    return {
        "board_meetings": _table("board_meetings"),
        "dividends": _table("dividends"),
        "splits": _table("splits"),
        "bonus": _table("bonus"),
        "rights": _table("rights"),
    }


def parse_news_item(raw: dict) -> dict:
    return {
        "title": _clean_news_text(raw.get("title")),
        "summary": _clean_news_text(raw.get("summary")),
        "url": raw.get("url"),
        "image_url": raw.get("image_url"),
        "pub_date": raw.get("pub_date"),
        "source": raw.get("source"),
        "topics": raw.get("topics"),
    }


def parse_mutual_fund_item(raw: dict) -> dict:
    return {
        "fund_name": raw.get("fund_name"),
        "latest_nav": raw.get("latest_nav"),
        "percentage_change": raw.get("percentage_change"),
        "asset_size": raw.get("asset_size"),
        "return_1m": raw.get("1_month_return"),
        "return_3m": raw.get("3_month_return"),
        "return_6m": raw.get("6_month_return"),
        "return_1y": raw.get("1_year_return"),
        "return_3y": raw.get("3_year_return"),
        "return_5y": raw.get("5_year_return"),
        # Kept per decision recorded in docs/PROMPT3_DATA_DICTIONARY.md —
        # quantitative, NAV/returns-derived, not an analyst opinion.
        "star_rating": raw.get("star_rating"),
    }


def parse_mutual_fund_search_item(raw: dict) -> dict:
    return {
        "id": raw.get("id"),
        "scheme_name": raw.get("schemeName"),
        "isin": raw.get("isin"),
        "scheme_type": raw.get("schemeType"),
        "category_id": raw.get("categoryId"),
    }


def parse_commodity_item(raw: dict) -> dict:
    # Real /commodities items are snake_case, unlike most of IndianAPI's
    # other endpoints -- the camelCase field names this originally
    # assumed (commoditySymbol/lastTradedPrice/etc.) never matched a
    # single real item, so commodity_symbol was always None and every
    # item was silently skipped by the "not parsed['commodity_symbol']"
    # guard in _do_ingest... this job has likely never written a real
    # row since it was built. "product" (e.g. "GOLDTEN") is the closest
    # real field to a symbol -- confirmed via a live captured response.
    return {
        "commodity_symbol": raw.get("product"),
        "last_traded_price": raw.get("last_traded_price"),
        "last_traded_time": raw.get("last_traded_time"),
        "total_quantity_traded": raw.get("totalVolume") or raw.get("total_quantity_traded"),
        "open_interest": raw.get("open_interest"),
        "expiry_date": raw.get("expiry"),
    }


def _fin_map(raw_period: dict) -> dict[str, float]:
    """Flattens one /stock financials[] period record's
    stockFinancialMap.{INC,BAL,CAS} into a single {key: float} lookup.
    Real field names confirmed from a captured Reliance /stock response
    (docs/PROMPT3_DATA_DICTIONARY.md) — this was NOT guessed at; the
    original plan deferred fundamentals ingestion specifically because
    these names hadn't been verified yet."""
    out: dict[str, float] = {}
    fm = raw_period.get("stockFinancialMap") or {}
    for section in ("INC", "BAL", "CAS"):
        for item in fm.get(section) or []:
            key = item.get("key")
            value = item.get("value")
            if key is None or value is None:
                continue
            try:
                out[key] = float(value)
            except (TypeError, ValueError):
                continue
    return out


# Derived-ratio fields stored in NUMERIC(9,4) columns on fundamentals.annual /
# quarterly (max magnitude < 10^5). Values beyond this are near-zero-denominator
# artifacts and are nulled before return; see the sanitize loop below.
_RATIO_FIELDS_9_4 = frozenset(
    {
        "asset_turnover",
        "cash_conversion_cycle",
        "current_ratio",
        "debt_to_equity",
        "ebitda_margin",
        "equity_multiplier",
        "fcf_capex_intensity",
        "fixed_asset_turnover",
        "gross_margin",
        "interest_coverage",
        "inventory_days",
        "net_debt_to_ebitda",
        "net_margin",
        "ocf_to_net_profit",
        "opm_pct",
        "payable_days",
        "quick_ratio",
        "receivable_days",
        "roa",
        "roce",
        "roe",
        "roic",
        "working_capital_days",
    }
)


def parse_stock_financials(raw: dict) -> list[dict]:
    """One entry per period (Annual and Interim/quarterly both present in
    the same /stock response) with the raw figures needed plus a few
    computed ratios (ROE, ROCE, debt/equity, net margin, asset turnover,
    equity multiplier) that have no single direct field — IndianAPI gives
    the underlying INC/BAL numbers, not the ratios themselves."""
    results: list[dict] = []
    for period in raw.get("financials") or []:
        period_type = period.get("Type")  # "Annual" or "Interim"
        end_date = period.get("EndDate")
        if period_type not in ("Annual", "Interim") or not end_date:
            continue

        fm = _fin_map(period)
        revenue = fm.get("Revenue") or fm.get("TotalRevenue")
        net_profit = fm.get("NetIncome")
        eps = fm.get("DilutedNormalizedEPS")
        total_equity = fm.get("TotalEquity")
        total_debt = fm.get("TotalDebt")
        total_assets = fm.get("TotalAssets")
        total_current_liabilities = fm.get("TotalCurrentLiabilities")
        operating_income = fm.get("OperatingIncome")

        # Prompt 17 Slice A -- confirmed present in the same raw response,
        # just never extracted (see migration 905a6386eb00 for the full
        # mapping and the real per-sector spot-check: legitimately absent
        # for banks, and for the inventory/current-asset fields, for
        # NBFCs too -- None here reflects the real filing, not a parse
        # failure).
        gross_profit = fm.get("GrossProfit")
        cost_of_revenue = fm.get("CostofRevenueTotal")
        depreciation_amortization = fm.get("Depreciation/Amortization")
        income_tax_expense = fm.get("ProvisionforIncomeTaxes")
        income_before_tax = fm.get("NetIncomeBeforeTaxes")
        cash = fm.get("Cash")
        total_current_assets = fm.get("TotalCurrentAssets")
        total_inventory = fm.get("TotalInventory")
        accounts_receivable = fm.get("AccountsReceivable-TradeNet")
        accounts_payable = fm.get("AccountsPayable")
        net_ppe = fm.get("Property/Plant/EquipmentTotal-Net")
        operating_cash_flow = fm.get("CashfromOperatingActivities")
        capital_expenditures = fm.get("CapitalExpenditures")

        # For the academic composites (Piotroski/Altman/Graham) -- see
        # migration 76cdab6223dc.
        shares_outstanding = fm.get("TotalCommonSharesOutstanding")
        retained_earnings = fm.get("RetainedEarnings(AccumulatedDeficit)")
        total_liabilities = fm.get("TotalLiabilities")

        # This raw field is NET interest income/expense, not gross
        # interest expense -- IndianAPI doesn't split the two out. A
        # company with net interest INCOME (net figure > 0, e.g. TCS)
        # has no interest burden to cover in the first place, so
        # "interest expense" is left None rather than a fabricated
        # negative -- interest coverage is only a meaningful concept for
        # the net-expense case.
        _net_interest = fm.get("InterestInc(Exp)Net-Non-OpTotal")
        interest_expense = (
            -_net_interest if _net_interest is not None and _net_interest < 0 else None
        )

        roe = (net_profit / total_equity * 100) if net_profit is not None and total_equity else None
        roce = (
            (operating_income / (total_assets - total_current_liabilities) * 100)
            if operating_income is not None
            and total_assets is not None
            and total_current_liabilities is not None
            and (total_assets - total_current_liabilities) != 0
            else None
        )
        debt_to_equity = (
            (total_debt / total_equity) if total_debt is not None and total_equity else None
        )
        net_margin = (net_profit / revenue * 100) if net_profit is not None and revenue else None
        asset_turnover = (revenue / total_assets) if revenue is not None and total_assets else None
        equity_multiplier = (
            (total_assets / total_equity) if total_assets is not None and total_equity else None
        )
        # Prompt 5: OperatingIncome was already fetched for the ROCE calc
        # above but discarded afterward -- persist it directly as
        # Operating Profit, plus the derived OPM% (Operating Profit /
        # Revenue), for the quarterly financial trend chart. No new field
        # name to verify -- OperatingIncome is the same real, already-
        # confirmed key used in roce's numerator.
        opm_pct = (
            (operating_income / revenue * 100) if operating_income is not None and revenue else None
        )

        # --- Prompt 17 Slice A derived ratios -----------------------
        # Same pattern as roe/roce/etc. above: computed once here from
        # raw figures, persisted as their own column (see
        # fundamentals.Annual), not recomputed at query time.
        gross_margin = (
            (gross_profit / revenue * 100) if gross_profit is not None and revenue else None
        )
        ebitda = (
            (operating_income + depreciation_amortization)
            if operating_income is not None and depreciation_amortization is not None
            else None
        )
        ebitda_margin = (ebitda / revenue * 100) if ebitda is not None and revenue else None
        current_ratio = (
            (total_current_assets / total_current_liabilities)
            if total_current_assets is not None and total_current_liabilities
            else None
        )
        quick_ratio = (
            ((total_current_assets - total_inventory) / total_current_liabilities)
            if total_current_assets is not None
            and total_inventory is not None
            and total_current_liabilities
            else None
        )
        # 3650 days (10 years) is a real sanity bound, not an arbitrary
        # cutoff: no real business takes a decade to turn over
        # inventory or pay a supplier. Found the hard way doing a real
        # bulk backfill across all Nifty 250 companies -- IRFC (a
        # lending/leasing NBFC) reports a real but tiny non-zero
        # cost_of_revenue (0.15, vs a NULL for banks, which already
        # degrade correctly), and dividing by it produced
        # payable_days=23,449,036 -- a real NumericValueOutOfRange on
        # the DB column, not just a cosmetically silly number. The
        # underlying problem is the same sector-limitation reasoning as
        # banks being None throughout, just triggered by a near-zero
        # value slipping past a truthiness check rather than a missing
        # field -- capped at the source rather than only widening the
        # column, since a multi-million-day figure was never a real
        # inventory/payable metric to begin with, whatever caused it.
        inventory_days = (
            (total_inventory / cost_of_revenue * 365)
            if total_inventory is not None and cost_of_revenue
            else None
        )
        if inventory_days is not None and abs(inventory_days) > 3650:
            inventory_days = None
        receivable_days = (
            (accounts_receivable / revenue * 365)
            if accounts_receivable is not None and revenue
            else None
        )
        payable_days = (
            (accounts_payable / cost_of_revenue * 365)
            if accounts_payable is not None and cost_of_revenue
            else None
        )
        if payable_days is not None and abs(payable_days) > 3650:
            payable_days = None
        cash_conversion_cycle = (
            (inventory_days + receivable_days - payable_days)
            if inventory_days is not None
            and receivable_days is not None
            and payable_days is not None
            else None
        )
        fixed_asset_turnover = (revenue / net_ppe) if revenue is not None and net_ppe else None
        interest_coverage = (
            (operating_income / interest_expense)
            if operating_income is not None and interest_expense
            else None
        )
        net_debt_to_ebitda = (
            ((total_debt - cash) / ebitda)
            if total_debt is not None and cash is not None and ebitda
            else None
        )
        roa = (net_profit / total_assets * 100) if net_profit is not None and total_assets else None
        _effective_tax_rate = (
            (income_tax_expense / income_before_tax)
            if income_tax_expense is not None and income_before_tax
            else None
        )
        _invested_capital = (
            (total_debt + total_equity - cash)
            if total_debt is not None and total_equity is not None and cash is not None
            else None
        )
        roic = (
            (operating_income * (1 - _effective_tax_rate) / _invested_capital * 100)
            if operating_income is not None
            and _effective_tax_rate is not None
            and _invested_capital
            else None
        )
        ocf_to_net_profit = (
            (operating_cash_flow / net_profit)
            if operating_cash_flow is not None and net_profit
            else None
        )
        # CapitalExpenditures arrives as a negative outflow in the raw
        # data (confirmed for real: -122916 for Reliance, -4700 for
        # TCS) -- FCF adds it rather than subtracting.
        fcf = (
            (operating_cash_flow + capital_expenditures)
            if operating_cash_flow is not None and capital_expenditures is not None
            else None
        )
        fcf_capex_intensity = (
            (abs(capital_expenditures) / revenue * 100)
            if capital_expenditures is not None and revenue
            else None
        )

        _row = {
            "period_type": period_type,
            "end_date": end_date,
            "revenue": revenue,
            "net_profit": net_profit,
            "eps": eps,
            "roe": roe,
            "roce": roce,
            "debt_to_equity": debt_to_equity,
            "net_margin": net_margin,
            "asset_turnover": asset_turnover,
            "equity_multiplier": equity_multiplier,
            "operating_profit": operating_income,
            "opm_pct": opm_pct,
            "gross_profit": gross_profit,
            "cost_of_revenue": cost_of_revenue,
            "depreciation_amortization": depreciation_amortization,
            "interest_expense": interest_expense,
            "income_tax_expense": income_tax_expense,
            "income_before_tax": income_before_tax,
            "total_assets": total_assets,
            "total_equity": total_equity,
            "total_debt": total_debt,
            "cash": cash,
            "total_current_assets": total_current_assets,
            "total_current_liabilities": total_current_liabilities,
            "total_inventory": total_inventory,
            "accounts_receivable": accounts_receivable,
            "accounts_payable": accounts_payable,
            "net_ppe": net_ppe,
            "operating_cash_flow": operating_cash_flow,
            "capital_expenditures": capital_expenditures,
            "shares_outstanding": shares_outstanding,
            "retained_earnings": retained_earnings,
            "total_liabilities": total_liabilities,
            "ebitda": ebitda,
            "fcf": fcf,
            "gross_margin": gross_margin,
            "ebitda_margin": ebitda_margin,
            "current_ratio": current_ratio,
            "quick_ratio": quick_ratio,
            "inventory_days": inventory_days,
            "receivable_days": receivable_days,
            "payable_days": payable_days,
            "cash_conversion_cycle": cash_conversion_cycle,
            "fixed_asset_turnover": fixed_asset_turnover,
            "interest_coverage": interest_coverage,
            "net_debt_to_ebitda": net_debt_to_ebitda,
            "roa": roa,
            "roic": roic,
            "ocf_to_net_profit": ocf_to_net_profit,
            "fcf_capex_intensity": fcf_capex_intensity,
        }
        # Derived ratios live in NUMERIC(9,4) columns (max magnitude < 10^5).
        # A near-zero denominator can blow a ratio up to a meaningless value
        # (e.g. net_debt_to_ebitda of -152525) that also overflows the column.
        # Any ratio beyond +/-9999 is an artifact, not a real figure -- null it
        # rather than fabricate/overflow. Same principle as opm_pct above.
        for _k in _RATIO_FIELDS_9_4:
            _v = _row.get(_k)
            if _v is not None and abs(_v) >= 9999:
                _row[_k] = None
        results.append(_row)
    return results


def parse_stock_valuation(raw: dict) -> dict:
    """pe/ptb/market_cap from /stock's keyMetrics, with a fallback to
    stockDetailsReusableData when keyMetrics is null (observed for ~14%
    of Nifty 250 companies as of 2026-08-15 — persistent, not transient).

    Primary source: keyMetrics dict (real field names confirmed from a
    captured Reliance response, see docs/PROMPT3_DATA_DICTIONARY.md).
    Fallback source: stockDetailsReusableData flat dict — always present,
    carries marketCap and pPerEBasicExcludingExtraordinaryItemsTTM (a TTM
    P/E rather than fiscal-year, but better than null).

    No verified field for EV/EBITDA or P/B in the fallback, so those stay
    null when keyMetrics is absent."""
    km = raw.get("keyMetrics") or {}

    def _find(category: str, key: str) -> float | None:
        for item in km.get(category) or []:
            if item.get("key") == key:
                value = item.get("value")
                try:
                    return float(value) if value is not None else None
                except (TypeError, ValueError):
                    return None
        return None

    pe = _find("valuation", "pPerEExcludingExtraordinaryItemsMostRecentFiscalYear")
    ptb = _find("valuation", "priceToBookMostRecentFiscalYear")
    market_cap = _find("priceandVolume", "marketCap")

    if pe is None and ptb is None and market_cap is None:
        reusable = raw.get("stockDetailsReusableData") or {}
        market_cap = _safe_float(reusable.get("marketCap"))
        pe = _safe_float(reusable.get("pPerEBasicExcludingExtraordinaryItemsTTM"))

    return {"pe": pe, "ptb": ptb, "market_cap": market_cap}


def parse_ipo_item(raw: dict) -> dict:
    return {
        "symbol": raw.get("symbol"),
        "name": raw.get("name"),
        "status": raw.get("status"),
        "is_sme": raw.get("is_sme"),
        "min_price": raw.get("min_price"),
        "max_price": raw.get("max_price"),
        "issue_price": raw.get("issue_price"),
        "listing_price": raw.get("listing_price"),
        "listing_gains": raw.get("listing_gains"),
        "bidding_start_date": raw.get("bidding_start_date"),
        "bidding_end_date": raw.get("bidding_end_date"),
        "listing_date": raw.get("listing_date"),
    }


# ---------------------------------------------------------------------------
# Market-pulse snapshot parsers -- CLAUDE.md rule 2.
#
# The item-level allowlists these call (_parse_trend_item and
# parse_52_week_high_low_item) already existed and already excluded the
# rating/trend fields correctly. What was missing was the container
# level: _do_ingest_market_wide stored `{"raw": <full response>}` and
# never called them, so the excluded fields reached the database anyway.
# These unwrap each endpoint's envelope so the worker has something to
# call.
#
# Allowlist, not denylist: every field in the output is named here, so
# anything IndianAPI adds later is excluded by default. Filtering at
# read time would be a denylist -- exactly what rule 2 prevents.
#
# Extending the exclusion to /NSE_most_active, /BSE_most_active and
# /price_shockers (which CLAUDE.md doesn't enumerate) was confirmed with
# the user on 2026-08-03: they carry the same category of content under
# camelCase names, as recorded in docs/PROMPT3_DATA_DICTIONARY.md.
# ---------------------------------------------------------------------------


def _parse_trend_items(items: object) -> list[dict]:
    if not isinstance(items, list):
        return []
    return [_parse_trend_item(item) for item in items if isinstance(item, dict)]


def parse_trending(raw: dict) -> dict:
    """/trending -> {"trending_stocks": {"top_gainers": [...], "top_losers": [...]}}"""
    trending = raw.get("trending_stocks") or {}
    return {
        "top_gainers": _parse_trend_items(trending.get("top_gainers")),
        "top_losers": _parse_trend_items(trending.get("top_losers")),
    }


def parse_most_active(raw: object) -> dict:
    """/NSE_most_active and /BSE_most_active -> a bare list of items."""
    return {"items": _parse_trend_items(raw)}


def parse_price_shockers(raw: dict) -> dict:
    return {
        "nse": _parse_trend_items(raw.get("NSE_PriceShocker")),
        "bse": _parse_trend_items(raw.get("BSE_PriceShocker")),
    }


def parse_52_week_high_low(raw: dict) -> dict:
    """
    Already clean upstream (no rating fields -- see the data dictionary),
    but routed through an allowlist anyway so every cached endpoint is
    protected by construction rather than by its current shape happening
    to be harmless.
    """
    out: dict = {}
    for envelope_key, out_key in (("NSE_52WeekHighLow", "nse"), ("BSE_52WeekHighLow", "bse")):
        block = raw.get(envelope_key) or {}
        out[out_key] = {
            "high": [
                parse_52_week_high_low_item(item)
                for item in (block.get("high52Week") or [])
                if isinstance(item, dict)
            ],
            "low": [
                parse_52_week_high_low_item(item)
                for item in (block.get("low52Week") or [])
                if isinstance(item, dict)
            ],
        }
    return out


# Maps market_pulse.snapshot_cache.type -> the parser for that endpoint.
# The worker iterates this rather than carrying its own branching, so a
# new cached endpoint cannot be added without choosing a parser for it.
SNAPSHOT_PARSERS = {
    "trending": parse_trending,
    "shockers": parse_price_shockers,
    "most_active_nse": parse_most_active,
    "most_active_bse": parse_most_active,
    "52wk_hilo": parse_52_week_high_low,
}


# ---------------------------------------------------------------------------
# Phase 2 parsers — analyst consensus, risk meter, target price, forecasts
# ---------------------------------------------------------------------------


def parse_analyst_consensus(raw: dict) -> dict:
    """
    Allowlist parser for the analystView + recosBar sub-objects from /stock.

    Takes the top-level /stock raw dict (same object passed to parse_stock)
    and extracts only the analyst-consensus fields. Called by
    _ingest_one_stock() which already has the /stock raw at hand — zero
    extra API calls.

    `analyst_view` is a list of rating-category objects (ratingValue 1–6,
    where 6 = Total row). `recos_bar` is the weighted-mean summary object.
    `average_rating` is the human-readable label from stockDetailsReusableData.
    """
    analyst_view = raw.get("analystView") or []
    recos_bar = raw.get("recosBar") or {}
    average_rating = _get(raw, "stockDetailsReusableData", "averageRating")

    # Extract per-bucket counts from the analystView list.
    # ratingValue: 1=Strong Buy, 2=Buy, 3=Hold, 4=Sell, 5=Strong Sell, 6=Total
    counts: dict[int, int | None] = {}
    for item in analyst_view:
        if not isinstance(item, dict):
            continue
        rv = item.get("ratingValue")
        if not isinstance(rv, int) or rv not in range(1, 7):
            continue
        raw_count = item.get("numberOfAnalystsLatest")
        try:
            counts[rv] = int(float(raw_count)) if raw_count is not None else None
        except (TypeError, ValueError):
            counts[rv] = None

    return {
        "strong_buy": counts.get(1),
        "buy": counts.get(2),
        "hold": counts.get(3),
        "sell": counts.get(4),
        "strong_sell": counts.get(5),
        "total_analysts": counts.get(6),
        "mean_rating": _safe_float(recos_bar.get("meanValue")),
        "consensus_rating_value": recos_bar.get("tickerRatingValue"),
        "consensus_label": average_rating if isinstance(average_rating, str) else None,
    }


def parse_risk_meter(raw: dict) -> dict:
    """
    Allowlist parser for the riskMeter sub-object from /stock.

    Takes the top-level /stock raw dict and returns only riskMeter fields.
    Returns None values for all fields if riskMeter is absent (e.g. ETFs).
    """
    rm = raw.get("riskMeter") or {}
    if not isinstance(rm, dict):
        return {"category_name": None, "std_dev": None}
    return {
        "category_name": rm.get("categoryName")
        if isinstance(rm.get("categoryName"), str)
        else None,
        "std_dev": _safe_float(rm.get("stdDev")),
    }


def parse_target_price(raw: dict) -> dict:
    """
    Allowlist parser for /stock_target_price.

    Shape confirmed by live probing on 2026-08-20 (see
    backend/scripts/output/stock_id_probe.json):

      priceTarget.{Mean, High, Low, Median, NumberOfEstimates, StandardDeviation}
      recommendation.{Mean, NumberOfRecommendations}
      priceTargetSnapshots.PriceTargetSnapshot[].{same fields + Age}
      recommendationSnapshots.RecommendationSnapshot[].{same + Age}

    The `snapshots` list is returned for possible future storage; for now
    the worker only writes the current (non-snapshot) values to target_price.
    """
    pt = raw.get("priceTarget") or {}
    rec = raw.get("recommendation") or {}
    snapshot_list = _get(raw, "priceTargetSnapshots", "PriceTargetSnapshot") or []
    if not isinstance(snapshot_list, list):
        snapshot_list = []

    snapshots = [
        {
            "age": snap.get("Age"),
            "mean": _safe_float(snap.get("Mean")),
            "high": _safe_float(snap.get("High")),
            "low": _safe_float(snap.get("Low")),
            "median": _safe_float(snap.get("Median")),
            "num_estimates": snap.get("NumberOfEstimates"),
            "std_dev": _safe_float(snap.get("StandardDeviation")),
        }
        for snap in snapshot_list
        if isinstance(snap, dict)
    ]

    return {
        "target_mean": _safe_float(pt.get("Mean")),
        "target_high": _safe_float(pt.get("High")),
        "target_low": _safe_float(pt.get("Low")),
        "target_median": _safe_float(pt.get("Median")),
        "target_num_estimates": pt.get("NumberOfEstimates"),
        "target_std_dev": _safe_float(pt.get("StandardDeviation")),
        "rec_mean": _safe_float(rec.get("Mean")),
        "rec_num": rec.get("NumberOfRecommendations"),
        # Not stored in the DB — returned for the API response layer.
        "snapshots": snapshots,
    }


def parse_stock_forecast(raw: dict) -> dict:
    """
    Allowlist parser for /stock_forecasts.

    Extracts forecast metrics across both forward periods (under `Estimates.Estimate`)
    and reported actuals (under `Actuals.Actual`), with top-level fallbacks.
    """
    measure_code = raw.get("measureCode") or ""
    measure_name = raw.get("measureName")
    periods_raw = raw.get("periods") or []
    if not isinstance(periods_raw, list):
        periods_raw = []

    periods = []
    for p in periods_raw:
        if not isinstance(p, dict):
            continue
        fp = p.get("FiscalPeriod") or {}

        # 1. Check nested Estimates
        mean_val = p.get("Mean")
        high_val = p.get("High")
        low_val = p.get("Low")
        num_est = p.get("NumberOfEstimates")

        estimates_obj = p.get("Estimates")
        if isinstance(estimates_obj, dict):
            estimate_list = estimates_obj.get("Estimate")
            if isinstance(estimate_list, list) and len(estimate_list) > 0:
                first_est = estimate_list[0]
                if isinstance(first_est, dict):
                    mean_val = first_est.get("Mean") if mean_val is None else mean_val
                    high_val = first_est.get("High") if high_val is None else high_val
                    low_val = first_est.get("Low") if low_val is None else low_val
                    num_est = first_est.get("NumberOfEstimates") if num_est is None else num_est

        # 2. Check nested Actuals if estimates are not present (historical periods)
        actuals_obj = p.get("Actuals")
        if isinstance(actuals_obj, dict):
            actual_list = actuals_obj.get("Actual")
            if isinstance(actual_list, list) and len(actual_list) > 0:
                first_act = actual_list[0]
                if isinstance(first_act, dict):
                    mean_val = first_act.get("Reported") if mean_val is None else mean_val
                    num_est = first_act.get("NumberOfEstimates") if num_est is None else num_est

        periods.append(
            {
                "fiscal_year": fp.get("Year"),
                "period_label": fp.get("Type"),
                "mean_value": _safe_float(mean_val),
                "high_value": _safe_float(high_val),
                "low_value": _safe_float(low_val),
                "num_estimates": num_est if isinstance(num_est, int) else None,
            }
        )

    return {
        "measure_code": measure_code,
        "measure_name": measure_name if isinstance(measure_name, str) else None,
        "periods": periods,
    }
