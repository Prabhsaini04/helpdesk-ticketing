// Integration test (ENG-HLP-003's "JIT provisioning idempotency" test
// obligation): requires a real reachable Postgres via DATABASE_URL — this
// is NOT a unit test with a mocked DB. Skips itself (not a false pass) if
// DATABASE_URL isn't set, e.g. in an environment with no DB reachable.
import { test } from "node:test";
import assert from "node:assert/strict";

const hasDb = !!process.env.DATABASE_URL;

test("JIT provisioning: same user signing in twice yields exactly one row, role untouched", { skip: !hasDb }, async () => {
  const { prisma } = await import("../lib/prisma.ts");
  const { provisionOrSyncUser } = await import("../lib/auth/jit.ts");

  // Unique per run: once a User has an AuditLog row, the append-only
  // trigger (prisma/migrations/*_audit_log_immutability) correctly refuses
  // the ON DELETE SET NULL update Prisma would otherwise issue, so test
  // users are deliberately not deleted here — this mirrors the real
  // product constraint (no user-delete path exists in the app either),
  // not a test-cleanup gap.
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const entraUserId = `test-jit-${unique}`;
  const email = `jit.test+${unique}@orionesolutions.in`;

  const first = await provisionOrSyncUser({
    entraUserId,
    email,
    fullName: "JIT Test User",
    department: "IT",
  });
  assert.equal(first.role, "EMPLOYEE");

  // Simulate an Admin promoting this user between sign-ins.
  await prisma.user.update({ where: { id: first.id }, data: { role: "TECHNICIAN" } });

  const second = await provisionOrSyncUser({
    entraUserId,
    email,
    fullName: "JIT Test User Renamed",
    department: "IT Support",
  });

  assert.equal(second.id, first.id, "second sign-in must reuse the same row, not create a new one");
  assert.equal(second.role, "TECHNICIAN", "JIT sync must never reset an Admin-assigned role");
  assert.equal(second.fullName, "JIT Test User Renamed", "directory attribute sync must still apply");

  const count = await prisma.user.count({ where: { entraUserId } });
  assert.equal(count, 1);
});
