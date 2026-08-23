"""
Screener DSL API router — endpoint-level tests. The parser/renderer's
own logic (including the adversarial fuzz corpus) is covered in
test_screener_dsl.py; this file checks the HTTP layer specifically:
correct status codes, that /dsl/parse's output validates through the
same parse_query() gate a visual-builder query goes through, and that
/dsl/autocomplete returns real (not hardcoded) data.

DSL endpoints are Pro-gated (Prompt 21), so all tests use the pro_client
fixture from conftest.py.
"""

from __future__ import annotations

from fastapi.testclient import TestClient


def test_dsl_parse_the_plans_own_example(pro_client: TestClient) -> None:
    resp = pro_client.post(
        "/screener/dsl/parse",
        json={"text": "Market Capitalization > 5000 AND Stock PE < 25 AND Return on Equity > 15"},
    )
    assert resp.status_code == 200
    query = resp.json()["query"]
    assert query["logic"] == "AND"
    assert {c["metric"] for c in query["conditions"]} == {"market_cap", "pe", "roe"}


def test_dsl_parse_rejects_adversarial_input_with_a_clean_400(pro_client: TestClient) -> None:
    resp = pro_client.post("/screener/dsl/parse", json={"text": "eval(ROE) > 15"})
    assert resp.status_code == 400
    assert "detail" in resp.json()


def test_dsl_parse_rejects_unknown_metric_with_a_clean_400(pro_client: TestClient) -> None:
    resp = pro_client.post("/screener/dsl/parse", json={"text": "UnknownMetricXYZ > 5"})
    assert resp.status_code == 400


def test_dsl_parse_empty_text_rejected_by_request_validation(pro_client: TestClient) -> None:
    resp = pro_client.post("/screener/dsl/parse", json={"text": ""})
    assert resp.status_code == 422


def test_dsl_parse_result_can_be_run_through_screener_run(pro_client: TestClient) -> None:
    parsed = pro_client.post("/screener/dsl/parse", json={"text": "ROE > 0"})
    assert parsed.status_code == 200
    query = parsed.json()["query"]

    ran = pro_client.post("/screener/run", json={"query": query, "limit": 5})
    assert ran.status_code == 200
    body = ran.json()
    assert "results" in body
    assert "disclaimer" in body


def test_dsl_render_round_trips_a_simple_query(pro_client: TestClient) -> None:
    query = {
        "type": "group",
        "logic": "AND",
        "conditions": [
            {"type": "condition", "metric": "market_cap", "operator": "gt", "value": 5000},
            {"type": "condition", "metric": "roe", "operator": "gt", "value": 15},
        ],
    }
    resp = pro_client.post("/screener/dsl/render", json={"query": query})
    assert resp.status_code == 200
    text = resp.json()["text"]
    assert "Market Cap" in text
    assert "ROE" in text

    reparsed = pro_client.post("/screener/dsl/parse", json={"text": text})
    assert reparsed.status_code == 200
    assert reparsed.json()["query"] == query


def test_dsl_render_rejects_an_invalid_query_shape(pro_client: TestClient) -> None:
    resp = pro_client.post(
        "/screener/dsl/render", json={"query": {"type": "condition", "metric": "not_real"}}
    )
    assert resp.status_code == 400


def test_dsl_autocomplete_returns_every_metric_with_real_aliases(pro_client: TestClient) -> None:
    from app.services.screener.metrics import METRICS

    resp = pro_client.get("/screener/dsl/autocomplete")
    assert resp.status_code == 200
    body = resp.json()
    assert len(body["metrics"]) == len(METRICS)
    assert "between" in body["operators"]

    roe_entry = next(m for m in body["metrics"] if m["name"] == "roe")
    assert "roe" in roe_entry["aliases"]
    assert "return on equity" in roe_entry["aliases"]


def test_dsl_autocomplete_ranges_are_real_not_hardcoded(pro_client: TestClient) -> None:
    resp = pro_client.get("/screener/dsl/autocomplete")
    body = resp.json()
    roe_entry = next(m for m in body["metrics"] if m["name"] == "roe")
    assert roe_entry["range"] is not None
    assert roe_entry["range"]["min"] != roe_entry["range"]["max"]


def test_dsl_endpoints_reject_free_users(client: TestClient) -> None:
    """DSL endpoints require Pro tier — unauthenticated requests get 401."""
    resp = client.post("/screener/dsl/parse", json={"text": "ROE > 0"})
    assert resp.status_code == 401
