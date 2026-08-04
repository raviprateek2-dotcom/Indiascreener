"""
Request-budget governor. Tracks cumulative monthly IndianAPI usage in
ops.api_usage_log (one row per (month, endpoint), incremented per real
call) and answers "should a call at this priority proceed right now" so
a job run degrades gracefully under budget pressure — skipping
lowest-priority refreshes first — instead of either ignoring the budget
or failing outright partway through a run.

Per BUILD_PLAN.md Prompt 3 Step 3: "tracks cumulative monthly usage,
alerts if trending over budget, degrades gracefully (e.g. skip
lowest-priority refreshes) rather than fail outright."

The monthly reset assumption (`settings.indianapi_monthly_budget`) is
flagged in docs/PROMPT3_DATA_DICTIONARY.md as unverified — IndianAPI's
dashboard doesn't document the reset cadence anywhere found so far.
"""

from __future__ import annotations

import datetime as dt
import logging

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.ops import ApiUsageLog

logger = logging.getLogger("indianapi.budget")

PROVIDER = "indianapi"


class Priority:
    """Lower number = higher priority = cut last as usage climbs."""

    CRITICAL = 0  # /stock daily per company — the core screening data
    STANDARD = 1  # /historical_data, /historical_stats, /corporate_actions
    MARKET_WIDE = 2  # /trending, /price_shockers, most_active, 52wk, /ipo, /news
    LOW = 3  # mutual funds, commodities


def _current_month() -> str:
    return dt.date.today().strftime("%Y-%m")


def current_usage(db: Session) -> int:
    rows = (
        db.execute(
            select(ApiUsageLog).where(
                ApiUsageLog.provider == PROVIDER, ApiUsageLog.month == _current_month()
            )
        )
        .scalars()
        .all()
    )
    return sum(r.request_count for r in rows)


def usage_by_endpoint(db: Session) -> dict[str, int]:
    rows = (
        db.execute(
            select(ApiUsageLog).where(
                ApiUsageLog.provider == PROVIDER, ApiUsageLog.month == _current_month()
            )
        )
        .scalars()
        .all()
    )
    return {r.endpoint: r.request_count for r in rows}


def record_call(db: Session, endpoint: str, count: int = 1) -> None:
    month = _current_month()
    row = db.execute(
        select(ApiUsageLog).where(
            ApiUsageLog.provider == PROVIDER,
            ApiUsageLog.month == month,
            ApiUsageLog.endpoint == endpoint,
        )
    ).scalar_one_or_none()
    if row is None:
        row = ApiUsageLog(provider=PROVIDER, month=month, endpoint=endpoint, request_count=0)
        db.add(row)
    row.request_count += count
    db.commit()


def should_allow(db: Session, priority: int) -> bool:
    """Whether a call at this priority level should proceed this run."""
    used = current_usage(db)
    budget = settings.indianapi_monthly_budget
    soft_limit = budget * settings.indianapi_budget_soft_limit_pct

    if used >= budget:
        logger.error(
            "IndianAPI monthly budget exhausted (%d/%d) — refusing all further calls", used, budget
        )
        return False

    if used < soft_limit:
        return True

    # Over the soft limit, under hard budget: degrade by priority as
    # usage climbs from soft_limit toward the hard budget. LOW is cut the
    # moment the soft limit is crossed, MARKET_WIDE once we're halfway to
    # the hard budget, STANDARD only once we're nearly there; CRITICAL is
    # never automatically cut — if it's genuinely going to blow the
    # budget, that's a real capacity problem to alert on, not paper over.
    overage_fraction = (used - soft_limit) / (budget - soft_limit) if budget > soft_limit else 1.0

    if priority == Priority.LOW:
        allow = False
    elif priority == Priority.MARKET_WIDE:
        allow = overage_fraction < 0.5
    elif priority == Priority.STANDARD:
        allow = overage_fraction < 0.85
    else:
        allow = True

    if not allow:
        logger.warning(
            "IndianAPI usage %d/%d over soft limit (%.0f%%) — skipping priority=%d refresh this run",  # noqa: E501 -- user-facing prose; wrapping fragments it for no reader benefit
            used,
            budget,
            overage_fraction * 100,
            priority,
        )
    return allow
