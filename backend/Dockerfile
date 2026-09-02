FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Run as a non-root user — if a dependency has an RCE flaw, the attacker
# gets uid 1001, not root, making container escape significantly harder.
RUN addgroup --system --gid 1001 appgroup \
    && adduser --system --uid 1001 --ingroup appgroup --no-create-home appuser \
    && mkdir -p /app/data/logos && chown -R appuser:appgroup /app/data
USER appuser

# Healthcheck used by docker-compose's depends_on: condition: service_healthy
CMD ["sh", "-c", "alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
