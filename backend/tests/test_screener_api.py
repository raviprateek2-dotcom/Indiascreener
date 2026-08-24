"""
Screener API router — endpoint-level tests using the real Postgres/Redis
test fixture (see conftest.py). Covers BUILD_PLAN.md Prompt 4's explicit
verify requirements: a deeply nested query is rejected cleanly, an
unknown metric name is rejected cleanly (re-verified through the actual
HTTP surface here, not just the DSL layer already covered in
test_screener_query.py -- a query-layer exception must actually map to a
clean 400, not an unhandled 500), and a shared, non-preset query
round-trips correctly through a shareable URL.

Screener snapshot data lives in Redis, not inside the test's rolled-back
Postgres transaction -- CACHE_KEY is explicitly flushed before/after any
test that touches it, same discipline as test_screener_snapshot.py, so a
synthetic row seeded in one test's transaction can never leak into Redis
and bleed into another test or real usage.
"""

from __future__ import annotations

import datetime as dt
import time

import redis as redis_lib
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.core import Company, IndexMembership
from app.models.market_data import ValuationHistory
from app.services.screener.snapshot import CACHE_KEY

SYM = "ZQAPITEST"


def _flush_snapshot_cache() -> None:
    redis_lib.from_url(settings.redis_url).delete(CACHE_KEY)


def _seed_one_company(db: Session) -> None:
    db.add(Company(symbol=SYM, name="ZQ API Test Co", sector="IT"))
    db.add(
        IndexMembership(
            symbol=SYM,
            index_name="NIFTY1000",
            effective_from=dt.date(2020, 1, 1),
            effective_to=None,
        )
    )
    db.add(
        ValuationHistory(symbol=SYM, date=dt.date(2026, 8, 1), pe=10.0, ptb=2.0, market_cap=50000)
    )
    db.commit()


def test_list_presets_returns_all(client: TestClient) -> None:
    response = client.get("/screener/presets")
    assert response.status_code == 200
    presets = response.json()
    assert len(presets) >= 15
    slugs = {p["slug"] for p in presets}
    assert "quality-compounders" in slugs
    assert "value-picks" in slugs
    assert "deep-value-net-net" in slugs
    assert "golden-crossover" in slugs


def test_list_presets_live_returns_a_real_match_count_per_preset(client: TestClient) -> None:
    response = client.get("/screener/presets/live")
    assert response.status_code == 200
    presets = response.json()
    assert len(presets) >= 15
    for preset in presets:
        assert set(preset.keys()) == {"slug", "name", "description", "match_count"}
        # A real number or an honest None -- never fabricated, and this
        # response never carries the query itself (unlike /presets),
        # since the home page grid only needs a name and a count.
        assert "query" not in preset
        assert preset["match_count"] is None or isinstance(preset["match_count"], int)


def test_metrics_endpoint_exposes_exactly_the_evaluator_registry(client: TestClient) -> None:
    """
    The rule builder is generated from this, so it must match METRICS
    exactly. A drifting copy would offer a metric the evaluator rejects,
    or hide one that works -- rule 3's "one whitelist, in one place"
    applied to the interface, not just the parser.
    """
    from app.services.screener.metrics import METRICS
    from app.services.screener.query import Operator

    body = client.get("/screener/metrics").json()
    assert {m["name"] for m in body["metrics"]} == set(METRICS)
    assert set(body["operators"]) == {op.value for op in Operator}
    # Display names travel with the metric so the UI never invents its own.
    assert all(m["display_name"] for m in body["metrics"])


def test_metrics_endpoint_needs_no_login(client: TestClient) -> None:
    # Screening is the public part of the product.
    assert client.get("/screener/metrics").status_code == 200


def test_run_rejects_unknown_metric_cleanly(client: TestClient) -> None:
    response = client.post(
        "/screener/run",
        json={
            "query": {
                "type": "condition",
                "metric": "not_a_real_metric",
                "operator": "lt",
                "value": 1,
            }
        },
    )
    assert response.status_code == 400


def test_run_rejects_deeply_nested_query_cleanly(client: TestClient) -> None:
    def _build_nested(depth: int) -> dict:
        node = {"type": "condition", "metric": "pe", "operator": "lt", "value": 1}
        for _ in range(depth):
            node = {"type": "group", "logic": "AND", "conditions": [node]}
        return node

    response = client.post("/screener/run", json={"query": _build_nested(250)})
    assert response.status_code == 400


def test_run_finds_seeded_company_and_includes_disclaimer(client: TestClient, db: Session) -> None:
    _flush_snapshot_cache()
    _seed_one_company(db)
    try:
        response = client.post(
            "/screener/run",
            json={"query": {"type": "condition", "metric": "pe", "operator": "lt", "value": 20}},
        )
        assert response.status_code == 200
        body = response.json()
        assert SYM in {r["symbol"] for r in body["results"]}
        assert body["disclaimer"]  # non-empty -- CLAUDE.md rule 4
        assert body["snapshot_refreshed_at"] is not None
    finally:
        _flush_snapshot_cache()


