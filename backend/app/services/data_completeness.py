"""
Per-company completeness & integrity matrix (ultra-stability Step 4).

For every company x vertical this computes one of four honest states:

    ok                 -- present and current
    stale              -- present but older than the vertical's recency contract
    missing            -- absent, with no source reason on record (a real gap)
    source_unavailable -- absent, but IndianAPI is known not to carry it
                          (recorded in ops.data_quality_flags), so it is *not*
                          counted as a defect

plus a set of standing integrity invariants (no future dates, no duplicate
keys, price/technicals date alignment, no price before a known listing date).

The classifier functions are pure and DB-free so the recency contracts are
unit-testable. `compute_completeness_matrix` runs the whole 998 in a handful
of grouped queries; `persist_gap_flags` writes the gaps durably to
ops.data_quality_flags so a vertical that silently stops updating is caught.
"""

from __future__ import annotations

import datetime as dt
from typing import Any

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.models.ops import DataQualityFlag
from app.services.universe_health import _last_trading_day, is_daily_vertical_stale

# Recency contracts per vertical. Daily verticals reuse the freshness config in
# universe_health; the periodic ones use a day tolerance on the latest period's
# real-world end date (approximate but deliberately generous to avoid
# false-stale during normal filing lag). Corporate actions are event-driven --
# absence is never staleness -- so they are reported, not gated.
PERIODIC_TOLERANCE_DAYS: dict[str, int] = {
    "quarterly": 210,  # ~2 quarters + filing lag
    "shareholding": 210,  # filed quarterly
}
# Annual is judged by fiscal-year number: stale if more than one FY behind the
# most recently *filed* year (results for FY ending Mar YYYY are due by Sep YYYY).
ANNUAL_STALE_IF_BEHIND_YEARS = 1

STATES = ("ok", "stale", "missing", "source_unavailable")
DAILY_VERTICALS = ("price", "technicals")
PERIODIC_VERTICALS = ("annual", "quarterly", "shareholding")


# --------------------------------------------------------------------------- #
# Pure period parsers / recency
# --------------------------------------------------------------------------- #
def _annual_fy_year(label: str | None) -> int | None:
    """Latest fiscal-year number. Handles both formats present in the DB:
    'FY26' -> 2026 and '2025-2026' -> 2026 (the ending calendar year)."""
    if not label:
        return None
    label = label.strip()
    if label.upper().startswith("FY"):
        try:
            return 2000 + int(label[2:])
        except ValueError:
            return None
    if "-" in label:  # '2025-2026'
        try:
            return int(label.split("-")[-1])
        except ValueError:
            return None
    try:  # bare '2026'
        return int(label)
    except ValueError:
        return None


def _quarter_end_date(label: str | None) -> dt.date | None:
    """'Q4FY26' -> 2026-03-31; 'Q1FY27' -> 2026-06-30. Indian FY (Apr-Mar):
    Q1 ends Jun, Q2 Sep, Q3 Dec of the prior calendar year, Q4 Mar of FY year."""
    if not label or not label.upper().startswith("Q") or "FY" not in label.upper():
        return None
    try:
        q = int(label[1])
        fy = 2000 + int(label.split("FY")[1])
    except (ValueError, IndexError):
        return None
    ends = {
        1: dt.date(fy - 1, 6, 30),
        2: dt.date(fy - 1, 9, 30),
        3: dt.date(fy - 1, 12, 31),
        4: dt.date(fy, 3, 31),
    }
    return ends.get(q)


def _expected_filed_fy(today: dt.date) -> int:
    """Most recent FY whose annual results are due. Results for FY ending
    Mar YYYY are due by ~Sep 30 YYYY, so before October the guaranteed-filed
    year is the prior one."""
    return today.year if today.month >= 10 else today.year - 1


def classify_daily(
    latest: str | None, vertical: str, source_unavailable: bool, today: dt.date
) -> str:
    if source_unavailable:
        return "source_unavailable"
    if not latest or latest == "NONE":
        return "missing"
    return "stale" if is_daily_vertical_stale(latest, vertical, today) else "ok"


def classify_annual(latest_fy: str | None, source_unavailable: bool, today: dt.date) -> str:
    if source_unavailable:
        return "source_unavailable"
    year = _annual_fy_year(latest_fy)
    if year is None:
        return "missing"
    floor = _expected_filed_fy(today) - (ANNUAL_STALE_IF_BEHIND_YEARS - 1)
    return "stale" if year < floor else "ok"


