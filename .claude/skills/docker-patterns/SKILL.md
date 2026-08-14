---
name: docker-patterns
description: Docker Compose patterns for IndiScreener — dev/prod configs, container security, networking, volumes, and debugging. Activate when working with Docker setup.
metadata:
  origin: ECC (adapted for IndiScreener)
---

# Docker Patterns — IndiScreener

## IndiScreener Docker Setup

```bash
# Dev (hot reload)
docker compose -f docker-compose.yml -f docker-compose.dev.yml up

# Production
docker compose up -d

# Backend tests
docker compose exec backend pytest --cov

# Frontend tests
docker compose exec frontend npm test

# Migrations (bypass PgBouncer — direct to postgres)
# See README.md Getting Started step 3
```

## Container Security

- Run as non-root user (already configured)
- Use specific image tags (never `:latest`)
- Secrets via `.env` files (gitignored), never hardcoded
- `no-new-privileges:true` in production

## Volume Strategies

```yaml
volumes:
  - .:/app                   # Source code (bind mount for hot reload in dev)
  - /app/node_modules        # Protect container's node_modules
  - pgdata:/var/lib/postgresql/data  # Persistent DB data
  - redisdata:/data          # Persistent Redis data
```

## Networking

Services resolve by name within Docker network:
```
postgres://postgres:password@postgres:5432/indiscreener
redis://redis:6379/0
```

PgBouncer sits between app and PostgreSQL for connection pooling.

## Debugging

```bash
docker compose logs -f backend       # Follow backend logs
docker compose logs --tail=50 frontend
docker compose exec backend sh       # Shell into backend
docker compose exec postgres psql -U postgres
docker compose ps                    # Running services
docker stats                         # Resource usage
```

## Common Issues

| Problem | Fix |
|---------|-----|
| Migration fails | Check you're bypassing PgBouncer |
| Frontend can't reach backend | Check Docker network, service names |
| Redis connection refused | Ensure redis service is healthy |
| Permission denied | Check container runs as correct user |