def test_run_sort_and_pagination(client: TestClient, db: Session) -> None:
    _flush_snapshot_cache()
    _seed_one_company(db)
    db.add(Company(symbol="ZQAPITEST2", name="ZQ API Test Co 2", sector="IT"))
    db.add(
        IndexMembership(
            symbol="ZQAPITEST2",
            index_name="NIFTY1000",
            effective_from=dt.date(2020, 1, 1),
            effective_to=None,
        )
    )
    db.add(
        ValuationHistory(
            symbol="ZQAPITEST2", date=dt.date(2026, 8, 1), pe=5.0, ptb=1.0, market_cap=20000
        )
    )
    db.commit()
    query = {"type": "condition", "metric": "pe", "operator": "lt", "value": 20}
    try:
        # Pagination: the limit is honoured.
        paged = client.post(
            "/screener/run",
            json={"query": query, "sort_by": "pe", "sort_dir": "asc", "limit": 1},
        )
        assert paged.status_code == 200
        assert paged.json()["returned"] == 1
        assert paged.json()["total_matched"] >= 2

        # Sorting: asserted as the *relative* order of the two synthetic
        # symbols, not as global first place.
        #
        # This previously asserted results[0] was ZQAPITEST2, which
        # quietly depended on no real Nifty 250 constituent having a P/E
        # below 5.0. That held until IOC's real ingested P/E dropped
        # under it, at which point a correct sort failed the test. The
        # snapshot is built from live data, so any assertion about
        # absolute position is a time bomb.
        ordered = client.post(
            "/screener/run",
            json={"query": query, "sort_by": "pe", "sort_dir": "asc"},
        )
        assert ordered.status_code == 200
        symbols = [row["symbol"] for row in ordered.json()["results"]]
        assert symbols.index("ZQAPITEST2") < symbols.index(SYM)  # pe 5.0 before pe 10.0
    finally:
        _flush_snapshot_cache()


def test_export_csv_returns_matching_rows(client: TestClient, db: Session) -> None:
    _flush_snapshot_cache()
    _seed_one_company(db)
    try:
        response = client.post(
            "/screener/export",
            json={
                "query": {"type": "condition", "metric": "pe", "operator": "lt", "value": 20},
                "format": "csv",
            },
        )
        assert response.status_code == 200
        assert response.headers["content-type"].startswith("text/csv")
        assert SYM in response.text
    finally:
        _flush_snapshot_cache()


def test_export_xlsx_returns_a_real_workbook(client: TestClient, db: Session) -> None:
    _flush_snapshot_cache()
    _seed_one_company(db)
    try:
        response = client.post(
            "/screener/export",
            json={
                "query": {"type": "condition", "metric": "pe", "operator": "lt", "value": 20},
                "format": "xlsx",
            },
        )
        assert response.status_code == 200
        assert response.headers["content-type"] == (
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )
        # A real xlsx is a zip archive -- starts with the PK signature.
        assert response.content[:2] == b"PK"
    finally:
        _flush_snapshot_cache()


def test_share_and_retrieve_round_trips_a_custom_query(client: TestClient) -> None:
    """The explicit BUILD_PLAN.md Prompt 4 verify requirement: 'a shared,
    non-preset query round-trips correctly through a shareable URL.'"""
    custom_query = {
        "type": "group",
        "logic": "OR",
        "conditions": [
            {"type": "condition", "metric": "roe", "operator": "gte", "value": 22},
            {"type": "condition", "metric": "pe", "operator": "lt", "value": 9},
        ],
    }
    create_response = client.post(
        "/screener/share",
        json={"name": "My custom screen", "type": "fundamental", "query": custom_query},
    )
    assert create_response.status_code == 201
    slug = create_response.json()["share_slug"]
    assert create_response.json()["name"] == "My custom screen"

    get_response = client.get(f"/screener/share/{slug}")
    assert get_response.status_code == 200
    body = get_response.json()
    assert body["query"] == custom_query  # byte-for-byte round trip
    assert body["is_preset"] is False
    assert body["name"] == "My custom screen"


def test_share_unknown_slug_returns_404(client: TestClient) -> None:
    response = client.get("/screener/share/does-not-exist")
    assert response.status_code == 404


def test_share_rejects_invalid_query(client: TestClient) -> None:
    response = client.post(
        "/screener/share",
        json={
            "name": "Bad screen",
            "type": "fundamental",
            "query": {"type": "condition", "metric": "not_real", "operator": "lt", "value": 1},
        },
    )
    assert response.status_code == 400


def test_run_rate_limit_returns_429_for_unauthenticated(client: TestClient, monkeypatch) -> None:
    """Unauthenticated callers get 10 req/min. The 11th should be 429.

    check_tier_rate_limit buckets by `int(time.time()) // 60` (a fixed
    window) — 11 real sequential requests can straddle a minute boundary
    mid-loop under slow/loaded conditions (e.g. the full suite run,
    unlike this file in isolation), resetting the bucket and silently
    passing the 11th request. Freezing time.time() for the duration
    keeps every request in the same window regardless of wall-clock
    drift, so the test verifies the counting logic rather than getting
    lucky on timing.
    """
    rl_prefix = "rl:tier:ip:"
    r = redis_lib.from_url(settings.redis_url)
    for key in r.keys(f"{rl_prefix}*"):
        r.delete(key)

    monkeypatch.setattr(time, "time", lambda: 1_000_000_000.0)

    query = {"type": "condition", "metric": "pe", "operator": "lt", "value": 25}
    for _ in range(10):
        resp = client.post("/screener/run", json={"query": query})
        assert resp.status_code == 200

    resp = client.post("/screener/run", json={"query": query})
    assert resp.status_code == 429
    assert "Rate limit exceeded" in resp.json()["detail"]

    for key in r.keys(f"{rl_prefix}*"):
        r.delete(key)
