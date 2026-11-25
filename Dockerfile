FROM node:26-alpine AS builder

WORKDIR /app

# Install system utilities
RUN apk add --no-cache python3 make g++

COPY package*.json ./
RUN npm ci --ignore-scripts

COPY tsconfig*.json ./
COPY src/ ./src/
COPY tests/ ./tests/
COPY .env.example ./.env

FROM node:26-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8000

COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts && npm install tsx

COPY --from=builder /app/src ./src
COPY --from=builder /app/tests ./tests
COPY --from=builder /app/tsconfig*.json ./
COPY .env.example ./.env

EXPOSE 8000

CMD ["npx", "tsx", "src/screener/server/app.ts"]
