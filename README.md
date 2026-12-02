# helpdesk-ticketing

Self-hosted internal IT Helpdesk & Asset Management MVP for Orion
eSolutions Pvt. Ltd. Single Next.js app (frontend + API Route Handlers),
PostgreSQL 16 via Prisma, Microsoft Entra ID SSO. See the org repo's
`07-Projects/helpdesk-ticketing/` for requirements, architecture, and ADRs
— this README only covers running the code.

## Local development (without Docker)

```bash
npm install
cp .env.example .env   # fill in real values; local dev can leave Entra/Graph blank
docker run -d --name helpdesk-dev-db -e POSTGRES_USER=helpdesk \
  -e POSTGRES_PASSWORD=devlocalonly -e POSTGRES_DB=helpdesk_dev \
  -p 55432:5432 postgres:16-alpine
# DATABASE_URL in .env should point at localhost:55432 for this container
npm run db:migrate
npm run dev
```

Open http://localhost:3000.

## Tests

```bash
DATABASE_URL="postgresql://helpdesk:devlocalonly@localhost:55432/helpdesk_dev?schema=public" npm test
```

Some tests are integration tests requiring a reachable `DATABASE_URL` and
skip themselves (not a false pass) if it's unset.

## Full stack via Docker Compose

```bash
cp .env.example .env   # fill in real values
docker compose up -d --build
```

Nginx publishes the app at `http://localhost:8090` on this machine (host
port 8080/8081 were both already in use by other projects at scaffold
time — see `docker-compose.yml`'s comment and record the actual bound
port in the org repo's `PROJECT_CONTEXT.md` Environments table).

## Project layout

- `app/` — Next.js App Router pages and `app/api/**/route.ts` Route Handlers (all backend logic).
- `auth.ts` — Auth.js (NextAuth v5) config: Microsoft Entra ID SSO, tenant validation, JIT provisioning.
- `lib/auth/` — tenant validation, JIT provisioning, role/ownership authorization helpers.
- `lib/audit/` — the single append-only AuditLog write path.
- `lib/notifications/` — Teams/Graph/SMTP notification chain.
- `lib/services/` — domain logic shared across routes.
- `prisma/` — schema, migrations (including the append-only trigger and ticket-number sequence), seed script.
- `__tests__/` — unit and integration tests (Node's built-in test runner — no extra test framework dependency).
