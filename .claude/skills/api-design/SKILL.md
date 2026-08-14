---
name: api-design
description: REST API design patterns for IndiScreener — resource naming, status codes, pagination, filtering, error responses, and rate limiting. Activate when designing or reviewing endpoints.
metadata:
  origin: ECC (adapted for IndiScreener)
---

# API Design Patterns — IndiScreener

## Resource Design

```
GET    /api/v1/stocks
GET    /api/v1/stocks/:symbol
GET    /api/v1/stocks/:symbol/fundamentals
GET    /api/v1/stocks/:symbol/technicals
POST   /api/v1/screens
GET    /api/v1/screens/:id/results
GET    /api/v1/watchlists          (per-user, query-isolated)
POST   /api/v1/watchlists
GET    /api/v1/markets/overview
```

## Status Code Reference

```
200 OK                    — GET, successful screener run
201 Created               — POST (new watchlist, screen)
204 No Content            — DELETE
400 Bad Request           — Invalid screener expression
401 Unauthorized          — Missing/invalid auth cookie
403 Forbidden             — Accessing another user's data
404 Not Found             — Unknown stock symbol
422 Unprocessable Entity  — Valid JSON, invalid screen logic
429 Too Many Requests     — Rate limit exceeded
```

## Pagination (Cursor-Based for Stock Lists)

```json
{
  "data": [...],
  "meta": {
    "has_next": true,
    "next_cursor": "eyJpZCI6MTQzfQ"
  }
}
```

Use cursor pagination for stock lists (100 Nifty companies). Offset is acceptable for admin/small datasets.

## Error Response Format

```json
{
  "error": {
    "code": "validation_error",
    "message": "Invalid screener expression",
    "details": [
      {"field": "expression", "message": "Unknown field: forecast_price", "code": "unknown_field"}
    ]
  }
}
```

## Filtering & Sorting

```
GET /api/v1/stocks?sector=IT&pe[lte]=30&sort=-market_cap
GET /api/v1/screens/results?sort=pe_ratio,-market_cap
```

## Rate Limiting

| Tier | Limit | Use Case |
|------|-------|----------|
| Anonymous | 30/min | Public stock data |
| Authenticated | 100/min | Screener, watchlists |
| Background jobs | No limit | IndianAPI refresh |
