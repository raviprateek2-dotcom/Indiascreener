"""
Historical backtesting engine — BUILD_PLAN_V2 Prompt 22.

Answers: "if I had run this screen periodically over the lookback window, bought
the matches equal-weighted, and rebalanced, what would the NAV curve have
looked like?"

Point-in-time by construction (avoids the classic look-ahead bug): at each
rebalance date the screen is re-evaluated against data *known as of that date*
only — fundamentals whose results would already have been filed, prices and
technicals up to that date. It reuses the live screener's own `evaluate()` on a
point-in-time row, so a stock never counts on data from its own future.

Honest about what the current data can and cannot support (see DISCLOSURES and
the runtime `notes` the engine attaches to every result):
  * Only ~1 year of daily price history is ingested, so longer lookbacks are
    capped to what exists.
  * `market_data.index_history` is not trustworthy (synthetic backfill), so NO
    benchmark comparison is produced — never a fabricated one (the plan's kill
    criterion).
  * `core.index_membership` holds only *current* constituents, so the universe
    carries survivorship bias — disclosed prominently, not buried.

Runs entirely on already-ingested cached data — no IndianAPI calls (Rule 5).
"""

from __future__ import annotations

import datetime as dt
import math
from bisect import bisect_left, bisect_right
from typing import Any

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.services.screener.evaluator import evaluate
from app.services.screener.query import parse_query

# Ratio/figure columns on fundamentals.annual that ARE screener metric keys
# (snapshot_field == column name), read straight from the as-of annual row.
_ANNUAL_METRIC_COLUMNS = (
    "revenue",
    "net_profit",
    "eps",
    "roe",
    "roce",
    "debt_to_equity",
    "net_margin",
    "asset_turnover",
    "equity_multiplier",
    "gross_margin",
    "ebitda_margin",
    "current_ratio",
    "quick_ratio",
    "inventory_days",
    "receivable_days",
    "payable_days",
    "cash_conversion_cycle",
    "fixed_asset_turnover",
    "interest_coverage",
    "net_debt_to_ebitda",
    "roa",
    "roic",
    "ocf_to_net_profit",
    "ebitda",
    "operating_profit",
    "opm_pct",
    "gross_profit",
)
_TECH_METRIC_COLUMNS = (
    "sma_50",
    "sma_200",
    "rsi_14",
    "macd",
    "macd_signal",
    "ema_20",
    "ema_50",
    "ema_200",
    "bollinger_pct_b",
    "obv",
    "volatility_20d",
    "volume_ratio",
)

REBALANCE_DAYS = {"monthly": 30, "quarterly": 91, "annually": 365}
LOOKBACK_YEARS = {"1Y": 1, "2Y": 2, "3Y": 3, "5Y": 5}
TRADING_DAYS_PER_YEAR = 252

DISCLOSURES = [
    "Past performance does not guarantee future results. Hypothetical and educational only.",
    "EOD closing prices only — no transaction costs, brokerage, slippage or market "
    "impact are modelled.",
    "Survivorship bias: the universe is TODAY's index constituents. Companies that were "
    "delisted or dropped from the index are ignored, which tends to flatter a strategy.",
    "No benchmark is shown: a trustworthy historical index series is not available, and a "
    "fabricated one would be worse than none.",
]


def _referenced_metrics(raw: Any) -> set[str]:
    """Every `metric` name referenced anywhere in a query_json tree."""
    found: set[str] = set()

    def walk(o: Any) -> None:
        if isinstance(o, dict):
            if isinstance(o.get("metric"), str):
                found.add(o["metric"])
            for v in o.values():
                walk(v)
        elif isinstance(o, list):
            for v in o:
                walk(v)

    walk(raw)
    return found


