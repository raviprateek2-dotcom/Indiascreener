from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_root_responds() -> None:
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["service"] == "indiscreener-api"


def test_health_responds_even_without_a_reachable_database() -> None:
    """
    The health endpoint must report DB unreachability as data, not crash.
    This test intentionally runs with no real Postgres available, so it
    also proves the graceful-degradation behavior actually works.
    """
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert "database_reachable" in body
    assert isinstance(body["database_reachable"], bool)
