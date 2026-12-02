import { test } from "node:test";
import assert from "node:assert/strict";
import { validateTenant } from "../lib/auth/tenant.ts";

const TENANT = "11111111-2222-3333-4444-555555555555";
const DOMAIN = "orionesolutions.in";

test("accepts correct tenant and domain", () => {
  const result = validateTenant({ tid: TENANT, email: "jane.doe@orionesolutions.in" }, TENANT, DOMAIN);
  assert.deepEqual(result, { ok: true });
});

test("rejects a different tenant id even with a matching email domain (spoofed tid)", () => {
  const result = validateTenant(
    { tid: "99999999-0000-0000-0000-000000000000", email: "jane.doe@orionesolutions.in" },
    TENANT,
    DOMAIN,
  );
  assert.equal(result.ok, false);
  assert.equal((result as { reason: string }).reason, "wrong_tenant");
});

test("rejects a correct tenant id but wrong email domain", () => {
  const result = validateTenant({ tid: TENANT, email: "jane.doe@other-company.com" }, TENANT, DOMAIN);
  assert.equal(result.ok, false);
  assert.equal((result as { reason: string }).reason, "wrong_domain");
});

test("rejects a missing tid claim", () => {
  const result = validateTenant({ tid: undefined, email: "jane.doe@orionesolutions.in" }, TENANT, DOMAIN);
  assert.equal(result.ok, false);
  assert.equal((result as { reason: string }).reason, "missing_tid");
});

test("rejects a missing email", () => {
  const result = validateTenant({ tid: TENANT, email: undefined }, TENANT, DOMAIN);
  assert.equal(result.ok, false);
  assert.equal((result as { reason: string }).reason, "missing_email");
});

test("domain comparison is case-insensitive", () => {
  const result = validateTenant({ tid: TENANT, email: "Jane.Doe@OrionEsolutions.IN" }, TENANT, DOMAIN);
  assert.deepEqual(result, { ok: true });
});
