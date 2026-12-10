# Multi-stage Dockerfile for RemunWeb (Next.js 16 + native node:sqlite)
# Uses Node.js 22 (required for built-in node:sqlite module)

FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22-bookworm-slim AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-bookworm-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
ENV REMUNWEB_DATA_DIR=/app/data

# Keep only production dependencies for a smaller runtime image
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next ./.next

# Note: runs as root by default so Railway persistent volumes mounted at
# /app/data are writable by SQLite without UID permission issues.
RUN mkdir -p /app/data

EXPOSE 3000

CMD ["sh", "-c", "mkdir -p \"${REMUNWEB_DATA_DIR:-/app/data}\" && exec ./node_modules/.bin/next start -H 0.0.0.0 -p \"${PORT:-3000}\""]
