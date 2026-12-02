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

The `app` image's final runtime stage deliberately excludes the `prisma`
CLI (only `@prisma/client`'s generated runtime is copied in) — Prisma
migrations are a one-shot step, not something run inside the long-running
container (per `DEVOPS/INFRASTRUCTURE-ENG-HLP-001.md` §1). Apply/update
migrations against the Compose stack like this, from a throwaway
container built from the Dockerfile's `builder` stage (which has the full,
version-pinned `prisma` devDependency) attached to the same Docker
network — never by publishing the `db` port to the host, which the infra
design deliberately avoids:

```bash
docker build --target builder -t helpdesk-ticketing-migrator .
docker run --rm --network helpdesk-ticketing_default \
  --env-file .env \
  helpdesk-ticketing-migrator npx prisma migrate deploy
docker rmi helpdesk-ticketing-migrator
```

Verified end-to-end on 2026-12-02: `docker compose up -d --build` brought
up all three containers healthy, the migration step above applied cleanly
against the real `db` container, `/api/health` returned 200, and
unauthenticated requests to `/`, `/tickets`, etc. correctly redirected to
`/login` (which rendered the Microsoft sign-in button) — the full
request path this MVP's NFRs depend on, short of a real Entra ID tenant
to complete an actual sign-in against.

## Project layout

- `app/` — Next.js App Router pages and `app/api/**/route.ts` Route Handlers (all backend logic).
- `auth.ts` — Auth.js (NextAuth v5) config: Microsoft Entra ID SSO, tenant validation, JIT provisioning.
- `lib/auth/` — tenant validation, JIT provisioning, role/ownership authorization helpers.
- `lib/audit/` — the single append-only AuditLog write path.
- `lib/notifications/` — Teams/Graph/SMTP notification chain.
- `lib/services/` — domain logic shared across routes.
- `prisma/` — schema, migrations (including the append-only trigger and ticket-number sequence), seed script.
- `__tests__/` — unit and integration tests (Node's built-in test runner — no extra test framework dependency).
