"""
Locust load test for IndiScreener API — Prompt 12.

Simulates realistic concurrent user traffic against the screener,
company pages, search, and auth endpoints. Run with:

    locust -f tests/loadtest/locustfile.py --host http://localhost:8000

See README.md in this directory for full instructions and targets.
"""

from __future__ import annotations

import random

from locust import HttpUser, between, task

# Real Nifty 100 symbols for realistic company-page traffic.
SAMPLE_SYMBOLS = [
    "RELIANCE", "TCS", "HDFCBANK", "INFY", "ICICIBANK",
    "HINDUNILVR", "ITC", "SBIN", "BHARTIARTL", "KOTAKBANK",
    "LT", "AXISBANK", "BAJFINANCE", "ASIANPAINT", "MARUTI",
    "TITAN", "SUNPHARMA", "ULTRACEMCO", "NESTLEIND", "WIPRO",
]

# Screening queries — varying complexity.
SCREEN_QUERIES = [
    {
        "query": {
            "type": "group",
            "logic": "AND",
            "conditions": [
                {"metric": "pe", "operator": "lt", "value": 25},
            ],
        },
        "limit": 20,
    },
    {
        "query": {
            "type": "group",
            "logic": "AND",
            "conditions": [
                {"metric": "pe", "operator": "lt", "value": 30},
                {"metric": "roe", "operator": "gt", "value": 15},
            ],
        },
        "limit": 50,
    },
    {
        "query": {
            "type": "group",
            "logic": "AND",
            "conditions": [
                {"metric": "market_cap", "operator": "gt", "value": 50000},
                {"metric": "debt_to_equity", "operator": "lt", "value": 1},
                {"metric": "roe", "operator": "gt", "value": 12},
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
        self.client.get(f"/api/companies/{symbol}", name="/api/companies/[symbol]")

    @task(3)
    def company_financials(self) -> None:
        symbol = random.choice(SAMPLE_SYMBOLS)
        self.client.get(
            f"/api/companies/{symbol}/financials",
            name="/api/companies/[symbol]/financials",
        )

    @task(2)
    def market_trending(self) -> None:
        self.client.get("/api/market/trending")

    @task(2)
    def market_most_active(self) -> None:
        self.client.get("/api/market/most-active")

    @task(1)
    def market_52w(self) -> None:
        self.client.get("/api/market/52-week")

    @task(1)
    def learn_articles(self) -> None:
        self.client.get("/api/learn/articles")

    @task(1)
    def screener_metrics(self) -> None:
        self.client.get("/api/screener/metrics")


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
        self.client.post("/api/screener/run", json=query, name="/api/screener/run")

    @task(2)
    def screener_presets(self) -> None:
        self.client.get("/api/screener/presets")

    @task(2)
    def screener_metrics(self) -> None:
        self.client.get("/api/screener/metrics")

    @task(1)
    def company_after_screen(self) -> None:
        symbol = random.choice(SAMPLE_SYMBOLS)
        self.client.get(f"/api/companies/{symbol}", name="/api/companies/[symbol]")


class AuthenticatedUser(HttpUser):
    """Logged-in user: watchlist, portfolio, alerts.

    Weight 2 = 20% of simulated users. Tests per-user data isolation
    under concurrent load.

    NOTE: this user type requires test accounts to exist in the database.
    Without them, auth requests will 401 and the test still runs —
    measuring error handling under load, which is also valuable — but
    the watchlist/portfolio/alert endpoints won't return real data.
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
        resp = self.client.post("/api/auth/login", json=creds)
        # Auth cookies are set automatically by the session.
        if resp.status_code != 200:
            # Still useful to run — tests error-handling paths.
            pass

    @task(3)
    def get_watchlist(self) -> None:
        self.client.get("/api/watchlist")

    @task(2)
    def get_portfolio(self) -> None:
        self.client.get("/api/portfolio/holdings")

    @task(1)
    def get_alerts(self) -> None:
        self.client.get("/api/alerts")

    @task(2)
    def company_detail(self) -> None:
        symbol = random.choice(SAMPLE_SYMBOLS)
        self.client.get(f"/api/companies/{symbol}", name="/api/companies/[symbol]")

    @task(1)
    def run_screen(self) -> None:
        query = random.choice(SCREEN_QUERIES)
        self.client.post("/api/screener/run", json=query, name="/api/screener/run")
