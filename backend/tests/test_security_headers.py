"""Confirms security headers appear in an actual HTTP response, not just in config."""

from __future__ import annotations

from fastapi.testclient import TestClient


def test_security_headers_present_on_real_response(client: TestClient) -> None:
    response = client.get("/health")
    assert response.headers.get("X-Frame-Options") == "DENY"
    assert response.headers.get("X-Content-Type-Options") == "nosniff"
    assert "Content-Security-Policy" in response.headers
    assert response.headers.get("Referrer-Policy") == "strict-origin-when-cross-origin"


def test_hsts_absent_over_plain_http(client: TestClient) -> None:
    response = client.get("/health")
    assert "Strict-Transport-Security" not in response.headers


def test_hsts_present_behind_a_proxy_reporting_https(client: TestClient) -> None:
    # Prompt 14B's Caddy reverse proxy terminates TLS and proxies
    # internally over plain HTTP, setting X-Forwarded-Proto: https --
    # this is the case that would otherwise silently kill HSTS in
    # production with nothing here able to catch it.
    response = client.get("/health", headers={"x-forwarded-proto": "https"})
    assert response.headers.get("Strict-Transport-Security") == (
        "max-age=63072000; includeSubDomains; preload"
    )


def test_healthz_never_leaks_database_error(client: TestClient) -> None:
    response = client.get("/healthz")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_health_still_reports_database_detail_internally(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert "database_error" in body
    assert "database_reachable" in body
