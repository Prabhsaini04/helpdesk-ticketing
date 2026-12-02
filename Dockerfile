# Multi-stage build per DEVOPS/INFRASTRUCTURE-ENG-HLP-001.md §1:
# pinned node:<LTS>-alpine, non-root runtime user, minimal final image.

FROM node:22-alpine3.21 AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# --ignore-scripts: the postinstall (`prisma generate`) needs prisma/schema.prisma,
# which isn't copied into this stage yet (kept minimal for layer caching) —
# the builder stage below runs `prisma generate` explicitly instead.
RUN npm ci --ignore-scripts

FROM node:22-alpine3.21 AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate
# Build-time-only placeholder: Next's page-data collection loads every
# Route Handler module, which constructs the Prisma client at import time
# (lib/prisma.ts) — it never connects until a query actually runs, but it
# does need a parseable DATABASE_URL to construct. The real value comes
# from .env via docker-compose's env_file at container start, not from here.
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"
ENV ORION_TENANT_ID="build-placeholder"
ENV AUTH_SECRET="build-placeholder"
RUN npm run build

FROM node:22-alpine3.21 AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -g 1001 -S nodejs && adduser -S nextjs -u 1001

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma

USER nextjs
EXPOSE 3000
ENV PORT=3000
# Docker sets HOSTNAME to the container ID by default; Next's standalone
# server binds to process.env.HOSTNAME, so without this override it binds
# only to the container's own IP, not all interfaces, and nginx can never
# reach it.
ENV HOSTNAME=0.0.0.0
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://127.0.0.1:3000/api/health', r => process.exit(r.statusCode===200?0:1)).on('error', () => process.exit(1))"

CMD ["node", "server.js"]
