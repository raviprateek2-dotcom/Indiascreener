"""
End-to-end smoke test of the frontend's same-origin proxy.

Everything in the test suites mocks at a boundary: the backend tests call
FastAPI directly, and the frontend tests mock `lib/session.ts`. Nothing
exercises the seam between them -- `frontend/src/app/api/backend/[...path]
/route.ts` -- which is where the cookie relay, the CSRF echo and the
binary passthrough all live. Those are assumptions, not verified
behaviour, until something drives the real loop.

This script is that something. Run from the backend container, which
sits on the same compose network as the frontend:

    docker compose exec backend python scripts/smoke_proxy.py

The path under test is backend -> frontend:3000/api/backend/* ->
backend:8000, i.e. exactly what a browser does, minus the browser.

It writes real rows (an account, an alert) to whatever database the
stack is pointed at. That is the point -- a smoke test against fixtures
would prove nothing about the seam -- but it means this belongs in dev,
not against production data.
"""

from __future__ import annotations

import secrets
import sys

import httpx

FRONTEND = "http://frontend:3000"
PROXY = f"{FRONTEND}/api/backend"

# Seeded by scripts/seed_companies.py; the alert's symbol FK needs a real
# company.
SYMBOL = "TCS"

PASSWORD = "correct-horse-battery-staple"

failures: list[str] = []
checks = 0


def check(condition: bool, description: str, detail: str = "") -> None:
    global checks
    checks += 1
    if condition:
        print(f"  ok   {description}")
    else:
        print(f"  FAIL {description}{f' -- {detail}' if detail else ''}")
        failures.append(description)


def main() -> int:
    email = f"smoke-{secrets.token_hex(4)}@example.com"
    print(f"Smoke test through {PROXY}\nAccount: {email}\n")

    # follow_redirects=False on purpose: a redirect here would mean the
    # proxy is not doing what it claims.
    with httpx.Client(timeout=30.0, follow_redirects=False) as client:
        print("Public read")
        res = client.get(f"{PROXY}/screener/metrics")
        check(
            res.status_code == 200,
            "GET /screener/metrics reaches the backend",
            str(res.status_code),
        )
        metrics = res.json().get("metrics", []) if res.status_code == 200 else []
        check(len(metrics) > 0, "metric registry arrives non-empty")

        print("\nAllowlist")
        res = client.get(f"{PROXY}/ops/anything")
        check(res.status_code == 404, "an unlisted path is refused", str(res.status_code))
        res = client.request("DELETE", f"{PROXY}/auth/me")
        check(
            res.status_code == 404,
            "a listed path with the wrong method is refused",
            str(res.status_code),
        )

        print("\nSignup and cookie relay")
        res = client.post(
            f"{PROXY}/auth/signup",
            json={
                "email": email,
                "password": PASSWORD,
                "consent_given": True,
                "consent_version": "v1",
            },
        )
        check(res.status_code == 201, "signup succeeds through the proxy", res.text[:200])
        # The load-bearing one: the backend sets three cookies and the
        # proxy must relay all three as separate Set-Cookie headers.
        for name in ("access_token", "refresh_token", "csrf_token"):
            check(name in client.cookies, f"{name} cookie reaches the client")

        csrf = client.cookies.get("csrf_token")
        check(bool(csrf), "csrf_token is readable (not httpOnly)")

        print("\nAuthenticated read")
        res = client.get(f"{PROXY}/auth/me")
        check(
            res.status_code == 200,
            "GET /auth/me is authenticated by the relayed cookie",
            str(res.status_code),
        )
        check(
            res.status_code == 200 and res.json().get("email") == email,
            "the session belongs to the account just created",
        )

        print("\nCSRF")
        condition = {"type": "metric", "metric": "close", "operator": "lt", "value": 100000}
        res = client.post(
            f"{PROXY}/alerts",
            json={"symbol": SYMBOL, "condition": condition, "notify_email": False},
        )
        check(
            res.status_code == 403,
            "a mutation without the CSRF header is rejected",
            str(res.status_code),
        )

        res = client.post(
            f"{PROXY}/alerts",
            json={"symbol": SYMBOL, "condition": condition, "notify_email": False},
            headers={"X-CSRF-Token": csrf or ""},
        )
        check(res.status_code == 201, "a mutation with the CSRF header succeeds", res.text[:200])
        alert_id = res.json()["alert"]["id"] if res.status_code == 201 else None

        res = client.get(f"{PROXY}/alerts")
        check(
            res.status_code == 200
            and any(a["id"] == alert_id for a in res.json().get("alerts", [])),
            "the created alert is listed back",
        )

        print("\nPer-user isolation over the real path")
        other = httpx.Client(timeout=30.0)
        other_email = f"smoke-other-{secrets.token_hex(4)}@example.com"
        res = other.post(
            f"{PROXY}/auth/signup",
            json={
                "email": other_email,
                "password": PASSWORD,
                "consent_given": True,
                "consent_version": "v1",
            },
        )
        if res.status_code == 201 and alert_id:
            res = other.get(f"{PROXY}/alerts/{alert_id}/triggers")
            check(
                res.status_code == 404,
                "another account cannot read this alert's history",
                str(res.status_code),
            )
            res = other.request(
                "DELETE",
                f"{PROXY}/alerts/{alert_id}",
                headers={"X-CSRF-Token": other.cookies.get("csrf_token") or ""},
            )
            check(
                res.status_code == 404,
                "another account cannot delete this alert",
                str(res.status_code),
            )
        else:
            check(False, "second account could be created", res.text[:200])
        other.close()

        print("\nBinary passthrough")
        query = {
            "type": "group",
            "logic": "AND",
            "conditions": [{"type": "condition", "metric": "pe", "operator": "gt", "value": 0}],
        }
        res = client.post(
            f"{PROXY}/screener/export",
            json={"query": query, "format": "xlsx"},
            headers={"X-CSRF-Token": csrf or ""},
        )
        check(res.status_code == 200, "xlsx export returns 200", str(res.status_code))
        # "PK" is the zip magic number; an xlsx is a zip. If the proxy
        # decoded and re-encoded these bytes as text, this fails.
        check(
            res.content[:2] == b"PK",
            "xlsx bytes survive the proxy uncorrupted",
            repr(res.content[:16]),
        )

        res = client.post(
            f"{PROXY}/screener/export",
            json={"query": query, "format": "csv"},
            headers={"X-CSRF-Token": csrf or ""},
        )
        check(
            res.status_code == 200 and b"symbol" in res.content[:200].lower(),
            "csv export returns a real csv",
        )

        print("\nCleanup and logout")
        if alert_id:
            res = client.request(
                "DELETE", f"{PROXY}/alerts/{alert_id}", headers={"X-CSRF-Token": csrf or ""}
            )
            check(
                res.status_code == 204, "the owner can delete their own alert", str(res.status_code)
            )

        res = client.post(f"{PROXY}/auth/logout", headers={"X-CSRF-Token": csrf or ""})
        check(res.status_code == 200, "logout succeeds", str(res.status_code))
        res = client.get(f"{PROXY}/auth/me")
        check(res.status_code == 401, "the session is gone after logout", str(res.status_code))

    print(f"\n{checks - len(failures)}/{checks} checks passed")
    if failures:
        print("\nFailed:")
        for failure in failures:
            print(f"  - {failure}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
