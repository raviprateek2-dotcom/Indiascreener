"""
Locust load test for IndiScreener API — Prompt 12.

Simulates realistic concurrent user traffic against the screener,
company pages, search, and auth endpoints. Run with:

    locust -f tests/loadtest/locustfile.py --host http://localhost:8000

See README.md in this directory for full instructions and targets.

Paths fixed in Prompt 14A after the first real run against a live
backend (this suite had never actually been executed before — see
PROJECT_STATUS.md's Prompt 12 session): every path here previously had
a leading `/api` that doesn't exist on the FastAPI backend at all (that
prefix only exists on the Next.js frontend's proxy route, which this
suite doesn't go through) -- 86% of requests 404'd on first real run.
Also, `/api/market/trending`, `/api/market/most-active`, and
`/api/market/52-week` never existed under those names; the real
`market.py` router only defines `/heatmap`, `/movers`, `/pulse`,
`/ipos`, `/briefing`, `/commodities`. Remapped to the closest real
equivalents (`/market/pulse`, `/market/movers`) as a judgment call, not
a confirmed 1:1 product mapping -- worth a second look from whoever
owns the Market Pulse UI (BUILD_PLAN_V2 Prompt 19).
"""

from __future__ import annotations

import random

from locust import HttpUser, between, task

# Real Nifty 250 symbols for realistic company-page traffic.
SAMPLE_SYMBOLS = [
    "RELIANCE", "TCS", "HDFCBANK", "INFY", "ICICIBANK",
    "HINDUNILVR", "ITC", "SBIN", "BHARTIARTL", "KOTAKBANK",
    "LT", "AXISBANK", "BAJFINANCE", "ASIANPAINT", "MARUTI",
    "TITAN", "SUNPHARMA", "ULTRACEMCO", "NESTLEIND", "WIPRO",
]

# Screening queries — varying complexity.
# `"type": "condition"` on each leaf is required, not decorative: query.py's
# QueryNode is a Pydantic discriminated union on `type` (Condition |
# QueryGroup), and discrimination happens before each model's own field
# defaults apply -- omitting it isn't "falls back to the default," it's
# "the union can't tell what this node is." Confirmed for real: the
# original version of this file (missing `type` on every condition) made
# every single /screener/run request in the first live run 400 with
# "Invalid query: unknown node type: None".
SCREEN_QUERIES = [
    {
        "query": {
            "type": "group",
            "logic": "AND",
            "conditions": [
                {"type": "condition", "metric": "pe", "operator": "lt", "value": 25},
            ],
        },
        "limit": 20,
    },
    {
        "query": {
            "type": "group",
            "logic": "AND",
            "conditions": [
                {"type": "condition", "metric": "pe", "operator": "lt", "value": 30},
                {"type": "condition", "metric": "roe", "operator": "gt", "value": 15},
            ],
        },
        "limit": 50,
    },
    {
        "query": {
            "type": "group",
            "logic": "AND",
            "conditions": [
                {"type": "condition", "metric": "market_cap", "operator": "gt", "value": 50000},
                {"type": "condition", "metric": "debt_to_equity", "operator": "lt", "value": 1},
                {"type": "condition", "metric": "roe", "operator": "gt", "value": 12},
            ],
        },
        "limit": 100,
    },
]


class BrowsingUser(HttpUser):
    """Casual visitor: browses home, market data, company pages.

    Weight 5 = 50% of simulated users. This is the most common pattern.
    """

    weight = 5
    wait_time = between(2, 8)

    @task(3)
    def health(self) -> None:
        self.client.get("/health")

    @task(2)
    def root(self) -> None:
        self.client.get("/")

    @task(5)
    def company_detail(self) -> None:
        symbol = random.choice(SAMPLE_SYMBOLS)
        self.client.get(f"/companies/{symbol}", name="/companies/[symbol]")

    # No separate company_financials task: confirmed for real that
    # /companies/{symbol}/financials doesn't exist as a route at all
    # (404 on 100% of requests in the first live run) -- financials are
    # part of the single GET /companies/{symbol} response body
    # (backend/app/services/company_detail.py assembles them together),
    # not a distinct endpoint the frontend calls separately.

    @task(2)
    def market_pulse(self) -> None:
        self.client.get("/market/pulse")

    @task(2)
    def market_movers(self) -> None:
        self.client.get("/market/movers")

    @task(1)
    def learn_articles(self) -> None:
        self.client.get("/learn/articles")

    @task(1)
    def screener_metrics(self) -> None:
        self.client.get("/screener/metrics")


class ScreenerUser(HttpUser):
    """Power user: runs screens, views results, maybe exports.

    Weight 3 = 30% of simulated users. More backend-intensive than
    browsing (screener queries touch the DB aggregation path).
    """

    weight = 3
    wait_time = between(3, 10)

    @task(5)
    def run_screen(self) -> None:
        query = random.choice(SCREEN_QUERIES)
        self.client.post("/screener/run", json=query, name="/screener/run")

    @task(2)
    def screener_presets(self) -> None:
        self.client.get("/screener/presets")

    @task(2)
    def screener_metrics(self) -> None:
        self.client.get("/screener/metrics")

    @task(1)
    def company_after_screen(self) -> None:
        symbol = random.choice(SAMPLE_SYMBOLS)
        self.client.get(f"/companies/{symbol}", name="/companies/[symbol]")


class AuthenticatedUser(HttpUser):
    """Logged-in user: watchlist, portfolio, alerts.

    Weight 2 = 20% of simulated users. Tests per-user data isolation
    under concurrent load.

    NOTE: this user type requires test accounts to exist in the database
    (see README.md) -- without them, auth requests 401 and the test
    still runs, measuring error handling under load, which is also
    valuable, but the watchlist/portfolio/alert endpoints won't return
    real data.

    Expect some real 429s from /auth/login here at higher user counts:
    slowapi's per-endpoint rate limit (Prompt 2) applies across every
    simulated user sharing the same small TEST_USERS pool, so a spawn
    burst hitting login concurrently trips it for real. That's the rate
    limiter doing its job, not a bug in this test -- confirmed by
    checking Prompt 2's own login rate-limit tests rather than assumed.
    """

    weight = 2
    wait_time = between(2, 6)

    # Test credentials — create these via the seed script or API before
    # running a load test. Never real user credentials.
    TEST_USERS = [
        {"email": "loadtest1@example.com", "password": "LoadTest1!"},
        {"email": "loadtest2@example.com", "password": "LoadTest2!"},
        {"email": "loadtest3@example.com", "password": "LoadTest3!"},
    ]

    def on_start(self) -> None:
        """Log in at the start of this user's session."""
        creds = random.choice(self.TEST_USERS)
        resp = self.client.post("/auth/login", json=creds)
        # Auth cookies are set automatically by the session.
        if resp.status_code != 200:
            # Still useful to run — tests error-handling paths.
            pass

    @task(3)
    def get_watchlist(self) -> None:
        self.client.get("/watchlist")

    @task(2)
    def get_portfolio(self) -> None:
        self.client.get("/portfolio/holdings")

    @task(1)
    def get_alerts(self) -> None:
        self.client.get("/alerts")

    @task(2)
    def company_detail(self) -> None:
        symbol = random.choice(SAMPLE_SYMBOLS)
        self.client.get(f"/companies/{symbol}", name="/companies/[symbol]")

    @task(1)
    def run_screen(self) -> None:
        query = random.choice(SCREEN_QUERIES)
        self.client.post("/screener/run", json=query, name="/screener/run")
