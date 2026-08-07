# Load Testing — IndiScreener

Locust-based load test simulating realistic user traffic against the
deployed IndiScreener instance. Distinct from the ingestion
chaos/resilience testing already covered elsewhere — this measures
concurrent real-user load on the API endpoints.

## Setup

```bash
pip install locust
```

## Running

```bash
# Against local Docker Compose
locust -f tests/loadtest/locustfile.py --host http://localhost:8000

# Against production
locust -f tests/loadtest/locustfile.py --host https://api.indiscreener.com
```

Then open http://localhost:8089 and configure:
- **Users**: 50–200 (start at 50, ramp to 200)
- **Spawn rate**: 5 users/second
- **Run time**: 5 minutes minimum

## User Profiles

The test defines three weighted user types matching real usage patterns:

- **BrowsingUser (50%)**: browses home, market pages, company detail.
  The most common pattern — a casual visitor checking prices.

- **ScreenerUser (30%)**: runs screens, views results, exports.
  The power-user path and the most backend-intensive.

- **AuthenticatedUser (20%)**: logs in, manages watchlist/portfolio,
  sets alerts. Tests per-user data isolation under load.

## Performance Targets

From docs/PERFORMANCE_BUDGET.md:

| Endpoint          | p95 target |
|-------------------|-----------|
| GET /health       | < 200 ms  |
| GET /screener/run | < 500 ms  |
| GET /company/*    | < 500 ms  |
| POST /auth/login  | < 300 ms  |

## Interpreting Results

Locust's web UI shows real-time RPS, response times (median, p95, p99),
and failure rate. Export the report as HTML for the commit record.
A test passes when:
- p95 latency stays within targets above
- Error rate < 1%
- No 5xx errors under normal load