def _known_annual_asof(fiscal_year: str | None, as_of: dt.date) -> bool:
    """Whether an annual report for `fiscal_year` (e.g. 'FY26' / '2025-2026')
    would already have been FILED by `as_of` — results are due ~6 months after
    the March fiscal year-end. This is what makes selection point-in-time: a
    later-restated year that only made a stock pass isn't visible earlier."""
    year = _fy_end_year(fiscal_year)
    if year is None:
        return False
    filed_by = dt.date(year, 9, 30)  # ~6 months after 31 Mar year-end
    return as_of >= filed_by


def _fy_end_year(label: str | None) -> int | None:
    if not label:
        return None
    label = label.strip()
    if label.upper().startswith("FY"):
        try:
            return 2000 + int(label[2:])
        except ValueError:
            return None
    if "-" in label:
        try:
            return int(label.split("-")[-1])
        except ValueError:
            return None
    try:
        return int(label)
    except ValueError:
        return None


class _Loaded:
    """Bulk-loaded, in-memory, per-symbol time series for fast as-of lookups."""

    def __init__(
        self, db: Session, symbols: list[str], start: dt.date, end: dt.date, *, load_tech: bool
    ) -> None:
        self.prices: dict[str, tuple[list[dt.date], list[float]]] = {}
        self.tech: dict[str, tuple[list[dt.date], list[dict]]] = {}
        self.annuals: dict[str, list[tuple[int, dict]]] = {}

        rows = db.execute(
            text(
                "SELECT symbol, date, close FROM market_data.price_history "
                "WHERE date >= :start AND date <= :end ORDER BY symbol, date"
            ),
            {"start": start, "end": end},
        )
        for r in rows:
            d, c = self.prices.setdefault(r.symbol, ([], []))
            d.append(r.date)
            c.append(float(r.close) if r.close is not None else float("nan"))

        # Technicals are a big table; only load them when the screen uses one.
        if load_tech:
            cols = ", ".join(("symbol", "date", *_TECH_METRIC_COLUMNS))
            trows = db.execute(
                text(
                    f"SELECT {cols} FROM market_data.technical_indicators "
                    "WHERE date >= :start AND date <= :end ORDER BY symbol, date"
                ),
                {"start": start, "end": end},
            )
            for r in trows:
                m = r._mapping
                d, vals = self.tech.setdefault(r.symbol, ([], []))
                d.append(r.date)
                vals.append({k: m[k] for k in _TECH_METRIC_COLUMNS})

        arows = db.execute(text("SELECT * FROM fundamentals.annual ORDER BY symbol"))
        for r in arows:
            m = r._mapping
            year = _fy_end_year(m["fiscal_year"])
            if year is None:
                continue
            self.annuals.setdefault(r.symbol, []).append(
                (
                    year,
                    {k: m[k] for k in _ANNUAL_METRIC_COLUMNS if k in m}
                    | {
                        "shares_outstanding": m.get("shares_outstanding"),
                        "total_equity": m.get("total_equity"),
                        "fiscal_year": m["fiscal_year"],
                    },
                )
            )
        for sym in self.annuals:
            self.annuals[sym].sort(key=lambda t: t[0])

    def price_asof(self, symbol: str, as_of: dt.date) -> float | None:
        series = self.prices.get(symbol)
        if not series:
            return None
        dates, closes = series
        i = bisect_right(dates, as_of) - 1
        if i < 0:
            return None
        v = closes[i]
        return None if v != v else v  # skip NaN

    def _tech_asof(self, symbol: str, as_of: dt.date) -> dict:
        series = self.tech.get(symbol)
        if not series:
            return {}
        dates, vals = series
        i = bisect_right(dates, as_of) - 1
        return vals[i] if i >= 0 else {}

    def _annual_asof(self, symbol: str, as_of: dt.date) -> dict:
        for _year, data in reversed(self.annuals.get(symbol, [])):
            if _known_annual_asof(data["fiscal_year"], as_of):
                return data
        return {}


