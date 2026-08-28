"""
Historical backtesting API — BUILD_PLAN_V2 Prompt 22.

A backtest is a pure function of (screen query, params) over fixed historical
data, so every result is cached in ops.backtest_results keyed by a hash of the
query + params + the current data window. Free tier can view a few preset
sample backtests; a custom backtest of any query requires Pro.
"""

from __future__ import annotations

import datetime as dt
import hashlib
import json

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db, verify_csrf
from app.models.ops import BacktestResult
from app.models.users import Account
from app.services.backtest.engine import LOOKBACK_YEARS, REBALANCE_DAYS, run_backtest
from app.services.subscription import effective_tier

router = APIRouter(prefix="/backtest", tags=["backtest"])

# Free-tier sample backtests on well-known preset strategies.
PRESET_BACKTESTS = [
    {
        "label": "Low-Debt Compounders",
        "query": {"type": "condition", "metric": "debt_to_equity", "operator": "lt", "value": 0.5},
    },
    {
        "label": "High Return on Equity",
        "query": {"type": "condition", "metric": "roe", "operator": "gte", "value": 20},
    },
    {
        "label": "Large-Cap Leaders",
        "query": {"type": "condition", "metric": "market_cap", "operator": "gte", "value": 50000},
    },
]


class BacktestRequest(BaseModel):
    query_json: dict
    lookback: str = "1Y"
    rebalance: str = "quarterly"
    notional: float = Field(default=100000.0, ge=1000, le=100_000_000)
    label: str | None = None


class BacktestResponse(BaseModel):
    label: str | None = None
    cached: bool
    result: dict


def _data_window_tag(db: Session) -> str:
    mx = db.execute(text("SELECT max(date) FROM market_data.price_history")).scalar()
    return mx.isoformat() if mx else "none"


def _cache_key(query_json: dict, params: dict, window_tag: str) -> str:
    blob = json.dumps(
        {"q": query_json, "p": params, "w": window_tag}, sort_keys=True, separators=(",", ":")
    )
    return hashlib.sha256(blob.encode()).hexdigest()[:48]


def _validate_params(lookback: str, rebalance: str) -> None:
    if lookback not in LOOKBACK_YEARS:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Invalid lookback: {lookback!r}")
    if rebalance not in REBALANCE_DAYS:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Invalid rebalance: {rebalance!r}")


def _run_or_cache(
    db: Session,
    query_json: dict,
    lookback: str,
    rebalance: str,
    notional: float,
    *,
    owner_id,
    label: str | None,
) -> tuple[dict, bool]:
    params = {"lookback": lookback, "rebalance": rebalance, "notional": notional}
    key = _cache_key(query_json, params, _data_window_tag(db))

    existing = db.execute(
        select(BacktestResult).where(BacktestResult.cache_key == key)
    ).scalar_one_or_none()
    if existing is not None:
        return existing.result_json, True

    result = run_backtest(db, query_json, lookback=lookback, rebalance=rebalance, notional=notional)
    row = BacktestResult(
        cache_key=key,
        owner_id=owner_id,
        label=label,
        query_json=query_json,
        params_json=params,
        result_json=result,
        computed_at=dt.datetime.now(dt.UTC),
    )
    db.add(row)
    db.commit()
    return result, False


@router.get("/presets")
def backtest_presets(db: Session = Depends(get_db)) -> dict:
    """Sample backtests on preset strategies — free, no login required."""
    out = []
    for preset in PRESET_BACKTESTS:
        result, cached = _run_or_cache(
            db,
            preset["query"],
            "1Y",
            "quarterly",
            100000.0,
            owner_id=None,
            label=preset["label"],
        )
        out.append({"label": preset["label"], "cached": cached, "result": result})
    return {"presets": out}


@router.post("/run", response_model=BacktestResponse, dependencies=[Depends(verify_csrf)])
def backtest_run(
    body: BacktestRequest,
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> BacktestResponse:
    """Run a custom backtest of any screen query — Pro only."""
    if effective_tier(user) != "pro":
        raise HTTPException(
            status.HTTP_402_PAYMENT_REQUIRED,
            "Custom backtesting is a Pro feature. Free accounts can view the preset sample "
            "backtests; upgrade to run your own screens.",
        )
    _validate_params(body.lookback, body.rebalance)
    result, cached = _run_or_cache(
        db,
        body.query_json,
        body.lookback,
        body.rebalance,
        body.notional,
        owner_id=user.id,
        label=body.label,
    )
    return BacktestResponse(label=body.label, cached=cached, result=result)
