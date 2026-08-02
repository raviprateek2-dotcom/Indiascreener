"""Confirms security headers appear in an actual HTTP response, not just in config."""

from __future__ import annotations

from fastapi.testclient import TestClient


def test_security_headers_present_on_real_response(client: TestClient) -> None:
    response = client.get("/health")
    assert response.headers.get("X-Frame-Options") == "DENY"
    assert response.headers.get("X-Content-Type-Options") == "nosniff"
    assert "Content-Security-Policy" in response.headers
    assert response.headers.get("Referrer-Policy") == "strict-origin-when-cross-origin"