def _pit_row(loaded: _Loaded, symbol: str, as_of: dt.date) -> dict[str, Any]:
    """Build a point-in-time metric row for `symbol` as of `as_of`, using only
    data known by then. Keys are screener snapshot_fields."""
    row: dict[str, Any] = {"symbol": symbol}
    annual = loaded._annual_asof(symbol, as_of)
    for k in _ANNUAL_METRIC_COLUMNS:
        v = annual.get(k)
        row[k] = float(v) if v is not None else None

    close = loaded.price_asof(symbol, as_of)
    row["close"] = close
    for k, v in loaded._tech_asof(symbol, as_of).items():
        row[k] = float(v) if v is not None else None

    # Derived valuation, best-effort from as-of price + fundamentals.
    shares = annual.get("shares_outstanding")
    equity = annual.get("total_equity")
    eps = annual.get("eps")
    if close is not None and shares:
        row["market_cap"] = close * float(shares)
    if close is not None and eps:
        row["pe"] = close / float(eps)
    if close is not None and shares and equity and float(equity) != 0:
        row["ptb"] = (close * float(shares)) / float(equity)
    return row


def _rebalance_dates(start: dt.date, end: dt.date, rebalance: str) -> list[dt.date]:
    step = REBALANCE_DAYS.get(rebalance, 91)
    dates, cur = [], start
    while cur < end:
        dates.append(cur)
        cur = cur + dt.timedelta(days=step)
    return dates


def _metrics_from_nav(nav_dates: list[dt.date], nav: list[float]) -> dict:
    if len(nav) < 2:
        return {
            "cagr_pct": None,
            "max_drawdown_pct": None,
            "sharpe": None,
            "total_return_pct": None,
        }
    total_return = nav[-1] / nav[0] - 1
    years = max((nav_dates[-1] - nav_dates[0]).days / 365.25, 1e-9)
    cagr = (nav[-1] / nav[0]) ** (1 / years) - 1 if nav[0] > 0 else None

    peak, max_dd = nav[0], 0.0
    for v in nav:
        peak = max(peak, v)
        max_dd = min(max_dd, v / peak - 1)

    rets = [nav[i] / nav[i - 1] - 1 for i in range(1, len(nav)) if nav[i - 1] > 0]
    sharpe = None
    if len(rets) > 1:
        mean = sum(rets) / len(rets)
        var = sum((r - mean) ** 2 for r in rets) / (len(rets) - 1)
        sd = math.sqrt(var)
        if sd > 0:
            sharpe = (mean / sd) * math.sqrt(TRADING_DAYS_PER_YEAR)
    return {
        "cagr_pct": round(cagr * 100, 2) if cagr is not None else None,
        "max_drawdown_pct": round(max_dd * 100, 2),
        "sharpe": round(sharpe, 2) if sharpe is not None else None,
        "total_return_pct": round(total_return * 100, 2),
    }


