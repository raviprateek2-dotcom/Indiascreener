---
name: fastapi-patterns
description: FastAPI best practices for IndiScreener — project structure, Pydantic v2 schemas, dependency injection, async handlers, service layers, and testing. Activate when building or reviewing FastAPI endpoints.
metadata:
  origin: ECC (adapted for IndiScreener)
---

# FastAPI Patterns — IndiScreener

## Project Structure

```text
backend/
├── app/
│   ├── main.py               # App factory, lifespan, middleware
│   ├── config.py             # Settings via pydantic-settings
│   ├── dependencies.py       # Shared FastAPI dependencies
│   ├── database.py           # SQLAlchemy engine + session
│   ├── routers/              # Route handlers (thin)
│   ├── models/               # SQLAlchemy ORM models (schema-namespaced)
│   ├── schemas/              # Pydantic request/response schemas
│   ├── services/             # Business logic layer
│   ├── parsers.py            # SNAPSHOT_PARSERS for IndianAPI field stripping
│   └── jobs/                 # Background jobs for IndianAPI calls
├── tests/
└── requirements.txt
```

## Key Patterns

### Dependency Injection

```python
DbDep = Annotated[AsyncSession, Depends(get_db)]
CurrentUserDep = Annotated[User, Depends(get_current_user)]
```

### Thin Routes, Service Layer

```python
@router.post("/screens/", response_model=ScreenResponse, status_code=201)
async def create_screen(payload: ScreenCreate, db: DbDep, user: CurrentUserDep):
    return await ScreenService(db).create(payload, user_id=user.id)
```

### Per-User Data Isolation

```python
async def get_user_watchlists(self, user_id: int):
    result = await self.db.execute(
        select(Watchlist).where(Watchlist.user_id == user_id)
    )
    return result.scalars().all()
```

### IndianAPI Field Stripping (Before Storage)

```python
from app.parsers import SNAPSHOT_PARSERS

async def store_stock_snapshot(raw_response: dict, endpoint: str):
    parser = SNAPSHOT_PARSERS[endpoint]
    cleaned = parser(raw_response)  # Allowlist extraction
    # Store cleaned data — forbidden fields never reach the database
```

## Anti-Patterns

- Business logic in route handlers — move to services
- Sync DB calls in async routes — use async SQLAlchemy
- IndianAPI calls in request handlers — must be background jobs
- Field stripping at read time — must happen before storage
- Auth tokens in localStorage — must be httpOnly cookies

## Best Practices

- Always declare typed `response_model` to prevent data leaks
- Enforce deterministic sorting on paginated endpoints
- Parse JWT parameters defensively
- Wrap DB mutations in service layer transactions