def classify_periodic_date(
    latest: dt.date | None, vertical: str, source_unavailable: bool, today: dt.date
) -> str:
    if source_unavailable:
        return "source_unavailable"
    if latest is None:
        return "missing"
    tolerance = PERIODIC_TOLERANCE_DAYS.get(vertical, 210)
    return "stale" if (today - latest).days > tolerance else "ok"


def classify_quarterly(latest_quarter: str | None, source_unavailable: bool, today: dt.date) -> str:
    end = _quarter_end_date(latest_quarter)
    return classify_periodic_date(end, "quarterly", source_unavailable, today)


# --------------------------------------------------------------------------- #
# Matrix over the whole universe
# --------------------------------------------------------------------------- #
def _source_unavailable_map(db: Session) -> dict[str, set[str]]:
    """symbol -> set of verticals recorded source_unavailable in the flags
    table. Price gaps use field='no_price_data'; fundamentals gaps use
    field='no_annual'/'no_quarterly'/'no_shareholding' -- all with a
    'source_unavailable' issue prefix (see the flag_*/backfill scripts)."""
    field_to_vertical = {
        "no_price_data": "price",
        "price": "price",
        "no_annual": "annual",
        "no_quarterly": "quarterly",
        "no_shareholding": "shareholding",
    }
    out: dict[str, set[str]] = {}
    rows = db.execute(
        text(
            "SELECT symbol, field, issue FROM ops.data_quality_flags "
            "WHERE issue LIKE '%source_unavailable%'"
        )
    ).fetchall()
    for r in rows:
        vertical = field_to_vertical.get(r.field, r.field)
        out.setdefault(r.symbol, set()).add(vertical)
        if vertical == "price":
            out[r.symbol].add("technicals")  # no prices -> no technicals either
    return out


def compute_completeness_matrix(db: Session) -> dict[str, Any]:
    today = dt.date.today()

    companies = db.execute(
        text("SELECT symbol, name, sector FROM core.companies ORDER BY symbol")
    ).fetchall()

    price = {
        r.symbol: (str(r.m), r.n)
        for r in db.execute(
            text(
                "SELECT symbol, max(date) m, count(*) n "
                "FROM market_data.price_history GROUP BY symbol"
            )
        )
    }
    tech = {
        r.symbol: (str(r.m), r.n)
        for r in db.execute(
            text(
                "SELECT symbol, max(date) m, count(*) n "
                "FROM market_data.technical_indicators GROUP BY symbol"
            )
        )
    }
    annual = {
        r.symbol: r.m
        for r in db.execute(
            text("SELECT symbol, max(fiscal_year) m FROM fundamentals.annual GROUP BY symbol")
        )
    }
    # NOTE: string max(quarter) is chronologically wrong ('Q4FY26' > 'Q1FY27'
    # lexically but Q1FY27 is later), so reduce by real quarter-end date.
    quarterly: dict[str, str] = {}
    for r in db.execute(text("SELECT DISTINCT symbol, quarter FROM fundamentals.quarterly")):
        end = _quarter_end_date(r.quarter)
        if end is None:
            continue
        cur = quarterly.get(r.symbol)
        if cur is None or end > _quarter_end_date(cur):  # type: ignore[operator]
            quarterly[r.symbol] = r.quarter
    shareholding = {
        r.symbol: r.m
        for r in db.execute(
            text(
                "SELECT symbol, max(as_of_date) m "
                "FROM fundamentals.shareholding_pattern GROUP BY symbol"
            )
        )
    }
    corp = {
        r.symbol: r.n
        for r in db.execute(
            text("SELECT symbol, count(*) n FROM market_data.corporate_actions GROUP BY symbol")
        )
    }
    unavailable = _source_unavailable_map(db)

    matrix: list[dict[str, Any]] = []
    # aggregate counts per vertical per state
    tally: dict[str, dict[str, int]] = {
        v: {s: 0 for s in STATES} for v in (*DAILY_VERTICALS, *PERIODIC_VERTICALS)
    }

    for c in companies:
        sym = c.symbol
        su = unavailable.get(sym, set())
        states = {
            "price": classify_daily(price.get(sym, (None, 0))[0], "price", "price" in su, today),
            "technicals": classify_daily(
                tech.get(sym, (None, 0))[0], "technicals", "technicals" in su, today
            ),
            "annual": classify_annual(annual.get(sym), "annual" in su, today),
            "quarterly": classify_quarterly(quarterly.get(sym), "quarterly" in su, today),
            "shareholding": classify_periodic_date(
                shareholding.get(sym), "shareholding", "shareholding" in su, today
            ),
        }
        for v, s in states.items():
            tally[v][s] += 1

        fully_ok = all(s == "ok" for s in states.values())
        matrix.append(
            {
                "symbol": sym,
                "name": c.name,
                "sector": c.sector,
                "states": states,
                "price_rows": price.get(sym, (None, 0))[1],
                "corporate_actions": corp.get(sym, 0),
                "fully_ok": fully_ok,
            }
        )

    def _count(pred) -> int:
        return sum(1 for m in matrix if pred(m))

    return {
        "generated_at": today.isoformat(),
        "expected_trading_day": _last_trading_day(today).isoformat(),
        "total_companies": len(matrix),
        "fully_ok": _count(lambda m: m["fully_ok"]),
        "tally": tally,
        "companies": matrix,
    }


