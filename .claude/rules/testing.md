# Testing Requirements — IndiScreener

## Minimum Test Coverage: 80%

Test Types (ALL required):
1. **Unit Tests** — Functions, parsers, evaluator, components
2. **Integration Tests** — API endpoints, database operations
3. **E2E Tests** — Critical user flows

## Test Commands

```bash
# Backend
docker compose exec backend pytest --cov

# Frontend
docker compose exec frontend npm test

# Specific frontend test
docker compose exec frontend npx vitest run src/components/__tests__/MyComponent.test.tsx
```

## Test-Driven Development

MANDATORY workflow:
1. Write test first (RED)
2. Run test — it should FAIL
3. Write minimal implementation (GREEN)
4. Run test — it should PASS
5. Refactor (IMPROVE)
6. Verify coverage (80%+)

## Test Structure (AAA Pattern)

```python
def test_screener_evaluates_pe_filter():
    # Arrange
    stocks = [{"symbol": "TCS", "pe_ratio": 25.5}]
    screen = {"field": "pe_ratio", "op": "lt", "value": 30}

    # Act
    result = evaluate_screen(stocks, screen)

    # Assert
    assert len(result) == 1
    assert result[0]["symbol"] == "TCS"
```

## IndiScreener-Specific Tests

- Field stripping compliance (see `tests/test_snapshot_stripping.py`)
- Screener evaluator: whitelisted ops work, non-whitelisted rejected
- Per-user data isolation
- Auth flow with httpOnly cookies
- Informational disclaimer presence

## Agent Support

- **tdd-guide** — Use PROACTIVELY for new features
