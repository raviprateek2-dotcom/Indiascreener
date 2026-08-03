# Multi-stage build: keep the final image to just the standalone server
# output, not the full node_modules/build toolchain.

FROM node:20-slim AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

FROM node:20-slim AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
# Relies on .dockerignore excluding node_modules/.next — without it this
# line overwrites the clean `npm ci` tree above with the host's.
COPY . .
# Explicit, not incidental. Next infers production for `next build` when
# NODE_ENV is unset, but building with NODE_ENV=development actively
# breaks it: React's dev and production bundles get mixed and the hook
# dispatcher ends up null, surfacing as `Cannot read properties of null
# (reading 'useContext')` during prerender. Pinning it here means the
# image build can't inherit a bad value from the environment.
ENV NODE_ENV=production
RUN npm run build

FROM node:20-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

HEALTHCHECK --interval=10s --timeout=5s --start-period=10s --retries=5 \
    CMD node -e "fetch('http://localhost:3000').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

EXPOSE 3000
CMD ["node", "server.js"]
