"""
Historical backtesting engine (Prompt 22).

Pure-function coverage (filing-lag / metrics / metric-walk), a deliberately
constructed point-in-time look-ahead case, and the API gating (presets free,
custom Pro-only). The engine's own end-to-end run against the real data set is
exercised live; here we keep the endpoint tests fast by stubbing the compute.
"""

from __future__ import annotations

import datetime as dt

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.cookies import CSRF_COOKIE, CSRF_HEADER
from app.models.core import Company
from app.models.fundamentals import Annual
from app.models.market_data import PriceHistory
from app.models.users import Account
from app.services.backtest import engine
from app.services.backtest.engine import (
    _fy_end_year,
    _known_annual_asof,
    _metrics_from_nav,
    _pit_row,
    _referenced_metrics,
)

SIGNUP = {
    "email": "bt@example.com",
    "password": "correct-horse-battery-staple",
    "consent_given": True,
    "consent_version": "v1",
}


# --- pure functions ----------------------------------------------------------
def test_fy_end_year_both_formats():
    assert _fy_end_year("FY26") == 2026
    assert _fy_end_year("2025-2026") == 2026


def test_known_annual_asof_filing_lag():
    # FY26 (ends Mar 2026) is only "known" from ~Sep 2026 onwards.
    assert _known_annual_asof("FY26", dt.date(2026, 6, 1)) is False
    assert _known_annual_asof("FY26", dt.date(2026, 10, 1)) is True
    assert _known_annual_asof("FY25", dt.date(2026, 6, 1)) is True


def test_referenced_metrics_walk():
    q = {
        "type": "and",
        "conditions": [
            {"metric": "roe", "operator": "gt", "value": 15},
            {"metric": "sma_50", "operator": "gt", "value": 100},
        ],
    }
    assert _referenced_metrics(q) == {"roe", "sma_50"}


def test_metrics_from_nav():
    dates = [dt.date(2025, 1, 1), dt.date(2025, 7, 1), dt.date(2026, 1, 1)]
    nav = [100.0, 120.0, 110.0]
    m = _metrics_from_nav(dates, nav)
    assert m["total_return_pct"] == 10.0
    assert m["max_drawdown_pct"] < 0  # drew down from the 120 peak to 110
    assert m["cagr_pct"] is not None


# --- deliberate look-ahead case (point-in-time correctness) -------------------
def test_pit_row_excludes_not_yet_filed_annual(db: Session) -> None:
    # ZQBT only passes roe>20 on its FY26 report (roe=50); its FY25 report
    # (roe=5) fails. Before FY26 would have been FILED (~Sep 2026) the engine
    # must see FY25's 5, not FY26's 50 — otherwise it's look-ahead.
    db.add(Company(symbol="ZQBT", name="Backtest Look-ahead Co"))
    db.add(Annual(symbol="ZQBT", fiscal_year="FY25", basis="consolidated", roe=5.0))
    db.add(Annual(symbol="ZQBT", fiscal_year="FY26", basis="consolidated", roe=50.0))
    db.add(PriceHistory(symbol="ZQBT", date=dt.date(2026, 6, 1), close=100))
    db.add(PriceHistory(symbol="ZQBT", date=dt.date(2026, 10, 1), close=120))
    db.commit()

    loaded = engine._Loaded(
        db, ["ZQBT"], dt.date(2025, 1, 1), dt.date(2026, 12, 31), load_tech=False
    )
    row_june = _pit_row(loaded, "ZQBT", dt.date(2026, 6, 1))
    row_oct = _pit_row(loaded, "ZQBT", dt.date(2026, 10, 1))
    assert row_june["roe"] == 5.0  # FY26 not yet filed -> uses FY25
    assert row_oct["roe"] == 50.0  # FY26 now filed


# --- API gating --------------------------------------------------------------
def _stub_result() -> dict:
    return {"summary": {"cagr_pct": 1.0}, "disclosures": engine.DISCLOSURES, "nav_curve": []}


def test_presets_are_public_and_disclosed(client: TestClient, monkeypatch) -> None:
    monkeypatch.setattr(engine, "run_backtest", lambda *a, **k: _stub_result())
    # the router imported run_backtest by name, so patch it there too
    import app.api.routers.backtest as bt

    monkeypatch.setattr(bt, "run_backtest", lambda *a, **k: _stub_result())
    resp = client.get("/backtest/presets")
    assert resp.status_code == 200
    presets = resp.json()["presets"]
    assert len(presets) == 3
    assert all(p["result"]["disclosures"] for p in presets)


def test_custom_run_blocked_for_free_tier(client: TestClient, db: Session, monkeypatch) -> None:
    import app.api.routers.backtest as bt

    monkeypatch.setattr(bt, "run_backtest", lambda *a, **k: _stub_result())
    signed = client.post("/auth/signup", json=SIGNUP).json()
    account = db.get(Account, signed["id"])
    # expire the auto-trial so the user is genuinely free
    account.trial_used_at = dt.datetime.now(dt.UTC) - dt.timedelta(days=60)
    db.commit()

    csrf = client.cookies.get(CSRF_COOKIE)
    resp = client.post(
        "/backtest/run",
        json={"query_json": {"type": "condition", "metric": "roe", "operator": "gt", "value": 15}},
        headers={CSRF_HEADER: csrf},
    )
    assert resp.status_code == 402


def test_custom_run_allowed_on_trial_pro(client: TestClient, monkeypatch) -> None:
    import app.api.routers.backtest as bt

    monkeypatch.setattr(bt, "run_backtest", lambda *a, **k: _stub_result())
    client.post("/auth/signup", json={**SIGNUP, "email": "protrial@example.com"})
    # a fresh signup starts a 14-day trial -> effective tier is pro
    csrf = client.cookies.get(CSRF_COOKIE)
    resp = client.post(
        "/backtest/run",
        json={"query_json": {"type": "condition", "metric": "roe", "operator": "gt", "value": 15}},
        headers={CSRF_HEADER: csrf},
    )
    assert resp.status_code == 200
    assert resp.json()["result"]["disclosures"]
