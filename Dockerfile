FROM node:26-alpine AS builder

WORKDIR /app

# Install native build toolchain if required by dependencies
RUN apk add --no-cache python3 make g++

COPY package*.json ./
RUN npm ci --ignore-scripts

COPY tsconfig*.json ./
COPY src/ ./src/

FROM node:26-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8000

# Create non-root execution user
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts && npm install --no-save tsx

COPY --from=builder /app/src ./src
# The market calendar is read from disk by the ingestion/status services.
COPY data/fixtures/holidays.csv ./data/fixtures/holidays.csv
COPY --from=builder /app/tsconfig*.json ./

# Ensure writable .cache directory for async exports under non-root user
RUN mkdir -p /app/.cache && chown -R appuser:appgroup /app

USER appuser

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8000/health >/dev/null || exit 1

CMD ["./node_modules/.bin/tsx", "src/screener/server/app.ts"]
