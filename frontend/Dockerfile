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
# Must be a build ARG, not just a runtime `environment:` entry on the
# compose service (see docker-compose.yml's frontend build.args) --
# Next.js inlines NEXT_PUBLIC_* vars into the client bundle during
# `next build` itself, which runs in this stage, not at container
# startup. A value only set at `docker compose up` time would be too
# late: the bundle would already be built without it. Optional (empty
# is fine) — instrumentation-client.ts no-ops with no DSN.
ARG NEXT_PUBLIC_SENTRY_DSN
ENV NEXT_PUBLIC_SENTRY_DSN=$NEXT_PUBLIC_SENTRY_DSN
# Same build-time-inlining reasoning as NEXT_PUBLIC_SENTRY_DSN above --
# UmamiScript.tsx reads these directly via process.env, so they must be
# present here, not just in the container's runtime environment. Also
# optional: empty means UmamiScript renders nothing (see its own comment).
ARG NEXT_PUBLIC_UMAMI_URL
ARG NEXT_PUBLIC_UMAMI_SITE_ID
ENV NEXT_PUBLIC_UMAMI_URL=$NEXT_PUBLIC_UMAMI_URL
ENV NEXT_PUBLIC_UMAMI_SITE_ID=$NEXT_PUBLIC_UMAMI_SITE_ID
RUN npm run build

FROM node:20-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV HOSTNAME="0.0.0.0"
ENV PORT=3000

# Run as a non-root user — mirrors Next.js's own recommended Dockerfile
# pattern from the canary standalone example. The uid/gid match the node
# image's existing non-root convention so file ownership is consistent.
RUN addgroup --system --gid 1001 nodejs \
    && adduser --system --uid 1001 --ingroup nodejs nextjs

COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

HEALTHCHECK --interval=10s --timeout=5s --start-period=10s --retries=5 \
    CMD node -e "fetch('http://localhost:3000').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

EXPOSE 3000
CMD ["node", "server.js"]