def check_integrity_invariants(db: Session) -> list[dict[str, Any]]:
    """Standing invariants that must always hold. Returns a list of violation
    dicts (empty == clean). Cheap aggregate queries, safe to run in the daily
    verify job."""
    today = dt.date.today()
    violations: list[dict[str, Any]] = []

    def add(kind: str, detail: str, symbols: list[str]) -> None:
        if symbols:
            violations.append(
                {
                    "invariant": kind,
                    "detail": detail,
                    "count": len(symbols),
                    "symbols": symbols[:50],
                }
            )

    # 1. No future-dated price rows.
    fut = [
        r.symbol
        for r in db.execute(
            text("SELECT DISTINCT symbol FROM market_data.price_history WHERE date > :t"),
            {"t": today},
        )
    ]
    add("future_price_date", f"price_history rows dated after {today}", fut)

    # 2. No price row before a known listing_date.
    pre = [
        r.symbol
        for r in db.execute(
            text(
                "SELECT DISTINCT p.symbol FROM market_data.price_history p "
                "JOIN core.companies c ON c.symbol=p.symbol "
                "WHERE c.listing_date IS NOT NULL AND p.date < c.listing_date"
            )
        )
    ]
    add("price_before_listing", "price_history rows earlier than listing_date", pre)

    # 3. No duplicate (symbol, date) in price_history.
    dup = [
        r.symbol
        for r in db.execute(
            text(
                "SELECT symbol FROM (SELECT symbol, date, count(*) c "
                "FROM market_data.price_history GROUP BY symbol, date HAVING count(*)>1) d "
                "GROUP BY symbol"
            )
        )
    ]
    add("duplicate_price_key", "duplicate (symbol,date) in price_history", dup)

    # 4. price_history latest date must equal technical_indicators latest date.
    misalign = [
        r.symbol
        for r in db.execute(
            text(
                "SELECT p.symbol FROM "
                "(SELECT symbol, max(date) d FROM market_data.price_history GROUP BY symbol) p "
                "JOIN (SELECT symbol, max(date) d FROM market_data.technical_indicators "
                "GROUP BY symbol) t "
                "ON p.symbol=t.symbol WHERE p.d <> t.d"
            )
        )
    ]
    add("price_tech_misaligned", "latest price date != latest technicals date", misalign)

    return violations


def persist_gap_flags(db: Session, matrix: dict[str, Any]) -> int:
    """Write durable coverage/staleness flags for every non-ok, non-
    source_unavailable vertical (source_unavailable is already recorded).
    Idempotent: clears prior coverage flags first."""
    today = dt.date.today()
    db.execute(
        text("DELETE FROM ops.data_quality_flags WHERE field IN ('coverage_gap','staleness')")
    )
    written = 0
    for m in matrix["companies"]:
        for vertical, state in m["states"].items():
            if state == "missing":
                field, issue = "coverage_gap", f"{vertical}: missing (no rows, no source reason)"
            elif state == "stale":
                field, issue = "staleness", f"{vertical}: stale as of {today}"
            else:
                continue
            db.add(
                DataQualityFlag(
                    symbol=m["symbol"],
                    date=today,
                    field=field,
                    issue=issue[:230],
                    raw_value=None,
                    reviewed=False,
                )
            )
            written += 1
    db.commit()
    return written