def run_backtest(
    db: Session,
    query_json: dict,
    *,
    lookback: str = "1Y",
    rebalance: str = "quarterly",
    notional: float = 100000.0,
) -> dict:
    """Run a point-in-time, equal-weight, rebalanced backtest of `query_json`
    over the available price history. Returns NAV curve, per-period holdings,
    summary metrics, honest notes, and disclosures."""
    node = parse_query(query_json)

    bounds = db.execute(
        text("SELECT min(date) mn, max(date) mx FROM market_data.price_history")
    ).first()
    if not bounds or bounds.mx is None:
        return {"error": "no price data available"}
    data_start, end = bounds.mn, bounds.mx

    requested_years = LOOKBACK_YEARS.get(lookback, 1)
    ideal_start = end - dt.timedelta(days=int(requested_years * 365.25))
    start = max(ideal_start, data_start)
    capped = ideal_start < data_start

    symbols = [
        r[0]
        for r in db.execute(
            text(
                "SELECT symbol FROM core.index_membership "
                "WHERE index_name = 'NIFTY1000' AND effective_to IS NULL"
            )
        )
    ]
    needs_tech = bool(_referenced_metrics(query_json) & set(_TECH_METRIC_COLUMNS))
    loaded = _Loaded(db, symbols, start, end, load_tech=needs_tech)

    # All trading days in-window (union of price dates), for daily mark-to-market.
    trading_days = sorted(
        {d for s in symbols for d in loaded.prices.get(s, ([], []))[0] if start <= d <= end}
    )
    if len(trading_days) < 2:
        return {"error": "not enough price history in the selected window"}

    # Each rebalance date fires on the first actual trading day on/after it, so
    # we rebalance exactly once per period (never re-select daily).
    trigger_days: set[dt.date] = set()
    for rd in _rebalance_dates(start, end, rebalance):
        i = bisect_left(trading_days, rd)
        if i < len(trading_days):
            trigger_days.add(trading_days[i])
    trigger_days.add(trading_days[0])  # always establish the basket on day one

    nav = notional
    nav_dates: list[dt.date] = []
    nav_curve: list[float] = []
    holdings_log: list[dict] = []
    # current basket: symbol -> "units" (₹ invested / entry price), i.e. shares
    basket: dict[str, float] = {}
    entry_prices: dict[str, float] = {}
    empty_periods = 0

    for day in trading_days:
        if day in trigger_days:
            # mark current basket to this day's prices before rebalancing
            if basket:
                nav = sum(
                    units * (loaded.price_asof(s, day) or entry_prices[s])
                    for s, units in basket.items()
                )
            matches = [s for s in symbols if evaluate(node, _pit_row(loaded, s, day))]
            # only keep matches that have a tradeable price on this day
            matches = [s for s in matches if loaded.price_asof(s, day)]
            if matches:
                per_name = nav / len(matches)
                basket, entry_prices = {}, {}
                for s in matches:
                    p = loaded.price_asof(s, day)
                    basket[s] = per_name / p
                    entry_prices[s] = p
            else:
                empty_periods += 1  # 0 matches -> hold cash this period
                basket, entry_prices = {}, {}
            holdings_log.append(
                {"date": day.isoformat(), "matches": len(matches), "symbols": matches[:50]}
            )

        # daily mark-to-market
        if basket:
            nav = sum(
                units * (loaded.price_asof(s, day) or entry_prices[s])
                for s, units in basket.items()
            )
        nav_dates.append(day)
        nav_curve.append(round(nav, 2))

    summary = _metrics_from_nav(nav_dates, nav_curve)
    # win rate = share of rebalance periods with a positive return
    period_returns = []
    last = notional
    for i, log in enumerate(holdings_log):
        idx = trading_days.index(dt.date.fromisoformat(log["date"]))
        val = nav_curve[idx]
        if i > 0:
            period_returns.append(val / last - 1)
        last = val
    win_rate = (
        round(100 * sum(1 for r in period_returns if r > 0) / len(period_returns), 1)
        if period_returns
        else None
    )

    notes = []
    if capped:
        notes.append(
            f"Only ~{(end - data_start).days / 365:.1f}y of daily price history is ingested; "
            f"the requested {lookback} lookback was capped to "
            f"{start.isoformat()}–{end.isoformat()}."
        )
    if empty_periods:
        notes.append(f"{empty_periods} rebalance period(s) matched 0 stocks and were held as cash.")

    return {
        "window": {"start": start.isoformat(), "end": end.isoformat(), "capped": capped},
        "params": {"lookback": lookback, "rebalance": rebalance, "notional": notional},
        "summary": {**summary, "win_rate_pct": win_rate},
        "nav_curve": [
            {"date": d.isoformat(), "nav": v} for d, v in zip(nav_dates, nav_curve, strict=False)
        ],
        "holdings": holdings_log,
        "benchmark": None,  # index_history untrusted — see DISCLOSURES
        "notes": notes,
        "disclosures": DISCLOSURES,
    }
