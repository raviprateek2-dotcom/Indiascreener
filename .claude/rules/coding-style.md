# Coding Style — IndiScreener

## Immutability

ALWAYS create new objects, NEVER mutate existing ones. This prevents hidden side effects and enables safe concurrency.

## Core Principles

- **KISS** — Prefer the simplest solution that works
- **DRY** — Extract repeated logic into shared functions
- **YAGNI** — Don't build features before they're needed

## File Organization

- 200-400 lines typical, 800 max
- Organize by feature/domain, not by type
- Backend: `app/routers/`, `app/services/`, `app/models/`, `app/schemas/`
- Frontend: feature-based component directories

## Error Handling

- Handle errors explicitly at every level
- User-friendly messages in UI, detailed context in server logs
- Never silently swallow errors

## Input Validation

- Validate all user input at system boundaries
- Use Pydantic schemas (backend) and Zod (frontend)
- Fail fast with clear error messages

## Naming Conventions

- Python: `snake_case` for variables/functions, `PascalCase` for classes
- TypeScript: `camelCase` for variables/functions, `PascalCase` for types/components
- Constants: `UPPER_SNAKE_CASE`
- Booleans: `is_`, `has_`, `should_`, `can_` prefixes

## Code Quality Checklist

- [ ] Functions are small (<50 lines)
- [ ] Files are focused (<800 lines)
- [ ] No deep nesting (>4 levels)
- [ ] Proper error handling
- [ ] No hardcoded values
- [ ] Immutable patterns used
